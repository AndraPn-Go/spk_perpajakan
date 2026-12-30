import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { getDb, writeAuditLog } from "@/lib/db";

export async function GET() {
  const auth = await requireApiAuth("wajib_pajak:view");
  if (!auth.ok) return auth.response;

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, year, label, is_active, created_at
       FROM assessment_periods
       ORDER BY year DESC`,
    )
    .all();

  return NextResponse.json({
    periods: rows.map((r) => ({
      id: Number(r.id),
      year: Number(r.year),
      label: String(r.label),
      isActive: Number(r.is_active) === 1,
      createdAt: String(r.created_at),
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requireApiAuth("settings:manage");
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  const data = (body ?? {}) as Record<string, unknown>;
  const year = Number(data.year);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    return NextResponse.json(
      { error: "Tahun pajak harus bilangan bulat antara 2000–2100." },
      { status: 400 },
    );
  }

  const label =
    typeof data.label === "string" && data.label.trim().length > 0
      ? data.label.trim()
      : `Tahun Pajak ${year}`;

  const db = getDb();
  const existing = db
    .prepare("SELECT id FROM assessment_periods WHERE year = ?")
    .get(year);

  if (existing) {
    return NextResponse.json(
      { error: `Periode Tahun Pajak ${year} sudah terdaftar.` },
      { status: 409 },
    );
  }

  const now = new Date().toISOString();
  const res = db
    .prepare(
      `INSERT INTO assessment_periods (year, label, is_active, created_at)
       VALUES (?, ?, 1, ?)`,
    )
    .run(year, label, now);

  const periodId = Number(res.lastInsertRowid);
  writeAuditLog({
    actorId: auth.user.id,
    actorUsername: auth.user.username,
    actorRole: auth.user.role,
    actionType: "PERIOD_CREATED",
    targetEntity: "assessment_periods",
    targetId: periodId,
    detail: { year, label },
  });

  return NextResponse.json(
    {
      period: {
        id: periodId,
        year,
        label,
        isActive: true,
        createdAt: now,
      },
    },
    { status: 201 },
  );
}
