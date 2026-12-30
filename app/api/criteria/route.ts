import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import {
  getActiveCriteriaVersion,
  listCriteriaVersions,
  OFFICIAL_CRITERIA_META,
  WEIGHT_SUM_TOLERANCE,
  type CriterionCode,
  type CriterionType,
} from "@/lib/criteria";
import { getDb, writeAuditLog } from "@/lib/db";

function isValidCriterionType(v: unknown): v is CriterionType {
  return v === "cost" || v === "benefit";
}

export async function GET() {
  const auth = await requireApiAuth("kriteria:view");
  if (!auth.ok) return auth.response;

  return NextResponse.json({
    criteriaMeta: OFFICIAL_CRITERIA_META,
    activeVersion: getActiveCriteriaVersion(),
    versions: listCriteriaVersions(),
  });
}

export async function POST(request: Request) {
  const auth = await requireApiAuth("kriteria:write");
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  const data = (body ?? {}) as Record<string, unknown>;
  const items = (data.items ?? {}) as Record<string, Record<string, unknown>>;
  const reason = typeof data.reason === "string" ? data.reason.trim() : "";
  const effectiveDate =
    typeof data.effectiveDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(data.effectiveDate)
      ? data.effectiveDate
      : new Date().toISOString().slice(0, 10);
  const typeChangeAuthorized = Boolean(data.typeChangeAuthorized);

  if (reason.length < 5) {
    return NextResponse.json(
      { error: "Alasan perubahan konfigurasi bobot wajib diisi (minimal 5 karakter)." },
      { status: 400 },
    );
  }

  const parsed: Record<CriterionCode, { type: CriterionType; weight: number }> = {
    C1: { type: "cost", weight: 0 },
    C2: { type: "cost", weight: 0 },
    C3: { type: "benefit", weight: 0 },
    C4: { type: "benefit", weight: 0 },
    C5: { type: "benefit", weight: 0 },
  };

  let sum = 0;
  let hasTypeDeviation = false;

  for (const meta of OFFICIAL_CRITERIA_META) {
    const entry = items[meta.code];
    if (!entry) {
      return NextResponse.json(
        { error: `Konfigurasi untuk ${meta.code} tidak ditemukan.` },
        { status: 400 },
      );
    }

    const type = entry.type ?? meta.defaultType;
    if (!isValidCriterionType(type)) {
      return NextResponse.json(
        { error: `Jenis ${meta.code} harus 'cost' atau 'benefit'.` },
        { status: 400 },
      );
    }

    if (type !== meta.defaultType) {
      hasTypeDeviation = true;
    }

    const weight = Number(entry.weight);
    if (!Number.isFinite(weight) || weight <= 0 || weight >= 1) {
      return NextResponse.json(
        { error: `Bobot ${meta.code} harus bernilai di antara 0 dan 1 (eksklusif).` },
        { status: 400 },
      );
    }

    parsed[meta.code] = { type, weight };
    sum += weight;
  }

  if (Math.abs(sum - 1) > WEIGHT_SUM_TOLERANCE) {
    return NextResponse.json(
      {
        error: `Total bobot wajib tepat 1,00 (saat ini ${sum.toFixed(6)}, di luar toleransi ${WEIGHT_SUM_TOLERANCE}).`,
      },
      { status: 400 },
    );
  }

  if (hasTypeDeviation && !typeChangeAuthorized) {
    return NextResponse.json(
      {
        error:
          "Jenis Cost/Benefit tidak boleh diubah dari standar penelitian tanpa otorisasi eksplisit dan pencatatan alasan.",
      },
      { status: 400 },
    );
  }

  const db = getDb();
  const prev = getActiveCriteriaVersion();
  const nextVersionNumber = prev.versionNumber + 1;
  const versionLabel =
    typeof data.versionLabel === "string" && data.versionLabel.trim().length > 0
      ? data.versionLabel.trim()
      : `v${nextVersionNumber}.0`;
  const now = new Date().toISOString();

  db.exec("BEGIN");
  try {
    db.prepare("UPDATE criteria_weight_versions SET is_active = 0").run();
    const res = db
      .prepare(`
        INSERT INTO criteria_weight_versions (
          version_number, version_label, effective_date,
          c1_type, c1_weight,
          c2_type, c2_weight,
          c3_type, c3_weight,
          c4_type, c4_weight,
          c5_type, c5_weight,
          reason, type_change_authorized, created_by, is_active, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
      `)
      .run(
        nextVersionNumber,
        versionLabel,
        effectiveDate,
        parsed.C1.type,
        parsed.C1.weight,
        parsed.C2.type,
        parsed.C2.weight,
        parsed.C3.type,
        parsed.C3.weight,
        parsed.C4.type,
        parsed.C4.weight,
        parsed.C5.type,
        parsed.C5.weight,
        reason,
        hasTypeDeviation && typeChangeAuthorized ? 1 : 0,
        auth.user.id,
        now,
      );

    db.exec("COMMIT");

    writeAuditLog({
      actorId: auth.user.id,
      actorUsername: auth.user.username,
      actorRole: auth.user.role,
      actionType: "CRITERIA_WEIGHT_UPDATED",
      targetEntity: "criteria_weight_versions",
      targetId: Number(res.lastInsertRowid),
      detail: {
        previousVersion: prev.versionNumber,
        newVersion: nextVersionNumber,
        versionLabel,
        effectiveDate,
        items: parsed,
        reason,
        typeChangeAuthorized: hasTypeDeviation && typeChangeAuthorized,
      },
    });
  } catch (err) {
    db.exec("ROLLBACK");
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Gagal menyimpan versi bobot: ${err.message}`
            : "Gagal menyimpan versi bobot.",
      },
      { status: 500 },
    );
  }

  return NextResponse.json(
    {
      activeVersion: getActiveCriteriaVersion(),
      versions: listCriteriaVersions(),
    },
    { status: 201 },
  );
}
