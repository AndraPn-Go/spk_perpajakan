import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { getDb, writeAuditLog } from "@/lib/db";
import { hasPermission } from "@/lib/roles";
import {
  evaluateScoreCompleteness,
  validateScoresPayload,
} from "@/lib/taxpayer-validation";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth("wajib_pajak:view");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const taxpayerId = Number(id);
  if (!Number.isInteger(taxpayerId) || taxpayerId <= 0) {
    return NextResponse.json({ error: "ID wajib pajak tidak valid." }, { status: 400 });
  }

  const db = getDb();
  const wp = db
    .prepare(
      `SELECT id, kode_wp, nama_perusahaan, jenis_usaha, is_archived, created_at, updated_at
       FROM taxpayers
       WHERE id = ?`,
    )
    .get(taxpayerId) as
    | {
        id: number;
        kode_wp: string;
        nama_perusahaan: string;
        jenis_usaha: string;
        is_archived: number;
        created_at: string;
        updated_at: string;
      }
    | undefined;

  if (!wp) {
    return NextResponse.json({ error: "Wajib pajak tidak ditemukan." }, { status: 404 });
  }

  const periodScores = db
    .prepare(`
      SELECT
        p.id AS period_id,
        p.year AS period_year,
        p.label AS period_label,
        s.c1_kepatuhan_spt,
        s.c2_tax_ratio,
        s.c3_riwayat_pemeriksaan,
        s.c4_omzet_usaha,
        s.c5_keterlambatan_bayar,
        s.updated_at
      FROM assessment_periods p
      LEFT JOIN taxpayer_scores s
        ON s.period_id = p.id AND s.taxpayer_id = ?
      ORDER BY p.year DESC
    `)
    .all(taxpayerId);

  return NextResponse.json({
    taxpayer: {
      id: Number(wp.id),
      kodeWp: wp.kode_wp,
      namaPerusahaan: wp.nama_perusahaan,
      jenisUsaha: wp.jenis_usaha,
      isArchived: Number(wp.is_archived) === 1,
      createdAt: wp.created_at,
      updatedAt: wp.updated_at,
    },
    periodScores: periodScores.map((row) => {
      const score = {
        c1: row.c1_kepatuhan_spt !== null ? Number(row.c1_kepatuhan_spt) : null,
        c2: row.c2_tax_ratio !== null ? Number(row.c2_tax_ratio) : null,
        c3: row.c3_riwayat_pemeriksaan !== null ? Number(row.c3_riwayat_pemeriksaan) : null,
        c4: row.c4_omzet_usaha !== null ? Number(row.c4_omzet_usaha) : null,
        c5: row.c5_keterlambatan_bayar !== null ? Number(row.c5_keterlambatan_bayar) : null,
      };
      return {
        periodId: Number(row.period_id),
        periodYear: Number(row.period_year),
        periodLabel: String(row.period_label),
        score,
        completeness: evaluateScoreCompleteness(score),
        updatedAt: row.updated_at ? String(row.updated_at) : null,
      };
    }),
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth("wajib_pajak:write");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const taxpayerId = Number(id);
  if (!Number.isInteger(taxpayerId) || taxpayerId <= 0) {
    return NextResponse.json({ error: "ID wajib pajak tidak valid." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  const db = getDb();
  const existing = db
    .prepare(
      `SELECT id, kode_wp, nama_perusahaan, jenis_usaha, is_archived
       FROM taxpayers WHERE id = ?`,
    )
    .get(taxpayerId) as
    | {
        id: number;
        kode_wp: string;
        nama_perusahaan: string;
        jenis_usaha: string;
        is_archived: number;
      }
    | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Wajib pajak tidak ditemukan." }, { status: 404 });
  }

  const data = (body ?? {}) as Record<string, unknown>;

  if (data.isArchived !== undefined) {
    if (!hasPermission(auth.user.role, "wajib_pajak:archive")) {
      return NextResponse.json(
        { error: "Akses ditolak. Pengarsipan wajib pajak hanya diperbolehkan untuk Admin." },
        { status: 403 },
      );
    }

    const nextArchived = Boolean(data.isArchived);
    const now = new Date().toISOString();
    db.prepare(
      "UPDATE taxpayers SET is_archived = ?, updated_at = ? WHERE id = ?",
    ).run(nextArchived ? 1 : 0, now, taxpayerId);

    writeAuditLog({
      actorId: auth.user.id,
      actorUsername: auth.user.username,
      actorRole: auth.user.role,
      actionType: nextArchived ? "TAXPAYER_ARCHIVED" : "TAXPAYER_RESTORED",
      targetEntity: "taxpayers",
      targetId: taxpayerId,
      detail: { kodeWp: existing.kode_wp, namaPerusahaan: existing.nama_perusahaan },
    });

    return NextResponse.json({
      taxpayer: {
        id: taxpayerId,
        kodeWp: existing.kode_wp,
        namaPerusahaan: existing.nama_perusahaan,
        jenisUsaha: existing.jenis_usaha,
        isArchived: nextArchived,
      },
    });
  }

  const namaPerusahaan =
    typeof data.namaPerusahaan === "string"
      ? data.namaPerusahaan.trim()
      : existing.nama_perusahaan;
  const jenisUsaha =
    typeof data.jenisUsaha === "string" ? data.jenisUsaha.trim() : existing.jenis_usaha;
  const periodId = Number(data.periodId);

  if (namaPerusahaan.length < 2 || namaPerusahaan.length > 120) {
    return NextResponse.json(
      { error: "Nama perusahaan harus 2–120 karakter." },
      { status: 400 },
    );
  }
  if (jenisUsaha.length < 2 || jenisUsaha.length > 80) {
    return NextResponse.json(
      { error: "Jenis usaha harus 2–80 karakter." },
      { status: 400 },
    );
  }
  if (!Number.isInteger(periodId) || periodId <= 0) {
    return NextResponse.json(
      { error: "Periode penilaian tidak valid." },
      { status: 400 },
    );
  }

  const period = db
    .prepare("SELECT id, year FROM assessment_periods WHERE id = ?")
    .get(periodId) as { id: number; year: number } | undefined;
  if (!period) {
    return NextResponse.json(
      { error: "Periode penilaian tidak ditemukan." },
      { status: 404 },
    );
  }

  const scoreValidation = validateScoresPayload(data);
  if (!scoreValidation.ok) {
    return NextResponse.json({ error: scoreValidation.error }, { status: 400 });
  }

  const now = new Date().toISOString();
  const s = scoreValidation.scores;

  db.prepare(
    "UPDATE taxpayers SET nama_perusahaan = ?, jenis_usaha = ?, updated_at = ? WHERE id = ?",
  ).run(namaPerusahaan, jenisUsaha, now, taxpayerId);

  db.prepare(`
    INSERT INTO taxpayer_scores (
      taxpayer_id, period_id, c1_kepatuhan_spt, c2_tax_ratio, c3_riwayat_pemeriksaan,
      c4_omzet_usaha, c5_keterlambatan_bayar, updated_by, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(taxpayer_id, period_id) DO UPDATE SET
      c1_kepatuhan_spt = excluded.c1_kepatuhan_spt,
      c2_tax_ratio = excluded.c2_tax_ratio,
      c3_riwayat_pemeriksaan = excluded.c3_riwayat_pemeriksaan,
      c4_omzet_usaha = excluded.c4_omzet_usaha,
      c5_keterlambatan_bayar = excluded.c5_keterlambatan_bayar,
      updated_by = excluded.updated_by,
      updated_at = excluded.updated_at
  `).run(
    taxpayerId,
    periodId,
    s.c1,
    s.c2,
    s.c3,
    s.c4,
    s.c5,
    auth.user.id,
    now,
  );

  writeAuditLog({
    actorId: auth.user.id,
    actorUsername: auth.user.username,
    actorRole: auth.user.role,
    actionType: "TAXPAYER_UPDATED",
    targetEntity: "taxpayers",
    targetId: taxpayerId,
    detail: {
      kodeWp: existing.kode_wp,
      namaPerusahaan,
      jenisUsaha,
      periodYear: period.year,
      scores: s,
    },
  });

  return NextResponse.json({
    taxpayer: {
      id: taxpayerId,
      kodeWp: existing.kode_wp,
      namaPerusahaan,
      jenisUsaha,
      isArchived: Number(existing.is_archived) === 1,
      periodId,
      score: s,
      completeness: evaluateScoreCompleteness(s),
    },
  });
}
