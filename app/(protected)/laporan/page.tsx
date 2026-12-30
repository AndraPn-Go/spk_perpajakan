import ForbiddenView from "@/components/ForbiddenView";
import ReportViewer from "@/components/ReportViewer";
import { requirePageUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getSawRunSnapshotById } from "@/lib/saw-snapshot";

export const dynamic = "force-dynamic";

export default async function LaporanPage({
  searchParams,
}: {
  searchParams: Promise<{ runId?: string; year?: string }>;
}) {
  const auth = await requirePageUser("laporan:view");
  if (!auth.authorized) {
    return (
      <ForbiddenView role={auth.user.role} resourceName="Halaman Laporan" />
    );
  }

  const params = await searchParams;
  const yearFilter = params.year ? Number(params.year) : null;

  const db = getDb();
  const periodRows = db
    .prepare("SELECT year FROM assessment_periods ORDER BY year DESC")
    .all();
  const availableYears = periodRows.map((p) => Number(p.year));

  const runRows = db
    .prepare(
      `SELECT id, run_code, period_year_snapshot, created_at
       FROM saw_runs
       ORDER BY id DESC`,
    )
    .all()
    .map((r) => ({
      id: Number(r.id),
      runCode: String(r.run_code),
      periodYear: Number(r.period_year_snapshot),
      createdAt: String(r.created_at),
    }))
    .filter((r) => (yearFilter ? r.periodYear === yearFilter : true));

  const requestedRunId = params.runId ? Number(params.runId) : null;
  const targetRunId =
    requestedRunId && runRows.some((r) => r.id === requestedRunId)
      ? requestedRunId
      : runRows[0]?.id ?? null;

  const run = targetRunId ? getSawRunSnapshotById(targetRunId) : null;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="ios-glass-strong rounded-3xl p-6 print:hidden">
        <h2 className="text-2xl font-bold tracking-tight text-[#1C1C1E]">
          Laporan
        </h2>
        <p className="mt-1 text-sm text-[#636366]">
          Laporan ringkasan hasil ranking maupun detail perhitungan SAW lengkap yang siap dicetak (PDF) dan diekspor ke CSV / Excel.
        </p>
      </div>

      <ReportViewer
        run={run}
        availableRuns={runRows}
        availableYears={availableYears}
        selectedYearFilter={yearFilter ? String(yearFilter) : ""}
      />
    </div>
  );
}
