import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { executeSawForPeriod } from "@/lib/saw-runner";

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

  return NextResponse.json({
    period,
    calculation: result,
  });
}
