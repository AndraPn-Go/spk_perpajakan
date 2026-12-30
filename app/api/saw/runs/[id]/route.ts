import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { getSawRunSnapshotById } from "@/lib/saw-snapshot";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAuth("hasil:view");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const runId = Number(id);
  if (!Number.isInteger(runId) || runId <= 0) {
    return NextResponse.json({ error: "ID proses SAW tidak valid." }, { status: 400 });
  }

  const snapshot = getSawRunSnapshotById(runId);
  if (!snapshot) {
    return NextResponse.json(
      { error: "Snapshot hasil penilaian tidak ditemukan." },
      { status: 404 },
    );
  }

  return NextResponse.json({ run: snapshot });
}
