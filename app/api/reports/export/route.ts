import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { OFFICIAL_CRITERIA_META, type CriterionCode } from "@/lib/criteria";
import { writeAuditLog } from "@/lib/db";
import { FOLLOW_UP_STATUS_LABELS } from "@/lib/review-constants";
import { getSawRunSnapshotById } from "@/lib/saw-snapshot";

function csvCell(val: unknown): string {
  const s = String(val ?? "");
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(request: Request) {
  const auth = await requireApiAuth("laporan:view");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const runId = Number(searchParams.get("runId"));
  const format = searchParams.get("format") === "xlsx" ? "xlsx" : "csv";
  const mode = searchParams.get("mode") === "detail" ? "detail" : "summary";

  if (!Number.isInteger(runId) || runId <= 0) {
    return NextResponse.json({ error: "ID proses SAW tidak valid." }, { status: 400 });
  }

  const run = getSawRunSnapshotById(runId);
  if (!run) {
    return NextResponse.json(
      { error: "Data proses penilaian tidak ditemukan." },
      { status: 404 },
    );
  }

  writeAuditLog({
    actorId: auth.user.id,
    actorUsername: auth.user.username,
    actorRole: auth.user.role,
    actionType: "REPORT_EXPORTED",
    targetEntity: "saw_runs",
    targetId: run.id,
    detail: { runCode: run.runCode, format, mode },
  });

  if (format === "xlsx") {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "TAX DSS";
    workbook.created = new Date();

    // Sheet 1: Ringkasan Ranking
    const summarySheet = workbook.addWorksheet("Ringkasan Ranking");
    summarySheet.addRow(["LAPORAN REKOMENDASI PRIORITAS PEMERIKSAAN PAJAK (TAX DSS)"]);
    summarySheet.addRow(["Kode Proses", run.runCode, "Periode", run.periodLabel]);
    summarySheet.addRow([
      "Tanggal Penilaian",
      new Date(run.createdAt).toLocaleString("id-ID"),
      "Versi Bobot",
      run.weightVersionLabel,
    ]);
    summarySheet.addRow([
      "Status Review",
      FOLLOW_UP_STATUS_LABELS[run.reviewStatus] ?? run.reviewStatus,
      "Pelaksana",
      `${run.executedByName} (@${run.executedByUsername})`,
    ]);
    summarySheet.addRow([
      "Keterangan",
      "Hasil SAW merupakan rekomendasi berbasis data dan bukan keputusan final pemeriksaan.",
    ]);
    summarySheet.addRow([]);
    summarySheet.addRow([
      "Peringkat",
      "Status Seri",
      "Kode WP",
      "Nama Perusahaan",
      "Jenis Usaha",
      "Nilai Preferensi (Vi)",
    ]);

    for (const item of run.items) {
      summarySheet.addRow([
        item.rank,
        item.isTied ? "Seri" : "-",
        item.kodeWp,
        item.namaPerusahaan,
        item.jenisUsaha,
        Number(item.preferenceValue.toFixed(6)),
      ]);
    }

    // Sheet 2: Detail Perhitungan SAW
    const detailSheet = workbook.addWorksheet("Detail Perhitungan SAW");
    detailSheet.addRow([
      "Peringkat",
      "Kode WP",
      "Nama Perusahaan",
      "Raw C1 (%)",
      "Raw C2 (%)",
      "Raw C3",
      "Raw C4 (Rp M)",
      "Raw C5",
      "Norm r1",
      "Norm r2",
      "Norm r3",
      "Norm r4",
      "Norm r5",
      "Kontribusi C1",
      "Kontribusi C2",
      "Kontribusi C3",
      "Kontribusi C4",
      "Kontribusi C5",
      "Nilai Preferensi (Vi)",
    ]);

    for (const item of run.items) {
      detailSheet.addRow([
        item.rank,
        item.kodeWp,
        item.namaPerusahaan,
        item.raw.C1,
        item.raw.C2,
        item.raw.C3,
        item.raw.C4,
        item.raw.C5,
        Number(item.normalized.C1.toFixed(6)),
        Number(item.normalized.C2.toFixed(6)),
        Number(item.normalized.C3.toFixed(6)),
        Number(item.normalized.C4.toFixed(6)),
        Number(item.normalized.C5.toFixed(6)),
        Number(item.contributions.C1.toFixed(6)),
        Number(item.contributions.C2.toFixed(6)),
        Number(item.contributions.C3.toFixed(6)),
        Number(item.contributions.C4.toFixed(6)),
        Number(item.contributions.C5.toFixed(6)),
        Number(item.preferenceValue.toFixed(6)),
      ]);
    }

    // Sheet 3: Konfigurasi Bobot & Ekstremum
    const metaSheet = workbook.addWorksheet("Konfigurasi Bobot");
    metaSheet.addRow(["Kode", "Kriteria", "Jenis", "Bobot", "Ekstremum Acuan"]);
    const codes: CriterionCode[] = ["C1", "C2", "C3", "C4", "C5"];
    for (const code of codes) {
      const m = OFFICIAL_CRITERIA_META.find((item) => item.code === code)!;
      const ext = run.extremums[code];
      metaSheet.addRow([
        code,
        m.name,
        ext.type.toUpperCase(),
        ext.weight,
        `${ext.extremumLabel} = ${ext.extremumValue}`,
      ]);
    }

    const buffer = await workbook.xlsx.writeBuffer();
    return new NextResponse(buffer as ArrayBuffer, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="laporan_${run.runCode}.xlsx"`,
      },
    });
  }

  // CSV Export (Summary or Detail)
  const lines: string[][] = [
    ["TAX DSS — LAPORAN REKOMENDASI PRIORITAS PEMERIKSAAN (METODE SAW)"],
    ["Kode Proses", run.runCode],
    ["Periode", run.periodLabel],
    ["Tanggal Penilaian", run.createdAt],
    ["Konfigurasi Bobot", run.weightVersionLabel],
    [
      "Keterangan",
      "Hasil SAW adalah rekomendasi berbasis data dan bukan keputusan final pemeriksaan.",
    ],
    [],
  ];

  if (mode === "detail") {
    lines.push([
      "Peringkat",
      "Kode WP",
      "Nama Perusahaan",
      "Raw C1",
      "Raw C2",
      "Raw C3",
      "Raw C4",
      "Raw C5",
      "Norm r1",
      "Norm r2",
      "Norm r3",
      "Norm r4",
      "Norm r5",
      "Nilai Preferensi (Vi)",
    ]);
    for (const item of run.items) {
      lines.push([
        String(item.rank),
        item.kodeWp,
        item.namaPerusahaan,
        String(item.raw.C1),
        String(item.raw.C2),
        String(item.raw.C3),
        String(item.raw.C4),
        String(item.raw.C5),
        item.normalized.C1.toFixed(6),
        item.normalized.C2.toFixed(6),
        item.normalized.C3.toFixed(6),
        item.normalized.C4.toFixed(6),
        item.normalized.C5.toFixed(6),
        item.preferenceValue.toFixed(6),
      ]);
    }
  } else {
    lines.push([
      "Peringkat",
      "Kode WP",
      "Nama Perusahaan",
      "Jenis Usaha",
      "Nilai Preferensi (Vi)",
      "Seri",
    ]);
    for (const item of run.items) {
      lines.push([
        String(item.rank),
        item.kodeWp,
        item.namaPerusahaan,
        item.jenisUsaha,
        item.preferenceValue.toFixed(6),
        item.isTied ? "Ya" : "Tidak",
      ]);
    }
  }

  const csvBody = lines.map((row) => row.map(csvCell).join(",")).join("\r\n");
  return new NextResponse(`\uFEFF${csvBody}`, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="laporan_${run.runCode}_${mode}.csv"`,
    },
  });
}
