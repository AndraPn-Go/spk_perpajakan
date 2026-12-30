import AuditLogViewer, { type AuditLogItem } from "@/components/AuditLogViewer";
import ForbiddenView from "@/components/ForbiddenView";
import { requirePageUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AuditLogPage() {
  const auth = await requirePageUser("audit:view");

  if (!auth.authorized) {
    return (
      <ForbiddenView role={auth.user.role} resourceName="Halaman Audit Log" />
    );
  }

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, actor_username, actor_role, action_type, target_entity, target_id, detail_json, created_at
       FROM audit_logs
       ORDER BY id DESC
       LIMIT 250`,
    )
    .all();

  const initialLogs: AuditLogItem[] = rows.map((row) => ({
    id: Number(row.id),
    actorUsername: row.actor_username ? String(row.actor_username) : "-",
    actorRole: row.actor_role ? String(row.actor_role) : "-",
    actionType: String(row.action_type),
    targetEntity: String(row.target_entity),
    targetId: row.target_id ? String(row.target_id) : "-",
    detailJson: row.detail_json ? String(row.detail_json) : null,
    createdAt: String(row.created_at),
  }));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="ios-glass-strong rounded-3xl p-6">
        <div className="inline-flex items-center rounded-full bg-[#007AFF]/12 px-3 py-1 text-xs font-semibold text-[#007AFF]">
          READ-ONLY • TIDAK DAPAT DIUBAH PENGGUNA BIASA
        </div>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#1C1C1E]">
          Audit Log
        </h2>
        <p className="mt-1 text-sm text-[#636366]">
          Catatan aktivitas autentikasi, perubahan data wajib pajak, pengarsipan, perubahan bobot, proses SAW, review, dan ekspor laporan.
        </p>
      </div>

      <AuditLogViewer initialLogs={initialLogs} />
    </div>
  );
}
