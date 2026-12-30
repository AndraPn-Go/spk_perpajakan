import { getActiveCriteriaVersion } from "@/lib/criteria";
import { getDb } from "@/lib/db";
import {
  calculateSaw,
  type SawAlternativeInput,
  type SawCalculationError,
  type SawCalculationOutput,
} from "@/lib/saw";

export interface PreparedSawExecution {
  period: { id: number; year: number; label: string };
  result: SawCalculationOutput | SawCalculationError;
}

export function executeSawForPeriod(
  periodId: number,
  taxpayerIds: number[],
  allowArchivedIds: number[] = [],
):
  | { ok: true; data: PreparedSawExecution }
  | { ok: false; status: number; error: string } {
  const db = getDb();

  const period = db
    .prepare("SELECT id, year, label FROM assessment_periods WHERE id = ?")
    .get(periodId) as { id: number; year: number; label: string } | undefined;

  if (!period) {
    return { ok: false, status: 404, error: "Periode penilaian tidak ditemukan." };
  }

  const uniqueIds = Array.from(
    new Set(taxpayerIds.filter((id) => Number.isInteger(id) && id > 0)),
  );
  if (uniqueIds.length === 0) {
    return {
      ok: false,
      status: 400,
      error: "Pilih minimal satu wajib pajak yang valid.",
    };
  }

  const placeholders = uniqueIds.map(() => "?").join(", ");
  const rows = db
    .prepare(`
      SELECT
        t.id AS taxpayer_id,
        t.kode_wp,
        t.nama_perusahaan,
        t.jenis_usaha,
        t.is_archived,
        s.c1_kepatuhan_spt,
        s.c2_tax_ratio,
        s.c3_riwayat_pemeriksaan,
        s.c4_omzet_usaha,
        s.c5_keterlambatan_bayar
      FROM taxpayers t
      LEFT JOIN taxpayer_scores s
        ON s.taxpayer_id = t.id AND s.period_id = ?
      WHERE t.id IN (${placeholders})
      ORDER BY t.kode_wp ASC
    `)
    .all(periodId, ...uniqueIds);

  if (rows.length !== uniqueIds.length) {
    return {
      ok: false,
      status: 404,
      error: "Sebagian wajib pajak yang dipilih tidak ditemukan di database.",
    };
  }

  const alternatives: SawAlternativeInput[] = rows.map((r) => ({
    taxpayerId: Number(r.taxpayer_id),
    kodeWp: String(r.kode_wp),
    namaPerusahaan: String(r.nama_perusahaan),
    jenisUsaha: String(r.jenis_usaha),
    periodId,
    isArchived: Number(r.is_archived) === 1,
    values: {
      C1: r.c1_kepatuhan_spt !== null ? Number(r.c1_kepatuhan_spt) : null,
      C2: r.c2_tax_ratio !== null ? Number(r.c2_tax_ratio) : null,
      C3: r.c3_riwayat_pemeriksaan !== null ? Number(r.c3_riwayat_pemeriksaan) : null,
      C4: r.c4_omzet_usaha !== null ? Number(r.c4_omzet_usaha) : null,
      C5: r.c5_keterlambatan_bayar !== null ? Number(r.c5_keterlambatan_bayar) : null,
    },
  }));

  const activeWeightVersion = getActiveCriteriaVersion();
  const result = calculateSaw(alternatives, activeWeightVersion, {
    allowArchivedIds,
  });

  return {
    ok: true,
    data: {
      period: {
        id: Number(period.id),
        year: Number(period.year),
        label: String(period.label),
      },
      result,
    },
  };
}
