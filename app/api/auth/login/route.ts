import { NextResponse } from "next/server";
import {
  createSessionForUser,
  getCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { getDb, writeAuditLog } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { isValidRole } from "@/lib/roles";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format permintaan login tidak valid." },
      { status: 400 },
    );
  }

  const data =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const username =
    typeof data.username === "string"
      ? data.username.trim().toLowerCase()
      : "";
  const password =
    typeof data.password === "string" ? data.password : "";

  if (!username || !password) {
    return NextResponse.json(
      { error: "Username dan kata sandi wajib diisi." },
      { status: 400 },
    );
  }

  const db = getDb();
  const user = db
    .prepare(
      `SELECT id, username, full_name, password_hash, role, is_active
       FROM users
       WHERE LOWER(username) = ?`,
    )
    .get(username) as
    | {
        id: number;
        username: string;
        full_name: string;
        password_hash: string;
        role: string;
        is_active: number;
      }
    | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    writeAuditLog({
      actorId: user ? Number(user.id) : null,
      actorUsername: username,
      actorRole: user ? user.role : null,
      actionType: "LOGIN_FAILED",
      targetEntity: "sessions",
      targetId: username,
      detail: { reason: "Kredensial tidak valid" },
    });

    return NextResponse.json(
      { error: "Username atau kata sandi salah." },
      { status: 401 },
    );
  }

  if (Number(user.is_active) !== 1) {
    writeAuditLog({
      actorId: Number(user.id),
      actorUsername: user.username,
      actorRole: user.role,
      actionType: "LOGIN_INACTIVE_REJECTED",
      targetEntity: "users",
      targetId: user.id,
      detail: { reason: "Akun tidak aktif" },
    });

    return NextResponse.json(
      {
        error:
          "Akun Anda berstatus nonaktif dan tidak diizinkan masuk. Hubungi Administrator.",
      },
      { status: 403 },
    );
  }

  if (!isValidRole(user.role)) {
    return NextResponse.json(
      { error: "Konfigurasi role pengguna tidak valid." },
      { status: 500 },
    );
  }

  const { rawToken, expiresAt } = createSessionForUser(Number(user.id));

  writeAuditLog({
    actorId: Number(user.id),
    actorUsername: user.username,
    actorRole: user.role,
    actionType: "LOGIN_SUCCESS",
    targetEntity: "sessions",
    targetId: user.id,
    detail: { fullName: user.full_name },
  });

  const response = NextResponse.json({
    user: {
      id: Number(user.id),
      username: user.username,
      fullName: user.full_name,
      role: user.role,
      isActive: true,
    },
  });

  response.cookies.set(SESSION_COOKIE_NAME, rawToken, getCookieOptions(expiresAt));
  return response;
}
