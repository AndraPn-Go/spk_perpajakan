import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { getDb, writeAuditLog } from "@/lib/db";
import { executeSawForPeriod } from "@/lib/saw-runner";

export async function GET(request: Request) {
  const auth = await requireApiAuth("riwayat:view");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const periodYearParam = searchParams.get("year");
  const executorParam = (searchParams.get("executor") ?? "").trim().toLowerCase();
  const dateFrom = searchParams.get("dateFrom") ?? "";
  const dateTo = searchParams.get("dateTo") ?? "";

  const db = getDb();
  const rows = db
    .prepare(`
      SELECT
        id,
        run_code,
        period_id,
        period_year_snapshot,
        period_label_snapshot,
        weight_version_id,
        weight_version_label_snapshot,
        alternatives_count,
        has_ties,
        executed_by_username,
        executed_by_name,
        notes,
        review_status,
        created_at
      FROM saw_runs
      ORDER BY id DESC
    `)
    .all();

  const runs = rows
    .map((r) => ({
      id: Number(r.id),
      runCode: String(r.run_code),
      periodId: Number(r.period_id),
      periodYear: Number(r.period_year_snapshot),
      periodLabel: String(r.period_label_snapshot),
      weightVersionId: Number(r.weight_version_id),
      weightVersionLabel: String(r.weight_version_label_snapshot),
      alternativesCount: Number(r.alternatives_count),
      hasTies: Number(r.has_ties) === 1,
      executedByUsername: String(r.executed_by_username),
      executedByName: String(r.executed_by_name),
      notes: r.notes ? String(r.notes) : null,
      reviewStatus: String(r.review_status),
      createdAt: String(r.created_at),
    }))
    .filter((run) => {
      if (periodYearParam && Number(periodYearParam) !== run.periodYear) {
        return false;
      }
      if (
        executorParam &&
        !run.executedByUsername.toLowerCase().includes(executorParam) &&
        !run.executedByName.toLowerCase().includes(executorParam)
      ) {
        return false;
      }
      if (dateFrom && run.createdAt.slice(0, 10) < dateFrom) {
        return false;
      }
      if (dateTo && run.createdAt.slice(0, 10) > dateTo) {
        return false;
      }
      return true;
    });

  return NextResponse.json({ runs });
}

export async function POST(request: Request) {
  const auth = await requireApiAuth("saw:run");
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  const data = (body ?? {}) as Record<string, unknown>;
  const periodId = Number(data.periodId);
  const taxpayerIds = Array.isArray(data.taxpayerIds)
    ? data.taxpayerIds.map((v) => Number(v))
    : [];
  const allowArchivedIds = Array.isArray(data.allowArchivedIds)
    ? data.allowArchivedIds.map((v) => Number(v))
    : [];
  const notes = typeof data.notes === "string" ? data.notes.trim() : null;

  if (!Number.isInteger(periodId) || periodId <= 0) {
    return NextResponse.json(
      { error: "Periode penilaian tidak valid." },
      { status: 400 },
    );
  }

  const execRes = executeSawForPeriod(periodId, taxpayerIds, allowArchivedIds);
  if (!execRes.ok) {
    return NextResponse.json({ error: execRes.error }, { status: execRes.status });
  }

  const { period, result } = execRes.data;
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, issues: result.issues },
      { status: 400 },
    );
  }

  const db = getDb();
  const now = new Date().toISOString();

  const countRow = db
    .prepare("SELECT COALESCE(MAX(id), 0) AS max_id FROM saw_runs")
    .get() as { max_id: number };
  const nextSeq = Number(countRow.max_id) + 1;
  const runCode = `SAW-${period.year}-${String(nextSeq).padStart(4, "0")}`;

  const criteriaSnapshot = {
    weightVersion: result.weightVersion,
    extremums: result.extremums,
  };

  let savedRunId = 0;

  db.exec("BEGIN");
  try {
    const insRun = db
      .prepare(`
        INSERT INTO saw_runs (
          run_code, period_id, period_year_snapshot, period_label_snapshot,
          weight_version_id, weight_version_label_snapshot, criteria_snapshot_json,
          alternatives_count, has_ties, executed_by, executed_by_username, executed_by_name,
          notes, review_status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'belum_direview', ?)
      `)
      .run(
        runCode,
        period.id,
        period.year,
        period.label,
        result.weightVersion.id,
        result.weightVersion.versionLabel,
        JSON.stringify(criteriaSnapshot),
        result.rankedResults.length,
        result.hasTies ? 1 : 0,
        auth.user.id,
        auth.user.username,
        auth.user.fullName,
        notes && notes.length > 0 ? notes : null,
        now,
      );

    savedRunId = Number(insRun.lastInsertRowid);

    const insItem = db.prepare(`
      INSERT INTO saw_run_items (
        saw_run_id, taxpayer_id, kode_wp_snapshot, nama_perusahaan_snapshot, jenis_usaha_snapshot,
        raw_c1, raw_c2, raw_c3, raw_c4, raw_c5,
        norm_c1, norm_c2, norm_c3, norm_c4, norm_c5,
        contrib_c1, contrib_c2, contrib_c3, contrib_c4, contrib_c5,
        preference_value, rank, is_tied
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of result.rankedResults) {
      insItem.run(
        savedRunId,
        item.taxpayerId,
        item.kodeWp,
        item.namaPerusahaan,
        item.jenisUsaha,
        item.raw.C1,
        item.raw.C2,
        item.raw.C3,
        item.raw.C4,
        item.raw.C5,
        item.normalized.C1,
        item.normalized.C2,
        item.normalized.C3,
        item.normalized.C4,
        item.normalized.C5,
        item.contributions.C1,
        item.contributions.C2,
        item.contributions.C3,
        item.contributions.C4,
        item.contributions.C5,
        item.preferenceValue,
        item.rank,
        item.isTied ? 1 : 0,
      );
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Gagal menyimpan snapshot SAW: ${err.message}`
            : "Gagal menyimpan snapshot SAW.",
      },
      { status: 500 },
    );
  }

  writeAuditLog({
    actorId: auth.user.id,
    actorUsername: auth.user.username,
    actorRole: auth.user.role,
    actionType: "SAW_RUN_SAVED",
    targetEntity: "saw_runs",
    targetId: savedRunId,
    detail: {
      runCode,
      periodYear: period.year,
      weightVersion: result.weightVersion.versionLabel,
      alternativesCount: result.rankedResults.length,
      topAlternative: result.rankedResults[0]
        ? `${result.rankedResults[0].kodeWp} (${result.rankedResults[0].preferenceValue.toFixed(6)})`
        : null,
    },
  });

  return NextResponse.json(
    {
      run: {
        id: savedRunId,
        runCode,
        periodYear: period.year,
        createdAt: now,
      },
    },
    { status: 201 },
  );
}
