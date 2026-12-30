import {
  type CriteriaWeightVersion,
  type CriterionCode,
  type CriterionMeta,
  type CriterionType,
  OFFICIAL_CRITERIA_META,
  WEIGHT_SUM_TOLERANCE,
} from "@/lib/criteria-meta";
import { getDb } from "@/lib/db";

export {
  OFFICIAL_CRITERIA_META,
  WEIGHT_SUM_TOLERANCE,
  type CriteriaWeightVersion,
  type CriterionCode,
  type CriterionMeta,
  type CriterionType,
};

function mapRowToVersion(row: Record<string, unknown>): CriteriaWeightVersion {
  const c1w = Number(row.c1_weight);
  const c2w = Number(row.c2_weight);
  const c3w = Number(row.c3_weight);
  const c4w = Number(row.c4_weight);
  const c5w = Number(row.c5_weight);

  return {
    id: Number(row.id),
    versionNumber: Number(row.version_number),
    versionLabel: String(row.version_label),
    effectiveDate: String(row.effective_date),
    items: {
      C1: { type: String(row.c1_type) as CriterionType, weight: c1w },
      C2: { type: String(row.c2_type) as CriterionType, weight: c2w },
      C3: { type: String(row.c3_type) as CriterionType, weight: c3w },
      C4: { type: String(row.c4_type) as CriterionType, weight: c4w },
      C5: { type: String(row.c5_type) as CriterionType, weight: c5w },
    },
    totalWeight: Number((c1w + c2w + c3w + c4w + c5w).toFixed(6)),
    reason: String(row.reason),
    typeChangeAuthorized: Number(row.type_change_authorized) === 1,
    createdByUsername: row.created_by_username ? String(row.created_by_username) : null,
    isActive: Number(row.is_active) === 1,
    createdAt: String(row.created_at),
  };
}

export function getActiveCriteriaVersion(): CriteriaWeightVersion {
  const db = getDb();
  const row = db
    .prepare(`
      SELECT v.*, u.username AS created_by_username
      FROM criteria_weight_versions v
      LEFT JOIN users u ON u.id = v.created_by
      WHERE v.is_active = 1
      ORDER BY v.version_number DESC
      LIMIT 1
    `)
    .get();

  if (!row) {
    throw new Error("Konfigurasi kriteria dan bobot aktif tidak ditemukan.");
  }

  return mapRowToVersion(row);
}

export function listCriteriaVersions(): CriteriaWeightVersion[] {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT v.*, u.username AS created_by_username
      FROM criteria_weight_versions v
      LEFT JOIN users u ON u.id = v.created_by
      ORDER BY v.version_number DESC
    `)
    .all();

  return rows.map(mapRowToVersion);
}
