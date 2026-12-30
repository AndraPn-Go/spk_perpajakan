import Link from "next/link";
import { notFound } from "next/navigation";
import ForbiddenView from "@/components/ForbiddenView";
import RecommendationViewer from "@/components/RecommendationViewer";
import { requirePageUser } from "@/lib/auth";
import { FOLLOW_UP_STATUSES } from "@/lib/review-constants";
import { hasPermission } from "@/lib/roles";
import { getSawRunSnapshotById } from "@/lib/saw-snapshot";

export const dynamic = "force-dynamic";

export default async function RiwayatDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await requirePageUser("riwayat:view");
  if (!auth.authorized) {
    return (
      <ForbiddenView
        role={auth.user.role}
        resourceName="Detail Riwayat Penilaian"
      />
    );
  }

  const { id } = await params;
  const runId = Number(id);
  if (!Number.isInteger(runId) || runId <= 0) {
    notFound();
  }

  const run = getSawRunSnapshotById(runId);
  if (!run) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="ios-glass-strong flex flex-col justify-between gap-3 rounded-3xl p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#1C1C1E]">
            Snapshot Riwayat — {run.runCode}
          </h2>
          <p className="mt-1 text-sm text-[#636366]">
            Menampilkan data asli saat perhitungan dilakukan ({run.periodLabel}) tanpa terpengaruh perubahan data wajib pajak maupun bobot setelahnya.
          </p>
        </div>
        <Link
          href="/riwayat"
          className="ios-btn-secondary inline-flex shrink-0 px-4 py-2 text-xs font-semibold"
        >
          ← Kembali ke Daftar Riwayat
        </Link>
      </div>

      <RecommendationViewer
        run={run}
        availableRuns={[]}
        canReview={hasPermission(auth.user.role, "hasil:review")}
        followUpStatuses={[...FOLLOW_UP_STATUSES]}
        isHistoricalView={true}
      />
    </div>
  );
}
