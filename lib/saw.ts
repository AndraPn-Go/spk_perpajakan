import {
  WEIGHT_SUM_TOLERANCE,
  type CriteriaWeightVersion,
  type CriterionCode,
  type CriterionType,
} from "@/lib/criteria-meta";

export interface SawAlternativeInput {
  taxpayerId: number;
  kodeWp: string;
  namaPerusahaan: string;
  jenisUsaha: string;
  periodId: number;
  isArchived: boolean;
  values: {
    C1: number | null;
    C2: number | null;
    C3: number | null;
    C4: number | null;
    C5: number | null;
  };
}

export interface SawValidationIssue {
  kodeWp?: string;
  namaPerusahaan?: string;
  field?: string;
  message: string;
}

export interface SawComputedItem {
  taxpayerId: number;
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

export interface SawCriterionExtremum {
  code: CriterionCode;
  type: CriterionType;
  weight: number;
  extremumLabel: "min" | "max";
  extremumValue: number;
}

export interface SawCalculationOutput {
  ok: true;
  periodId: number;
  weightVersion: CriteriaWeightVersion;
  extremums: Record<CriterionCode, SawCriterionExtremum>;
  decisionMatrix: SawComputedItem[];
  rankedResults: SawComputedItem[];
  hasTies: boolean;
}

export interface SawCalculationError {
  ok: false;
  error: string;
  issues: SawValidationIssue[];
}

const CODES: CriterionCode[] = ["C1", "C2", "C3", "C4", "C5"];
const TIE_EPSILON = 1e-12;

export function calculateSaw(
  alternatives: SawAlternativeInput[],
  weightVersion: CriteriaWeightVersion,
  options: { allowArchivedIds?: number[] } = {},
): SawCalculationOutput | SawCalculationError {
  const issues: SawValidationIssue[] = [];

  if (alternatives.length === 0) {
    return {
      ok: false,
      error: "Pilih minimal satu wajib pajak untuk menjalankan perhitungan SAW.",
      issues: [{ message: "Tidak ada alternatif yang dipilih." }],
    };
  }

  // 1. Validasi periode seragam
  const periodIds = new Set(alternatives.map((a) => a.periodId));
  if (periodIds.size > 1) {
    return {
      ok: false,
      error: "Seluruh alternatif dalam satu proses SAW harus berasal dari periode penilaian yang sama.",
      issues: [{ message: "Ditemukan lebih dari satu periode penilaian dalam pilihan alternatif." }],
    };
  }
  const periodId = alternatives[0].periodId;

  // 2. Validasi perusahaan diarsipkan
  const allowedArchived = new Set(options.allowArchivedIds ?? []);
  for (const alt of alternatives) {
    if (alt.isArchived && !allowedArchived.has(alt.taxpayerId)) {
      issues.push({
        kodeWp: alt.kodeWp,
        namaPerusahaan: alt.namaPerusahaan,
        message: `${alt.kodeWp} (${alt.namaPerusahaan}) berstatus diarsipkan dan tidak boleh masuk perhitungan otomatis.`,
      });
    }
  }
  if (issues.length > 0) {
    return {
      ok: false,
      error: "Terdapat wajib pajak berstatus arsip yang belum diotorisasi untuk diikutsertakan.",
      issues,
    };
  }

  // 3. Validasi bobot total = 1.00
  let weightSum = 0;
  for (const code of CODES) {
    const w = weightVersion.items[code].weight;
    if (!Number.isFinite(w) || w <= 0) {
      return {
        ok: false,
        error: `Bobot kriteria ${code} tidak valid (${w}).`,
        issues: [{ field: code, message: `Bobot ${code} harus bernilai positif.` }],
      };
    }
    weightSum += w;
  }
  if (Math.abs(weightSum - 1) > WEIGHT_SUM_TOLERANCE) {
    return {
      ok: false,
      error: `Total bobot kriteria wajib sama dengan 1,00 (saat ini ${weightSum.toFixed(6)}).`,
      issues: [{ message: `Total bobot saat ini ${weightSum.toFixed(6)} ≠ 1,00.` }],
    };
  }

  // 4. Validasi kelengkapan seluruh nilai C1..C5 (dilarang auto-zero)
  for (const alt of alternatives) {
    const missing: string[] = [];
    for (const code of CODES) {
      const val = alt.values[code];
      if (val === null || val === undefined || !Number.isFinite(val) || val < 0) {
        missing.push(code);
      }
    }
    if (missing.length > 0) {
      issues.push({
        kodeWp: alt.kodeWp,
        namaPerusahaan: alt.namaPerusahaan,
        field: missing.join(", "),
        message: `${alt.kodeWp} (${alt.namaPerusahaan}): kolom ${missing.join(", ")} belum lengkap atau tidak valid.`,
      });
    }
  }
  if (issues.length > 0) {
    return {
      ok: false,
      error:
        "Perhitungan dihentikan karena terdapat data wajib pajak yang belum lengkap atau tidak valid. Lengkapi data terlebih dahulu.",
      issues,
    };
  }

  // 5. Hitung nilai ekstremum (min untuk Cost, max untuk Benefit) & cek pembagian nol
  const extremums = {} as Record<CriterionCode, SawCriterionExtremum>;

  for (const code of CODES) {
    const { type, weight } = weightVersion.items[code];
    const colValues = alternatives.map((a) => ({
      kodeWp: a.kodeWp,
      namaPerusahaan: a.namaPerusahaan,
      val: a.values[code] as number,
    }));

    if (type === "cost") {
      for (const item of colValues) {
        if (item.val === 0) {
          issues.push({
            kodeWp: item.kodeWp,
            namaPerusahaan: item.namaPerusahaan,
            field: code,
            message: `Pembagian dengan nol pada kriteria Cost ${code}: ${item.kodeWp} (${item.namaPerusahaan}) bernilai 0.`,
          });
        }
      }
      const minVal = Math.min(...colValues.map((c) => c.val));
      extremums[code] = {
        code,
        type,
        weight,
        extremumLabel: "min",
        extremumValue: minVal,
      };
    } else {
      const maxVal = Math.max(...colValues.map((c) => c.val));
      if (maxVal === 0) {
        issues.push({
          field: code,
          message: `Pembagian dengan nol pada kriteria Benefit ${code}: seluruh alternatif bernilai 0 sehingga max(${code}) = 0.`,
        });
      }
      extremums[code] = {
        code,
        type,
        weight,
        extremumLabel: "max",
        extremumValue: maxVal,
      };
    }
  }

  if (issues.length > 0) {
    return {
      ok: false,
      error:
        "Perhitungan dihentikan karena terjadi kondisi pembagian dengan nol pada normalisasi SAW.",
      issues,
    };
  }

  // 6. Normalisasi & Nilai Preferensi (presisi numerik penuh)
  const decisionMatrix: SawComputedItem[] = alternatives.map((alt) => {
    const raw = {
      C1: alt.values.C1 as number,
      C2: alt.values.C2 as number,
      C3: alt.values.C3 as number,
      C4: alt.values.C4 as number,
      C5: alt.values.C5 as number,
    };

    const normalized = {} as Record<CriterionCode, number>;
    const contributions = {} as Record<CriterionCode, number>;
    let preferenceValue = 0;

    for (const code of CODES) {
      const ext = extremums[code];
      const r =
        ext.type === "cost"
          ? ext.extremumValue / raw[code]
          : raw[code] / ext.extremumValue;
      const contrib = ext.weight * r;

      normalized[code] = r;
      contributions[code] = contrib;
      preferenceValue += contrib;
    }

    return {
      taxpayerId: alt.taxpayerId,
      kodeWp: alt.kodeWp,
      namaPerusahaan: alt.namaPerusahaan,
      jenisUsaha: alt.jenisUsaha,
      raw,
      normalized,
      contributions,
      preferenceValue,
      rank: 0,
      isTied: false,
    };
  });

  // 7. Pengurutan & penentuan peringkat (transparan jika ada seri)
  const sorted = [...decisionMatrix].sort(
    (a, b) => b.preferenceValue - a.preferenceValue,
  );

  let hasTies = false;
  for (let i = 0; i < sorted.length; i += 1) {
    if (
      i > 0 &&
      Math.abs(sorted[i].preferenceValue - sorted[i - 1].preferenceValue) <=
        TIE_EPSILON
    ) {
      sorted[i].rank = sorted[i - 1].rank;
      sorted[i].isTied = true;
      sorted[i - 1].isTied = true;
      hasTies = true;
    } else {
      sorted[i].rank = i + 1;
    }
  }

  // Sinkronkan rank & isTied ke decisionMatrix agar konsisten
  const byTaxpayerId = new Map(sorted.map((s) => [s.taxpayerId, s]));
  for (const item of decisionMatrix) {
    const ranked = byTaxpayerId.get(item.taxpayerId);
    if (ranked) {
      item.rank = ranked.rank;
      item.isTied = ranked.isTied;
    }
  }

  return {
    ok: true,
    periodId,
    weightVersion,
    extremums,
    decisionMatrix,
    rankedResults: sorted,
    hasTies,
  };
}
