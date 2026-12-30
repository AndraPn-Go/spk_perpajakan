import ForbiddenView from "@/components/ForbiddenView";
import RecommendationViewer from "@/components/RecommendationViewer";
import { requirePageUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { FOLLOW_UP_STATUSES } from "@/lib/review-constants";
import { hasPermission } from "@/lib/roles";
import { getLatestSawRunId, getSawRunSnapshotById } from "@/lib/saw-snapshot";

export const dynamic = "force-dynamic";

export default async function HasilRekomendasiPage({
  searchParams,
}: {
  searchParams: Promise<{ runId?: string }>;
}) {
  const auth = await requirePageUser("hasil:view");
  if (!auth.authorized) {
    return (
      <ForbiddenView
        role={auth.user.role}
        resourceName="Halaman Hasil Rekomendasi"
      />
    );
  }

  const params = await searchParams;
  const requestedId = params.runId ? Number(params.runId) : null;
  const targetRunId =
    requestedId && Number.isInteger(requestedId) && requestedId > 0
      ? requestedId
      : getLatestSawRunId();

  const run = targetRunId ? getSawRunSnapshotById(targetRunId) : null;

  const db = getDb();
  const runListRows = db
    .prepare(
      `SELECT id, run_code, period_year_snapshot, created_at FROM saw_runs ORDER BY id DESC LIMIT 30`,
    )
    .all();

  const availableRuns = runListRows.map((r) => ({
    id: Number(r.id),
    runCode: String(r.run_code),
    periodYear: Number(r.period_year_snapshot),
    createdAt: String(r.created_at),
  }));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="ios-glass-strong rounded-3xl p-6">
        <h2 className="text-2xl font-bold tracking-tight text-[#1C1C1E]">
          Hasil Rekomendasi
        </h2>
        <p className="mt-1 text-sm text-[#636366]">
          Peringkat prioritas pemeriksaan wajib pajak badan, nilai preferensi SAW, serta rincian transparansi kontribusi tiap kriteria.
        </p>
      </div>

      <RecommendationViewer
        run={run}
        availableRuns={availableRuns}
        canReview={hasPermission(auth.user.role, "hasil:review")}
        followUpStatuses={[...FOLLOW_UP_STATUSES]}
      />
    </div>
  );
}
