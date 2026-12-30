import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";

export async function GET(request: Request) {
  const auth = await requireApiAuth("wajib_pajak:view");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") === "xlsx" ? "xlsx" : "csv";

  const headers = [
    "kode_wp",
    "nama_perusahaan",
    "jenis_usaha",
    "c1",
    "c2",
    "c3",
    "c4",
    "c5",
  ];
  const sampleRows = [
    ["WP-101", "PT Contoh Sejahtera", "Perdagangan", 78, 9.5, 4, 42.5, 3],
    ["WP-102", "CV Contoh Mandiri", "Jasa Logistik", 84, 11, "", 28, 2],
  ];

  if (format === "xlsx") {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Template Wajib Pajak");
    sheet.addRow(headers);
    for (const row of sampleRows) {
      sheet.addRow(row);
    }
    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return new NextResponse(arrayBuffer as ArrayBuffer, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="template_wajib_pajak.xlsx"',
      },
    });
  }

  const csvLines = [headers.join(","), ...sampleRows.map((r) => r.join(","))].join(
    "\r\n",
  );
  return new NextResponse(`\uFEFF${csvLines}`, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="template_wajib_pajak.csv"',
    },
  });
}
