import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  deleteSessionByToken,
  getSessionCheck,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { writeAuditLog } from "@/lib/db";

export async function POST() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const check = await getSessionCheck();

  if (check.status === "authenticated") {
    writeAuditLog({
      actorId: check.user.id,
      actorUsername: check.user.username,
      actorRole: check.user.role,
      actionType: "LOGOUT",
      targetEntity: "sessions",
      targetId: check.user.id,
      detail: { fullName: check.user.fullName },
    });
  }

  if (rawToken) {
    deleteSessionByToken(rawToken);
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}
