import ForbiddenView from "@/components/ForbiddenView";
import TaxpayersManager, {
  type PeriodOption,
  type TaxpayerItem,
} from "@/components/TaxpayersManager";
import { requirePageUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { hasPermission } from "@/lib/roles";
import { evaluateScoreCompleteness } from "@/lib/taxpayer-validation";

export const dynamic = "force-dynamic";

export default async function DataWajibPajakPage() {
  const auth = await requirePageUser("wajib_pajak:view");
  if (!auth.authorized) {
    return (
      <ForbiddenView
        role={auth.user.role}
        resourceName="Halaman Data Wajib Pajak"
      />
    );
  }

  const db = getDb();
  const periodRows = db
    .prepare(
      `SELECT id, year, label FROM assessment_periods WHERE is_active = 1 ORDER BY year DESC`,
    )
    .all();

  const periods: PeriodOption[] = periodRows.map((p) => ({
    id: Number(p.id),
    year: Number(p.year),
    label: String(p.label),
  }));

  const defaultPeriod = periods.find((p) => p.year === 2025) ?? periods[0];
  const periodId = defaultPeriod ? defaultPeriod.id : 0;

  const wpRows = db
    .prepare(`
      SELECT
        t.id,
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
      WHERE t.is_archived = 0
      ORDER BY t.kode_wp ASC
    `)
    .all(periodId);

  const initialTaxpayers: TaxpayerItem[] = wpRows.map((r) => {
    const score = {
      c1: r.c1_kepatuhan_spt !== null ? Number(r.c1_kepatuhan_spt) : null,
      c2: r.c2_tax_ratio !== null ? Number(r.c2_tax_ratio) : null,
      c3: r.c3_riwayat_pemeriksaan !== null ? Number(r.c3_riwayat_pemeriksaan) : null,
      c4: r.c4_omzet_usaha !== null ? Number(r.c4_omzet_usaha) : null,
      c5: r.c5_keterlambatan_bayar !== null ? Number(r.c5_keterlambatan_bayar) : null,
    };
    return {
      id: Number(r.id),
      kodeWp: String(r.kode_wp),
      namaPerusahaan: String(r.nama_perusahaan),
      jenisUsaha: String(r.jenis_usaha),
      isArchived: Number(r.is_archived) === 1,
      periodId,
      score,
      completeness: evaluateScoreCompleteness(score),
    };
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="ios-glass-strong rounded-3xl p-6">
        <h2 className="text-2xl font-bold tracking-tight text-[#1C1C1E]">
          Data Wajib Pajak
        </h2>
        <p className="mt-1 text-sm text-[#636366]">
          Kelola profil wajib pajak badan dan nilai lima kriteria penilaian per tahun pajak. Nilai yang belum tersedia ditandai <strong>Belum Lengkap</strong> dan tidak otomatis diubah menjadi nol.
        </p>
      </div>

      <TaxpayersManager
        initialPeriods={periods}
        initialPeriodId={periodId}
        initialTaxpayers={initialTaxpayers}
        canWrite={hasPermission(auth.user.role, "wajib_pajak:write")}
        canArchive={hasPermission(auth.user.role, "wajib_pajak:archive")}
        canManagePeriods={hasPermission(auth.user.role, "settings:manage")}
      />
    </div>
  );
}
