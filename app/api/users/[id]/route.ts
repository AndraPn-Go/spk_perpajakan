import { NextResponse } from "next/server";
import { deleteAllSessionsForUser, requireApiAuth } from "@/lib/auth";
import { getDb, writeAuditLog } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { isValidRole } from "@/lib/roles";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth("users:manage");
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;
  const targetId = Number(id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    return NextResponse.json({ error: "ID pengguna tidak valid." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  const db = getDb();
  const existing = db
    .prepare("SELECT id, username, full_name, role, is_active FROM users WHERE id = ?")
    .get(targetId) as
    | {
        id: number;
        username: string;
        full_name: string;
        role: string;
        is_active: number;
      }
    | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Pengguna tidak ditemukan." }, { status: 404 });
  }

  const data = body as Record<string, unknown>;
  const nextFullName =
    typeof data.fullName === "string" ? data.fullName.trim() : existing.full_name;
  const nextRole = data.role !== undefined ? data.role : existing.role;
  const nextIsActive =
    data.isActive !== undefined ? Boolean(data.isActive) : Number(existing.is_active) === 1;
  const nextPassword =
    typeof data.password === "string" && data.password.length > 0 ? data.password : null;

  if (nextFullName.length < 3 || nextFullName.length > 80) {
    return NextResponse.json(
      { error: "Nama lengkap harus 3–80 karakter." },
      { status: 400 },
    );
  }

  if (!isValidRole(nextRole)) {
    return NextResponse.json(
      { error: "Role harus salah satu dari: admin, petugas, atau reviewer." },
      { status: 400 },
    );
  }

  if (nextPassword !== null && nextPassword.length < 6) {
    return NextResponse.json(
      { error: "Kata sandi baru minimal 6 karakter." },
      { status: 400 },
    );
  }

  if (targetId === auth.user.id) {
    if (!nextIsActive) {
      return NextResponse.json(
        { error: "Anda tidak dapat menonaktifkan akun Anda sendiri." },
        { status: 400 },
      );
    }
    if (nextRole !== "admin") {
      return NextResponse.json(
        { error: "Anda tidak dapat menurunkan role Admin milik Anda sendiri." },
        { status: 400 },
      );
    }
  }

  const now = new Date().toISOString();
  if (nextPassword !== null) {
    db.prepare(`
      UPDATE users
      SET full_name = ?, role = ?, is_active = ?, password_hash = ?, updated_at = ?
      WHERE id = ?
    `).run(
      nextFullName,
      nextRole,
      nextIsActive ? 1 : 0,
      hashPassword(nextPassword),
      now,
      targetId,
    );
  } else {
    db.prepare(`
      UPDATE users
      SET full_name = ?, role = ?, is_active = ?, updated_at = ?
      WHERE id = ?
    `).run(nextFullName, nextRole, nextIsActive ? 1 : 0, now, targetId);
  }

  const statusChanged = (Number(existing.is_active) === 1) !== nextIsActive;
  const roleChanged = existing.role !== nextRole;

  if (!nextIsActive || roleChanged) {
    deleteAllSessionsForUser(targetId);
  }

  writeAuditLog({
    actorId: auth.user.id,
    actorUsername: auth.user.username,
    actorRole: auth.user.role,
    actionType: statusChanged ? "USER_STATUS_CHANGED" : "USER_UPDATED",
    targetEntity: "users",
    targetId,
    detail: {
      username: existing.username,
      previous: {
        fullName: existing.full_name,
        role: existing.role,
        isActive: Number(existing.is_active) === 1,
      },
      next: {
        fullName: nextFullName,
        role: nextRole,
        isActive: nextIsActive,
        passwordReset: nextPassword !== null,
      },
    },
  });

  return NextResponse.json({
    user: {
      id: targetId,
      username: existing.username,
      fullName: nextFullName,
      role: nextRole,
      isActive: nextIsActive,
      updatedAt: now,
    },
  });
}
