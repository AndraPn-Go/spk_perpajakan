export interface TaxpayerScoreInput {
  c1: number | null;
  c2: number | null;
  c3: number | null;
  c4: number | null;
  c5: number | null;
}

export interface ScoreCompleteness {
  isComplete: boolean;
  missingFields: string[];
}

export function parseNullableNumber(
  raw: unknown,
  fieldName: string,
  options: { min?: number; max?: number; integer?: boolean } = {},
): { ok: true; value: number | null } | { ok: false; error: string } {
  if (raw === null || raw === undefined) {
    return { ok: true, value: null };
  }

  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed === "") {
      return { ok: true, value: null };
    }
    const normalized = trimmed.replace(",", ".");
    const parsed = Number(normalized);
    if (!Number.isFinite(parsed)) {
      return { ok: false, error: `${fieldName} harus berupa angka yang valid.` };
    }
    return validateNumberBounds(parsed, fieldName, options);
  }

  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) {
      return { ok: false, error: `${fieldName} harus berupa angka yang valid.` };
    }
    return validateNumberBounds(raw, fieldName, options);
  }

  return { ok: false, error: `${fieldName} memiliki format tidak valid.` };
}

function validateNumberBounds(
  value: number,
  fieldName: string,
  options: { min?: number; max?: number; integer?: boolean },
): { ok: true; value: number } | { ok: false; error: string } {
  if (options.integer && !Number.isInteger(value)) {
    return { ok: false, error: `${fieldName} harus berupa bilangan bulat.` };
  }
  if (options.min !== undefined && value < options.min) {
    return { ok: false, error: `${fieldName} tidak boleh kurang dari ${options.min}.` };
  }
  if (options.max !== undefined && value > options.max) {
    return { ok: false, error: `${fieldName} tidak boleh lebih dari ${options.max}.` };
  }
  return { ok: true, value };
}

export function validateScoresPayload(raw: Record<string, unknown>):
  | { ok: true; scores: TaxpayerScoreInput }
  | { ok: false; error: string } {
  const c1 = parseNullableNumber(raw.c1, "C1 (Kepatuhan Pelaporan SPT %)", {
    min: 0,
    max: 100,
  });
  if (!c1.ok) return c1;

  const c2 = parseNullableNumber(raw.c2, "C2 (Tax Ratio %)", {
    min: 0,
    max: 100,
  });
  if (!c2.ok) return c2;

  const c3 = parseNullableNumber(raw.c3, "C3 (Riwayat Pemeriksaan)", {
    min: 0,
    integer: true,
  });
  if (!c3.ok) return c3;

  const c4 = parseNullableNumber(raw.c4, "C4 (Omzet Usaha Rp Miliar)", {
    min: 0,
  });
  if (!c4.ok) return c4;

  const c5 = parseNullableNumber(raw.c5, "C5 (Keterlambatan Pembayaran)", {
    min: 0,
    integer: true,
  });
  if (!c5.ok) return c5;

  return {
    ok: true,
    scores: {
      c1: c1.value,
      c2: c2.value,
      c3: c3.value,
      c4: c4.value,
      c5: c5.value,
    },
  };
}

export function evaluateScoreCompleteness(score: {
  c1: number | null;
  c2: number | null;
  c3: number | null;
  c4: number | null;
  c5: number | null;
}): ScoreCompleteness {
  const missingFields: string[] = [];
  if (score.c1 === null) missingFields.push("C1 (Kepatuhan SPT)");
  if (score.c2 === null) missingFields.push("C2 (Tax Ratio)");
  if (score.c3 === null) missingFields.push("C3 (Riwayat Pemeriksaan)");
  if (score.c4 === null) missingFields.push("C4 (Omzet Usaha)");
  if (score.c5 === null) missingFields.push("C5 (Keterlambatan Bayar)");

  return {
    isComplete: missingFields.length === 0,
    missingFields,
  };
}
