import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { getDb, writeAuditLog } from "@/lib/db";
import { validateScoresPayload } from "@/lib/taxpayer-validation";

interface ParsedRow {
  rowNumber: number;
  kodeWp: string;
  namaPerusahaan: string;
  jenisUsaha: string;
  c1: unknown;
  c2: unknown;
  c3: unknown;
  c4: unknown;
  c5: unknown;
}

function parseCsvLines(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const lines = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return [];

  const firstLine = lines[0];
  const delimiter =
    (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0)
      ? ";"
      : ",";

  return lines.map((line) => {
    const cells: string[] = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        cells.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  });
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function mapRawTableToRows(table: unknown[][]): ParsedRow[] {
  if (table.length < 2) {
    return [];
  }
  const headers = table[0].map((cell) => normalizeHeader(String(cell ?? "")));

  const findCol = (candidates: string[]) =>
    headers.findIndex((h) => candidates.some((c) => h === c || h.startsWith(c)));

  const idxKode = findCol(["kodewp", "kode", "kodewajibpajak"]);
  const idxNama = findCol(["namaperusahaan", "nama", "perusahaan"]);
  const idxJenis = findCol(["jenisusaha", "jenis", "bidangusaha"]);
  const idxC1 = findCol(["c1", "kepatuhan"]);
  const idxC2 = findCol(["c2", "taxratio"]);
  const idxC3 = findCol(["c3", "riwayat"]);
  const idxC4 = findCol(["c4", "omzet"]);
  const idxC5 = findCol(["c5", "keterlambatan"]);

  if (idxKode < 0 || idxNama < 0 || idxJenis < 0) {
    throw new Error(
      "Header wajib memiliki kolom kode_wp, nama_perusahaan, dan jenis_usaha.",
    );
  }

  const parsed: ParsedRow[] = [];
  for (let i = 1; i < table.length; i += 1) {
    const row = table[i];
    const kodeWp = String(row[idxKode] ?? "").trim().toUpperCase();
    const namaPerusahaan = String(row[idxNama] ?? "").trim();
    const jenisUsaha = String(row[idxJenis] ?? "").trim();

    if (!kodeWp && !namaPerusahaan && !jenisUsaha) continue;

    parsed.push({
      rowNumber: i + 1,
      kodeWp,
      namaPerusahaan,
      jenisUsaha,
      c1: idxC1 >= 0 ? row[idxC1] ?? null : null,
      c2: idxC2 >= 0 ? row[idxC2] ?? null : null,
      c3: idxC3 >= 0 ? row[idxC3] ?? null : null,
      c4: idxC4 >= 0 ? row[idxC4] ?? null : null,
      c5: idxC5 >= 0 ? row[idxC5] ?? null : null,
    });
  }
  return parsed;
}

export async function POST(request: Request) {
  const auth = await requireApiAuth("wajib_pajak:write");
  if (!auth.ok) return auth.response;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Permintaan harus menggunakan multipart/form-data." },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  const periodId = Number(formData.get("periodId"));

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "File CSV atau Excel (.xlsx) wajib dipilih." },
      { status: 400 },
    );
  }
  if (!Number.isInteger(periodId) || periodId <= 0) {
    return NextResponse.json(
      { error: "Periode penilaian tidak valid." },
      { status: 400 },
    );
  }

  const db = getDb();
  const period = db
    .prepare("SELECT id, year FROM assessment_periods WHERE id = ?")
    .get(periodId) as { id: number; year: number } | undefined;

  if (!period) {
    return NextResponse.json(
      { error: "Periode penilaian tidak ditemukan." },
      { status: 404 },
    );
  }

  const fileName = file.name.toLowerCase();
  let rows: ParsedRow[] = [];

  try {
    if (fileName.endsWith(".csv")) {
      const text = await file.text();
      const matrix = parseCsvLines(text);
      rows = mapRawTableToRows(matrix);
    } else if (fileName.endsWith(".xlsx")) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer as unknown as Parameters<typeof workbook.xlsx.load>[0]);
      const sheet = workbook.worksheets[0];
      if (!sheet) {
        return NextResponse.json(
          { error: "Workbook Excel tidak memiliki worksheet." },
          { status: 400 },
        );
      }
      const matrix: unknown[][] = [];
      sheet.eachRow((row) => {
        const vals = Array.isArray(row.values) ? row.values.slice(1) : [];
        matrix.push(
          vals.map((cell) => {
            if (cell && typeof cell === "object" && "result" in cell) {
              return (cell as { result: unknown }).result;
            }
            return cell ?? null;
          }),
        );
      });
      rows = mapRawTableToRows(matrix);
    } else {
      return NextResponse.json(
        { error: "Format file tidak didukung. Gunakan file .csv atau .xlsx." },
        { status: 400 },
      );
    }
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal membaca berkas impor. Pastikan format kolom benar.",
      },
      { status: 400 },
    );
  }

  if (rows.length === 0) {
    return NextResponse.json(
      { error: "Berkas tidak memiliki baris data untuk diimpor." },
      { status: 400 },
    );
  }

  const rowErrors: string[] = [];
  const validatedRows: Array<{
    kodeWp: string;
    namaPerusahaan: string;
    jenisUsaha: string;
    scores: {
      c1: number | null;
      c2: number | null;
      c3: number | null;
      c4: number | null;
      c5: number | null;
    };
  }> = [];

  for (const r of rows) {
    if (!/^[A-Z0-9_-]{2,24}$/.test(r.kodeWp)) {
      rowErrors.push(`Baris ${r.rowNumber}: kode_wp "${r.kodeWp}" tidak valid.`);
      continue;
    }
    if (r.namaPerusahaan.length < 2 || r.namaPerusahaan.length > 120) {
      rowErrors.push(`Baris ${r.rowNumber}: nama_perusahaan wajib 2–120 karakter.`);
      continue;
    }
    if (r.jenisUsaha.length < 2 || r.jenisUsaha.length > 80) {
      rowErrors.push(`Baris ${r.rowNumber}: jenis_usaha wajib 2–80 karakter.`);
      continue;
    }

    const scoreRes = validateScoresPayload({
      c1: r.c1,
      c2: r.c2,
      c3: r.c3,
      c4: r.c4,
      c5: r.c5,
    });
    if (!scoreRes.ok) {
      rowErrors.push(`Baris ${r.rowNumber} (${r.kodeWp}): ${scoreRes.error}`);
      continue;
    }

    validatedRows.push({
      kodeWp: r.kodeWp,
      namaPerusahaan: r.namaPerusahaan,
      jenisUsaha: r.jenisUsaha,
      scores: scoreRes.scores,
    });
  }

  if (rowErrors.length > 0) {
    return NextResponse.json(
      {
        error: "Impor dibatalkan karena terdapat baris data yang tidak valid.",
        details: rowErrors,
      },
      { status: 400 },
    );
  }

  const now = new Date().toISOString();
  let createdCount = 0;
  let updatedCount = 0;

  db.exec("BEGIN");
  try {
    for (const item of validatedRows) {
      const existing = db
        .prepare("SELECT id, is_archived FROM taxpayers WHERE UPPER(kode_wp) = ?")
        .get(item.kodeWp) as { id: number; is_archived: number } | undefined;

      let taxpayerId: number;
      if (existing) {
        taxpayerId = Number(existing.id);
        db.prepare(
          "UPDATE taxpayers SET nama_perusahaan = ?, jenis_usaha = ?, updated_at = ? WHERE id = ?",
        ).run(item.namaPerusahaan, item.jenisUsaha, now, taxpayerId);
        updatedCount += 1;
      } else {
        const ins = db
          .prepare(
            "INSERT INTO taxpayers (kode_wp, nama_perusahaan, jenis_usaha, is_archived, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?)",
          )
          .run(item.kodeWp, item.namaPerusahaan, item.jenisUsaha, now, now);
        taxpayerId = Number(ins.lastInsertRowid);
        createdCount += 1;
      }

      const s = item.scores;
      const hasAny =
        s.c1 !== null || s.c2 !== null || s.c3 !== null || s.c4 !== null || s.c5 !== null;
      if (hasAny) {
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
      }
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Gagal menyimpan data impor: ${err.message}`
            : "Gagal menyimpan data impor.",
      },
      { status: 500 },
    );
  }

  writeAuditLog({
    actorId: auth.user.id,
    actorUsername: auth.user.username,
    actorRole: auth.user.role,
    actionType: "TAXPAYER_IMPORTED",
    targetEntity: "taxpayers",
    targetId: period.year,
    detail: {
      fileName: file.name,
      periodYear: period.year,
      totalRows: validatedRows.length,
      createdCount,
      updatedCount,
    },
  });

  return NextResponse.json({
    ok: true,
    totalRows: validatedRows.length,
    createdCount,
    updatedCount,
  });
}
