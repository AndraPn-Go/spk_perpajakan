import ForbiddenView from "@/components/ForbiddenView";
import HistoryList, { type HistoryRunSummary } from "@/components/HistoryList";
import { requirePageUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function RiwayatPenilaianPage() {
  const auth = await requirePageUser("riwayat:view");
  if (!auth.authorized) {
    return (
      <ForbiddenView
        role={auth.user.role}
        resourceName="Halaman Riwayat Penilaian"
      />
    );
  }

  const db = getDb();
  const rows = db
    .prepare(`
      SELECT
        id,
        run_code,
        period_year_snapshot,
        period_label_snapshot,
        weight_version_label_snapshot,
        alternatives_count,
        has_ties,
        executed_by_username,
        executed_by_name,
        review_status,
        created_at
      FROM saw_runs
      ORDER BY id DESC
    `)
    .all();

  const initialRuns: HistoryRunSummary[] = rows.map((r) => ({
    id: Number(r.id),
    runCode: String(r.run_code),
    periodYear: Number(r.period_year_snapshot),
    periodLabel: String(r.period_label_snapshot),
    weightVersionLabel: String(r.weight_version_label_snapshot),
    alternativesCount: Number(r.alternatives_count),
    hasTies: Number(r.has_ties) === 1,
    executedByUsername: String(r.executed_by_username),
    executedByName: String(r.executed_by_name),
    reviewStatus: String(r.review_status),
    createdAt: String(r.created_at),
  }));

  const periodRows = db
    .prepare("SELECT year FROM assessment_periods ORDER BY year DESC")
    .all();
  const availableYears = periodRows.map((p) => Number(p.year));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="ios-glass-strong rounded-3xl p-6">
        <h2 className="text-2xl font-bold tracking-tight text-[#1C1C1E]">
          Riwayat Penilaian
        </h2>
        <p className="mt-1 text-sm text-[#636366]">
          Telusuri seluruh proses perhitungan SAW terdahulu beserta snapshot data wajib pajak, bobot, normalisasi, dan peringkat tanpa menghitung ulang dari data terbaru.
        </p>
      </div>

      <HistoryList initialRuns={initialRuns} availableYears={availableYears} />
    </div>
  );
}
