import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import {
  hasPermission,
  NAV_GROUPS,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
} from "@/lib/roles";
import { getLatestSawRunId, getSawRunSnapshotById } from "@/lib/saw-snapshot";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { user } = await requirePageUser("dashboard:view");
  const db = getDb();

  const wpStats = db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN is_archived = 0 THEN 1 ELSE 0 END) AS active
       FROM taxpayers`,
    )
    .get() as { total: number; active: number };

  const sawCountRow = db
    .prepare("SELECT COUNT(*) AS count FROM saw_runs")
    .get() as { count: number };

  const reviewCountRow = db
    .prepare("SELECT COUNT(*) AS count FROM saw_reviews")
    .get() as { count: number };

  const latestRunId = getLatestSawRunId();
  const latestRun = latestRunId ? getSawRunSnapshotById(latestRunId) : null;

  const recentLogs =
    user.role === "admin"
      ? (db
          .prepare(
            `SELECT id, actor_username, action_type, target_entity, created_at
             FROM audit_logs
             ORDER BY id DESC
             LIMIT 6`,
          )
          .all() as Array<{
          id: number;
          actor_username: string | null;
          action_type: string;
          target_entity: string;
          created_at: string;
        }>)
      : [];

  const recentRuns =
    user.role !== "admin"
      ? (db
          .prepare(
            `SELECT id, run_code, period_year_snapshot, review_status, executed_by_username, created_at
             FROM saw_runs
             ORDER BY id DESC
             LIMIT 5`,
          )
          .all() as Array<{
          id: number;
          run_code: string;
          period_year_snapshot: number;
          review_status: string;
          executed_by_username: string;
          created_at: string;
        }>)
      : [];

  const accessibleMenus = NAV_GROUPS.flatMap((g) => g.items).filter((item) =>
    hasPermission(user.role, item.permission),
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <section className="ios-glass-strong rounded-3xl p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#1C1C1E]">
              Dashboard — Selamat datang, {user.fullName}
            </h2>
            <p className="mt-1 text-sm text-[#636366]">
              {ROLE_DESCRIPTIONS[user.role]}
            </p>
          </div>
          <div className="ios-glass-subtle shrink-0 rounded-2xl px-4 py-3 text-sm">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#636366]">
              Role Aktif
            </div>
            <div className="font-bold text-[#007AFF]">
              {ROLE_LABELS[user.role]}
            </div>
          </div>
        </div>
      </section>

      {/* Ringkasan KPI Nyata */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="ios-glass rounded-3xl p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#636366]">
            Wajib Pajak Aktif
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#1C1C1E]">
            {Number(wpStats.active ?? 0)}
          </div>
          <div className="mt-1 text-xs text-[#636366]">
            Total terdaftar: {Number(wpStats.total ?? 0)} perusahaan
          </div>
        </div>

        <div className="ios-glass rounded-3xl p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#636366]">
            Proses Penilaian SAW
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#007AFF]">
            {Number(sawCountRow.count ?? 0)}
          </div>
          <div className="mt-1 text-xs text-[#636366]">
            Snapshot tersimpan di riwayat
          </div>
        </div>

        <div className="ios-glass rounded-3xl p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#636366]">
            Catatan Review Tercatat
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#1C1C1E]">
            {Number(reviewCountRow.count ?? 0)}
          </div>
          <div className="mt-1 text-xs text-[#636366]">
            Evaluasi oleh Kepala / Reviewer
          </div>
        </div>

        <div className="ios-glass rounded-3xl p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#636366]">
            Penilaian Terakhir
          </div>
          <div className="mt-2 text-lg font-bold tabular-nums text-[#1C1C1E]">
            {latestRun ? latestRun.runCode : "Belum ada"}
          </div>
          <div className="mt-1 text-xs text-[#636366]">
            {latestRun
              ? `${latestRun.periodLabel} (${latestRun.alternativesCount} WP)`
              : "Jalankan proses SAW untuk melihat ringkasan"}
          </div>
        </div>
      </section>

      {/* Grafik Nilai SAW & Aktivitas */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="ios-glass rounded-3xl p-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[#1C1C1E]">
                Grafik Nilai Preferensi SAW Terbaru
              </h3>
              <p className="text-xs text-[#636366]">
                Menampilkan peringkat & nilai SAW secara objektif tanpa kategori buatan.
              </p>
            </div>
            {latestRun && (
              <Link
                href={`/hasil-rekomendasi?runId=${latestRun.id}`}
                className="text-xs font-semibold text-[#007AFF] hover:underline"
              >
                Detail →
              </Link>
            )}
          </div>

          {latestRun ? (
            <div className="mt-4 space-y-3">
              {latestRun.items.map((item) => {
                const widthPct = Math.max(
                  4,
                  Math.min(100, item.preferenceValue * 100),
                );
                return (
                  <div key={item.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#1C1C1E]">
                        #{item.rank} {item.kodeWp} — {item.namaPerusahaan}
                      </span>
                      <span className="font-mono font-bold tabular-nums text-[#007AFF]">
                        {item.preferenceValue.toFixed(6)}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-900/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#007AFF] to-[#5AC8FA]"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white/40 p-6 text-center text-xs text-[#636366]">
              Belum ada proses SAW yang disimpan.{" "}
              {hasPermission(user.role, "saw:run") && (
                <Link href="/saw" className="font-semibold text-[#007AFF] underline">
                  Jalankan SAW sekarang
                </Link>
              )}
            </div>
          )}
        </div>

        <div className="ios-glass rounded-3xl p-6">
          <h3 className="text-base font-bold text-[#1C1C1E]">
            {user.role === "admin"
              ? "Aktivitas Audit Sistem Terbaru"
              : "Riwayat Penilaian Terbaru"}
          </h3>
          {user.role === "admin" ? (
            <ul className="mt-3 divide-y divide-slate-900/10 text-xs">
              {recentLogs.map((log) => (
                <li
                  key={log.id}
                  className="flex items-center justify-between py-2.5"
                >
                  <div>
                    <span className="font-semibold text-[#1C1C1E]">
                      {log.action_type}
                    </span>{" "}
                    <span className="text-[#636366]">
                      oleh @{log.actor_username ?? "system"}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[#636366]">
                    {new Date(log.created_at).toLocaleString("id-ID")}
                  </span>
                </li>
              ))}
            </ul>
          ) : recentRuns.length > 0 ? (
            <ul className="mt-3 divide-y divide-slate-900/10 text-xs">
              {recentRuns.map((run) => (
                <li
                  key={run.id}
                  className="flex items-center justify-between py-2.5"
                >
                  <div>
                    <Link
                      href={`/hasil-rekomendasi?runId=${run.id}`}
                      className="font-mono font-bold text-[#007AFF] hover:underline"
                    >
                      {run.run_code}
                    </Link>{" "}
                    <span className="text-[#636366]">
                      Tahun {run.period_year_snapshot} • @{run.executed_by_username}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[#636366]">
                    {new Date(run.created_at).toLocaleDateString("id-ID")}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-[#636366]">
              Belum ada aktivitas penilaian SAW yang tercatat.
            </p>
          )}

          <div className="mt-5 border-t border-slate-900/10 pt-4">
            <p className="mb-2 text-xs font-semibold text-[#636366]">
              Pintasan Menu ({ROLE_LABELS[user.role]})
            </p>
            <div className="flex flex-wrap gap-2">
              {accessibleMenus.map((menu) => (
                <Link
                  key={menu.href}
                  href={menu.href}
                  className="rounded-xl border border-white/65 bg-white/30 px-3 py-1.5 text-xs font-semibold text-[#1C1C1E] shadow-xs backdrop-blur-md transition hover:border-[#007AFF]/45 hover:bg-white/60 hover:text-[#007AFF]"
                >
                  {menu.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
