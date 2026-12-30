import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { hasPermission, isValidRole, type Permission, type Role } from "@/lib/roles";

export const SESSION_COOKIE_NAME = "tax_dss_session";
const SESSION_TTL_HOURS = 12;

export interface SessionUser {
  id: number;
  username: string;
  fullName: string;
  role: Role;
  isActive: boolean;
}

export type SessionCheckResult =
  | { status: "authenticated"; user: SessionUser; tokenHash: string }
  | { status: "unauthenticated" | "expired" | "inactive" };

export function hashSessionToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export function createSessionForUser(userId: number): {
  rawToken: string;
  expiresAt: Date;
} {
  const db = getDb();
  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_HOURS * 60 * 60 * 1000);

  db.prepare(`
    INSERT INTO sessions (id, user_id, expires_at, created_at)
    VALUES (?, ?, ?, ?)
  `).run(tokenHash, userId, expiresAt.toISOString(), now.toISOString());

  return { rawToken, expiresAt };
}

export function deleteSessionByToken(rawToken: string): void {
  const db = getDb();
  const tokenHash = hashSessionToken(rawToken);
  db.prepare("DELETE FROM sessions WHERE id = ?").run(tokenHash);
}

export function deleteAllSessionsForUser(userId: number): void {
  const db = getDb();
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
}

export const getSessionCheck = cache(async (): Promise<SessionCheckResult> => {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!rawToken) {
    return { status: "unauthenticated" };
  }

  const db = getDb();
  const tokenHash = hashSessionToken(rawToken);

  const row = db
    .prepare(`
      SELECT
        s.id AS session_id,
        s.expires_at AS expires_at,
        u.id AS user_id,
        u.username AS username,
        u.full_name AS full_name,
        u.role AS role,
        u.is_active AS is_active
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.id = ?
    `)
    .get(tokenHash) as
    | {
        session_id: string;
        expires_at: string;
        user_id: number;
        username: string;
        full_name: string;
        role: string;
        is_active: number;
      }
    | undefined;

  if (!row) {
    return { status: "unauthenticated" };
  }

  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare("DELETE FROM sessions WHERE id = ?").run(tokenHash);
    return { status: "expired" };
  }

  if (Number(row.is_active) !== 1) {
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(row.user_id);
    return { status: "inactive" };
  }

  if (!isValidRole(row.role)) {
    return { status: "unauthenticated" };
  }

  return {
    status: "authenticated",
    tokenHash,
    user: {
      id: Number(row.user_id),
      username: row.username,
      fullName: row.full_name,
      role: row.role,
      isActive: true,
    },
  };
});

export async function getCurrentSessionUser(): Promise<SessionUser | null> {
  const check = await getSessionCheck();
  return check.status === "authenticated" ? check.user : null;
}

export async function requirePageUser(
  requiredPermission?: Permission,
): Promise<
  | { authorized: true; user: SessionUser }
  | { authorized: false; user: SessionUser }
> {
  const check = await getSessionCheck();
  if (check.status !== "authenticated") {
    if (check.status === "inactive") {
      redirect("/login?reason=inactive");
    }
    if (check.status === "expired") {
      redirect("/login?reason=expired");
    }
    redirect("/login");
  }

  if (requiredPermission && !hasPermission(check.user.role, requiredPermission)) {
    return { authorized: false, user: check.user };
  }

  return { authorized: true, user: check.user };
}

export async function requireApiAuth(
  requiredPermission?: Permission,
): Promise<
  | { ok: true; user: SessionUser }
  | { ok: false; response: NextResponse }
> {
  const check = await getSessionCheck();

  if (check.status === "inactive") {
    const res = NextResponse.json(
      { error: "Akun Anda tidak aktif. Akses ditolak." },
      { status: 403 },
    );
    res.cookies.delete(SESSION_COOKIE_NAME);
    return { ok: false, response: res };
  }

  if (check.status !== "authenticated") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Sesi tidak valid atau telah berakhir. Silakan login kembali." },
        { status: 401 },
      ),
    };
  }

  if (requiredPermission && !hasPermission(check.user.role, requiredPermission)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Akses ditolak. Role Anda tidak memiliki izin untuk tindakan ini." },
        { status: 403 },
      ),
    };
  }

  return { ok: true, user: check.user };
}

export function getCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    expires: expiresAt,
    secure: process.env.COOKIE_SECURE === "true",
  };
}
