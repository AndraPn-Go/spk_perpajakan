import type { CriteriaWeightVersion, CriterionCode } from "@/lib/criteria";
import { getDb } from "@/lib/db";
import type { SawCriterionExtremum } from "@/lib/saw";

export interface SawSnapshotItem {
  id: number;
  taxpayerId: number | null;
  kodeWp: string;
  namaPerusahaan: string;
  jenisUsaha: string;
  raw: Record<CriterionCode, number>;
  normalized: Record<CriterionCode, number>;
  contributions: Record<CriterionCode, number>;
  preferenceValue: number;
  rank: number;
  isTied: boolean;
}

export interface SawReviewEntry {
  id: number;
  sawRunId: number;
  sawRunItemId: number | null;
  reviewerUsername: string;
  reviewerName: string;
  followUpStatus: string;
  evaluationNote: string;
  createdAt: string;
}

export interface SawRunSnapshotDetail {
  id: number;
  runCode: string;
  periodId: number;
  periodYear: number;
  periodLabel: string;
  weightVersionId: number;
  weightVersionLabel: string;
  weightVersion: CriteriaWeightVersion;
  extremums: Record<CriterionCode, SawCriterionExtremum>;
  alternativesCount: number;
  hasTies: boolean;
  executedByUsername: string;
  executedByName: string;
  notes: string | null;
  reviewStatus: string;
  createdAt: string;
  items: SawSnapshotItem[];
  reviews: SawReviewEntry[];
}

export function getSawRunSnapshotById(runId: number): SawRunSnapshotDetail | null {
  const db = getDb();
  const run = db
    .prepare("SELECT * FROM saw_runs WHERE id = ?")
    .get(runId) as Record<string, unknown> | undefined;

  if (!run) return null;

  const parsedCriteria = JSON.parse(String(run.criteria_snapshot_json)) as {
    weightVersion: CriteriaWeightVersion;
    extremums: Record<CriterionCode, SawCriterionExtremum>;
  };

  const itemRows = db
    .prepare(
      `SELECT * FROM saw_run_items WHERE saw_run_id = ? ORDER BY rank ASC, kode_wp_snapshot ASC`,
    )
    .all(runId);

  const reviewRows = db
    .prepare(
      `SELECT * FROM saw_reviews WHERE saw_run_id = ? ORDER BY id DESC`,
    )
    .all(runId);

  return {
    id: Number(run.id),
    runCode: String(run.run_code),
    periodId: Number(run.period_id),
    periodYear: Number(run.period_year_snapshot),
    periodLabel: String(run.period_label_snapshot),
    weightVersionId: Number(run.weight_version_id),
    weightVersionLabel: String(run.weight_version_label_snapshot),
    weightVersion: parsedCriteria.weightVersion,
    extremums: parsedCriteria.extremums,
    alternativesCount: Number(run.alternatives_count),
    hasTies: Number(run.has_ties) === 1,
    executedByUsername: String(run.executed_by_username),
    executedByName: String(run.executed_by_name),
    notes: run.notes ? String(run.notes) : null,
    reviewStatus: String(run.review_status),
    createdAt: String(run.created_at),
    items: itemRows.map((it) => ({
      id: Number(it.id),
      taxpayerId: it.taxpayer_id !== null ? Number(it.taxpayer_id) : null,
      kodeWp: String(it.kode_wp_snapshot),
      namaPerusahaan: String(it.nama_perusahaan_snapshot),
      jenisUsaha: String(it.jenis_usaha_snapshot),
      raw: {
        C1: Number(it.raw_c1),
        C2: Number(it.raw_c2),
        C3: Number(it.raw_c3),
        C4: Number(it.raw_c4),
        C5: Number(it.raw_c5),
      },
      normalized: {
        C1: Number(it.norm_c1),
        C2: Number(it.norm_c2),
        C3: Number(it.norm_c3),
        C4: Number(it.norm_c4),
        C5: Number(it.norm_c5),
      },
      contributions: {
        C1: Number(it.contrib_c1),
        C2: Number(it.contrib_c2),
        C3: Number(it.contrib_c3),
        C4: Number(it.contrib_c4),
        C5: Number(it.contrib_c5),
      },
      preferenceValue: Number(it.preference_value),
      rank: Number(it.rank),
      isTied: Number(it.is_tied) === 1,
    })),
    reviews: reviewRows.map((rv) => ({
      id: Number(rv.id),
      sawRunId: Number(rv.saw_run_id),
      sawRunItemId: rv.saw_run_item_id !== null ? Number(rv.saw_run_item_id) : null,
      reviewerUsername: String(rv.reviewer_username),
      reviewerName: String(rv.reviewer_name),
      followUpStatus: String(rv.follow_up_status),
      evaluationNote: String(rv.evaluation_note),
      createdAt: String(rv.created_at),
    })),
  };
}

export function getLatestSawRunId(): number | null {
  const db = getDb();
  const row = db
    .prepare("SELECT id FROM saw_runs ORDER BY id DESC LIMIT 1")
    .get() as { id: number } | undefined;
  return row ? Number(row.id) : null;
}
