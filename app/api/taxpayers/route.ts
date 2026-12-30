import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { getDb, writeAuditLog } from "@/lib/db";
import {
  evaluateScoreCompleteness,
  validateScoresPayload,
} from "@/lib/taxpayer-validation";

export async function GET(request: Request) {
  const auth = await requireApiAuth("wajib_pajak:view");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const periodIdParam = searchParams.get("periodId");
  const search = (searchParams.get("search") ?? "").trim().toLowerCase();
  const status = searchParams.get("status") ?? "active";

  const db = getDb();

  let periodId = periodIdParam ? Number(periodIdParam) : NaN;
  if (!Number.isInteger(periodId) || periodId <= 0) {
    const defaultPeriod = db
      .prepare(
        "SELECT id FROM assessment_periods WHERE year = 2025 UNION ALL SELECT id FROM assessment_periods ORDER BY id DESC LIMIT 1",
      )
      .get() as { id: number } | undefined;
    periodId = defaultPeriod ? Number(defaultPeriod.id) : 0;
  }

  const rows = db
    .prepare(`
      SELECT
        t.id,
        t.kode_wp,
        t.nama_perusahaan,
        t.jenis_usaha,
        t.is_archived,
        t.created_at,
        t.updated_at,
        s.c1_kepatuhan_spt,
        s.c2_tax_ratio,
        s.c3_riwayat_pemeriksaan,
        s.c4_omzet_usaha,
        s.c5_keterlambatan_bayar,
        s.updated_at AS score_updated_at
      FROM taxpayers t
      LEFT JOIN taxpayer_scores s
        ON s.taxpayer_id = t.id AND s.period_id = ?
      ORDER BY t.kode_wp ASC
    `)
    .all(periodId);

  const items = rows
    .map((r) => {
      const score = {
        c1: r.c1_kepatuhan_spt !== null ? Number(r.c1_kepatuhan_spt) : null,
        c2: r.c2_tax_ratio !== null ? Number(r.c2_tax_ratio) : null,
        c3: r.c3_riwayat_pemeriksaan !== null ? Number(r.c3_riwayat_pemeriksaan) : null,
        c4: r.c4_omzet_usaha !== null ? Number(r.c4_omzet_usaha) : null,
        c5: r.c5_keterlambatan_bayar !== null ? Number(r.c5_keterlambatan_bayar) : null,
      };
      const completeness = evaluateScoreCompleteness(score);
      return {
        id: Number(r.id),
        kodeWp: String(r.kode_wp),
        namaPerusahaan: String(r.nama_perusahaan),
        jenisUsaha: String(r.jenis_usaha),
        isArchived: Number(r.is_archived) === 1,
        createdAt: String(r.created_at),
        updatedAt: String(r.updated_at),
        periodId,
        score,
        scoreUpdatedAt: r.score_updated_at ? String(r.score_updated_at) : null,
        completeness,
      };
    })
    .filter((item) => {
      if (status === "active" && item.isArchived) return false;
      if (status === "archived" && !item.isArchived) return false;
      if (search) {
        return (
          item.kodeWp.toLowerCase().includes(search) ||
          item.namaPerusahaan.toLowerCase().includes(search) ||
          item.jenisUsaha.toLowerCase().includes(search)
        );
      }
      return true;
    });

  return NextResponse.json({ periodId, taxpayers: items });
}

export async function POST(request: Request) {
  const auth = await requireApiAuth("wajib_pajak:write");
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  const data = (body ?? {}) as Record<string, unknown>;
  const kodeWp =
    typeof data.kodeWp === "string" ? data.kodeWp.trim().toUpperCase() : "";
  const namaPerusahaan =
    typeof data.namaPerusahaan === "string" ? data.namaPerusahaan.trim() : "";
  const jenisUsaha =
    typeof data.jenisUsaha === "string" ? data.jenisUsaha.trim() : "";
  const periodId = Number(data.periodId);

  if (!/^[A-Z0-9_-]{2,24}$/.test(kodeWp)) {
    return NextResponse.json(
      { error: "Kode wajib pajak harus 2–24 karakter (huruf, angka, - atau _)." },
      { status: 400 },
    );
  }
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

  const scoreValidation = validateScoresPayload(data);
  if (!scoreValidation.ok) {
    return NextResponse.json({ error: scoreValidation.error }, { status: 400 });
  }

  const db = getDb();
  const periodExists = db
    .prepare("SELECT id, year FROM assessment_periods WHERE id = ?")
    .get(periodId) as { id: number; year: number } | undefined;

  if (!periodExists) {
    return NextResponse.json(
      { error: "Periode penilaian tidak ditemukan." },
      { status: 404 },
    );
  }

  const existingWp = db
    .prepare("SELECT id FROM taxpayers WHERE UPPER(kode_wp) = ?")
    .get(kodeWp);
  if (existingWp) {
    return NextResponse.json(
      { error: `Kode wajib pajak "${kodeWp}" sudah terdaftar.` },
      { status: 409 },
    );
  }

  const now = new Date().toISOString();
  const s = scoreValidation.scores;
  const hasAnyScore =
    s.c1 !== null || s.c2 !== null || s.c3 !== null || s.c4 !== null || s.c5 !== null;

  const insertWp = db
    .prepare(`
      INSERT INTO taxpayers (kode_wp, nama_perusahaan, jenis_usaha, is_archived, created_at, updated_at)
      VALUES (?, ?, ?, 0, ?, ?)
    `)
    .run(kodeWp, namaPerusahaan, jenisUsaha, now, now);

  const taxpayerId = Number(insertWp.lastInsertRowid);

  if (hasAnyScore) {
    db.prepare(`
      INSERT INTO taxpayer_scores (
        taxpayer_id, period_id, c1_kepatuhan_spt, c2_tax_ratio, c3_riwayat_pemeriksaan,
        c4_omzet_usaha, c5_keterlambatan_bayar, updated_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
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
  }

  writeAuditLog({
    actorId: auth.user.id,
    actorUsername: auth.user.username,
    actorRole: auth.user.role,
    actionType: "TAXPAYER_CREATED",
    targetEntity: "taxpayers",
    targetId: taxpayerId,
    detail: { kodeWp, namaPerusahaan, jenisUsaha, periodYear: periodExists.year, scores: s },
  });

  return NextResponse.json(
    {
      taxpayer: {
        id: taxpayerId,
        kodeWp,
        namaPerusahaan,
        jenisUsaha,
        isArchived: false,
        periodId,
        score: s,
        completeness: evaluateScoreCompleteness(s),
      },
    },
    { status: 201 },
  );
}
