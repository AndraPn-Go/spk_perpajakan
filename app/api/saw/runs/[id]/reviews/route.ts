import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { getDb, writeAuditLog } from "@/lib/db";
import { FOLLOW_UP_STATUSES } from "@/lib/review-constants";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth("hasil:review");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const runId = Number(id);
  if (!Number.isInteger(runId) || runId <= 0) {
    return NextResponse.json({ error: "ID proses SAW tidak valid." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  const data = (body ?? {}) as Record<string, unknown>;
  const followUpStatus =
    typeof data.followUpStatus === "string" ? data.followUpStatus.trim() : "";
  const evaluationNote =
    typeof data.evaluationNote === "string" ? data.evaluationNote.trim() : "";
  const sawRunItemId =
    data.sawRunItemId !== null &&
    data.sawRunItemId !== undefined &&
    data.sawRunItemId !== ""
      ? Number(data.sawRunItemId)
      : null;

  if (!FOLLOW_UP_STATUSES.includes(followUpStatus as (typeof FOLLOW_UP_STATUSES)[number])) {
    return NextResponse.json(
      { error: "Status tindak lanjut tidak valid." },
      { status: 400 },
    );
  }

  if (evaluationNote.length < 5 || evaluationNote.length > 2000) {
    return NextResponse.json(
      { error: "Catatan evaluasi harus 5–2000 karakter." },
      { status: 400 },
    );
  }

  const db = getDb();
  const run = db
    .prepare("SELECT id, run_code FROM saw_runs WHERE id = ?")
    .get(runId) as { id: number; run_code: string } | undefined;

  if (!run) {
    return NextResponse.json(
      { error: "Snapshot penilaian tidak ditemukan." },
      { status: 404 },
    );
  }

  if (sawRunItemId !== null) {
    const item = db
      .prepare("SELECT id FROM saw_run_items WHERE id = ? AND saw_run_id = ?")
      .get(sawRunItemId, runId);
    if (!item) {
      return NextResponse.json(
        { error: "Item wajib pajak pada snapshot ini tidak ditemukan." },
        { status: 404 },
      );
    }
  }

  const now = new Date().toISOString();
  let reviewId = 0;

  db.exec("BEGIN");
  try {
    const res = db
      .prepare(`
        INSERT INTO saw_reviews (
          saw_run_id, saw_run_item_id, reviewer_id, reviewer_username, reviewer_name,
          follow_up_status, evaluation_note, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        runId,
        sawRunItemId,
        auth.user.id,
        auth.user.username,
        auth.user.fullName,
        followUpStatus,
        evaluationNote,
        now,
      );
    reviewId = Number(res.lastInsertRowid);

    db.prepare("UPDATE saw_runs SET review_status = ? WHERE id = ?").run(
      followUpStatus,
      runId,
    );

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Gagal menyimpan review: ${err.message}`
            : "Gagal menyimpan review.",
      },
      { status: 500 },
    );
  }

  writeAuditLog({
    actorId: auth.user.id,
    actorUsername: auth.user.username,
    actorRole: auth.user.role,
    actionType: "REVIEW_SUBMITTED",
    targetEntity: "saw_runs",
    targetId: runId,
    detail: {
      reviewId,
      runCode: run.run_code,
      sawRunItemId,
      followUpStatus,
    },
  });

  return NextResponse.json(
    {
      review: {
        id: reviewId,
        sawRunId: runId,
        sawRunItemId,
        followUpStatus,
        evaluationNote,
        createdAt: now,
      },
    },
    { status: 201 },
  );
}
