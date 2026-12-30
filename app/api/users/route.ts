import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { getDb, writeAuditLog } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { isValidRole } from "@/lib/roles";

export async function GET() {
  const auth = await requireApiAuth("users:manage");
  if (!auth.ok) {
    return auth.response;
  }

  const db = getDb();
  const rows = db
    .prepare(`
      SELECT id, username, full_name, role, is_active, created_at, updated_at
      FROM users
      ORDER BY id ASC
    `)
    .all();

  const users = rows.map((row) => ({
    id: Number(row.id),
    username: String(row.username),
    fullName: String(row.full_name),
    role: String(row.role),
    isActive: Number(row.is_active) === 1,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }));

  return NextResponse.json({ users });
}

export async function POST(request: Request) {
  const auth = await requireApiAuth("users:manage");
  if (!auth.ok) {
    return auth.response;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  const data = body as Record<string, unknown>;
  const username =
    typeof data.username === "string" ? data.username.trim().toLowerCase() : "";
  const fullName =
    typeof data.fullName === "string" ? data.fullName.trim() : "";
  const password = typeof data.password === "string" ? data.password : "";
  const role = data.role;
  const isActive = data.isActive === undefined ? true : Boolean(data.isActive);

  if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
    return NextResponse.json(
      {
        error:
          "Username harus 3–32 karakter (huruf kecil, angka, titik, garis bawah, atau tanda hubung).",
      },
      { status: 400 },
    );
  }

  if (fullName.length < 3 || fullName.length > 80) {
    return NextResponse.json(
      { error: "Nama lengkap harus 3–80 karakter." },
      { status: 400 },
    );
  }

  if (password.length < 6) {
    return NextResponse.json(
      { error: "Kata sandi minimal 6 karakter." },
      { status: 400 },
    );
  }

  if (!isValidRole(role)) {
    return NextResponse.json(
      { error: "Role harus salah satu dari: admin, petugas, atau reviewer." },
      { status: 400 },
    );
  }

  const db = getDb();
  const existing = db
    .prepare("SELECT id FROM users WHERE LOWER(username) = ?")
    .get(username);

  if (existing) {
    return NextResponse.json(
      { error: `Username "${username}" sudah terdaftar.` },
      { status: 409 },
    );
  }

  const now = new Date().toISOString();
  const result = db
    .prepare(`
      INSERT INTO users (username, full_name, password_hash, role, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(username, fullName, hashPassword(password), role, isActive ? 1 : 0, now, now);

  const newUserId = Number(result.lastInsertRowid);

  writeAuditLog({
    actorId: auth.user.id,
    actorUsername: auth.user.username,
    actorRole: auth.user.role,
    actionType: "USER_CREATED",
    targetEntity: "users",
    targetId: newUserId,
    detail: { username, fullName, role, isActive },
  });

  return NextResponse.json(
    {
      user: {
        id: newUserId,
        username,
        fullName,
        role,
        isActive,
        createdAt: now,
        updatedAt: now,
      },
    },
    { status: 201 },
  );
}
