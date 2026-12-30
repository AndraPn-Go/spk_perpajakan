import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET(request: Request) {
  const auth = await requireApiAuth("audit:view");
  if (!auth.ok) {
    return auth.response;
  }

  const { searchParams } = new URL(request.url);
  const actionFilter = (searchParams.get("action") ?? "").trim().toUpperCase();
  const actorFilter = (searchParams.get("actor") ?? "").trim().toLowerCase();

  const db = getDb();
  const rows = db
    .prepare(`
      SELECT id, actor_id, actor_username, actor_role, action_type, target_entity, target_id, detail_json, created_at
      FROM audit_logs
      ORDER BY id DESC
      LIMIT 250
    `)
    .all();

  const logs = rows
    .map((row) => ({
      id: Number(row.id),
      actorId: row.actor_id !== null ? Number(row.actor_id) : null,
      actorUsername: row.actor_username ? String(row.actor_username) : "-",
      actorRole: row.actor_role ? String(row.actor_role) : "-",
      actionType: String(row.action_type),
      targetEntity: String(row.target_entity),
      targetId: row.target_id ? String(row.target_id) : "-",
      detailJson: row.detail_json ? String(row.detail_json) : null,
      createdAt: String(row.created_at),
    }))
    .filter((log) => {
      if (actionFilter && !log.actionType.includes(actionFilter)) return false;
      if (actorFilter && !log.actorUsername.toLowerCase().includes(actorFilter)) {
        return false;
      }
      return true;
    });

  return NextResponse.json({ logs });
}
