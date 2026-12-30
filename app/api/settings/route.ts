import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { getDb, writeAuditLog } from "@/lib/db";

export async function GET() {
  const auth = await requireApiAuth("settings:manage");
  if (!auth.ok) return auth.response;

  const db = getDb();
  const rows = db
    .prepare("SELECT key, value, updated_at FROM app_settings ORDER BY key ASC")
    .all();

  const settings: Record<string, string> = {};
  for (const r of rows) {
    settings[String(r.key)] = String(r.value);
  }

  return NextResponse.json({ settings });
}

export async function PATCH(request: Request) {
  const auth = await requireApiAuth("settings:manage");
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  const data = (body ?? {}) as Record<string, unknown>;
  const appName = typeof data.app_name === "string" ? data.app_name.trim() : "";
  const appSubtitle =
    typeof data.app_subtitle === "string" ? data.app_subtitle.trim() : "";

  if (appName.length < 2 || appName.length > 80) {
    return NextResponse.json(
      { error: "Nama aplikasi harus 2–80 karakter." },
      { status: 400 },
    );
  }
  if (appSubtitle.length < 3 || appSubtitle.length > 160) {
    return NextResponse.json(
      { error: "Subjudul aplikasi harus 3–160 karakter." },
      { status: 400 },
    );
  }

  const db = getDb();
  const now = new Date().toISOString();
  const upsert = db.prepare(`
    INSERT INTO app_settings (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `);

  upsert.run("app_name", appName, now);
  upsert.run("app_subtitle", appSubtitle, now);

  writeAuditLog({
    actorId: auth.user.id,
    actorUsername: auth.user.username,
    actorRole: auth.user.role,
    actionType: "SETTINGS_UPDATED",
    targetEntity: "app_settings",
    targetId: "general",
    detail: { app_name: appName, app_subtitle: appSubtitle },
  });

  return NextResponse.json({
    ok: true,
    settings: {
      app_name: appName,
      app_subtitle: appSubtitle,
    },
  });
}
