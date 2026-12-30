"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { OFFICIAL_CRITERIA_META, type CriterionCode } from "@/lib/criteria-meta";
import { FOLLOW_UP_STATUS_LABELS } from "@/lib/review-constants";
import type { SawRunSnapshotDetail } from "@/lib/saw-snapshot";

interface ReportRunOption {
  id: number;
  runCode: string;
  periodYear: number;
  createdAt: string;
}

interface ReportViewerProps {
  run: SawRunSnapshotDetail | null;
  availableRuns: ReportRunOption[];
  availableYears: number[];
  selectedYearFilter: string;
}

export default function ReportViewer({
  run,
  availableRuns,
  availableYears,
  selectedYearFilter,
}: ReportViewerProps) {
  const router = useRouter();
  const [reportMode, setReportMode] = useState<"summary" | "detail">("summary");

  const codes: CriterionCode[] = ["C1", "C2", "C3", "C4", "C5"];

  return (
    <div className="space-y-6">
      {/* Kontrol Filter & Ekspor (disembunyikan saat cetak) */}
      <section className="ios-glass rounded-3xl p-5 print:hidden">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
              Filter Periode
            </label>
            <select
              value={selectedYearFilter}
              onChange={(e) => {
                const yr = e.target.value;
                router.push(yr ? `/laporan?year=${yr}` : "/laporan");
              }}
              className="ios-input w-full px-3 py-2 text-sm"
            >
              <option value="">Semua Periode</option>
              {availableYears.map((y) => (
                <option key={y} value={String(y)}>
                  Tahun Pajak {y}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
              Pilih Proses Penilaian (Snapshot)
            </label>
            <select
              value={run?.id ?? ""}
              disabled={availableRuns.length === 0}
              onChange={(e) => {
                const qs = new URLSearchParams();
                if (selectedYearFilter) qs.set("year", selectedYearFilter);
                qs.set("runId", e.target.value);
                router.push(`/laporan?${qs.toString()}`);
              }}
              className="ios-input w-full px-3 py-2 text-sm"
            >
              {availableRuns.length === 0 ? (
                <option value="">Belum ada proses penilaian</option>
              ) : (
                availableRuns.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.runCode} — Tahun {r.periodYear} (
                    {new Date(r.createdAt).toLocaleString("id-ID")})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
              Jenis Tampilan Laporan
            </label>
            <select
              value={reportMode}
              onChange={(e) =>
                setReportMode(e.target.value as "summary" | "detail")
              }
              className="ios-input w-full px-3 py-2 text-sm"
            >
              <option value="summary">Ringkasan Hasil Ranking</option>
              <option value="detail">Detail Perhitungan SAW</option>
            </select>
          </div>
        </div>

        {run && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-900/10 pt-4">
            <button
              type="button"
              onClick={() => window.print()}
              className="ios-btn-primary px-4 py-2 text-xs font-semibold"
            >
              Cetak / Simpan PDF
            </button>
            <a
              href={`/api/reports/export?runId=${run.id}&format=csv&mode=${reportMode}`}
              className="ios-btn-secondary px-4 py-2 text-xs font-semibold"
            >
              Ekspor CSV ({reportMode === "detail" ? "Detail" : "Ringkasan"})
            </a>
            <a
              href={`/api/reports/export?runId=${run.id}&format=xlsx`}
              className="rounded-xl bg-[#34C759] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:brightness-95"
            >
              Ekspor Excel (.xlsx Lengkap)
            </a>
          </div>
        )}
      </section>

      {!run ? (
        <div className="ios-glass rounded-3xl p-8 text-center">
          <p className="text-sm text-[#636366]">
            Belum ada proses penilaian SAW yang tersedia untuk filter ini.
          </p>
          <div className="mt-4">
            <Link
              href="/saw"
              className="ios-btn-primary inline-flex px-4 py-2 text-xs font-semibold"
            >
              Jalankan Perhitungan SAW
            </Link>
          </div>
        </div>
      ) : (
        /* Konten Laporan Siap Cetak */
        <article className="ios-glass-strong space-y-6 rounded-3xl p-8 print:rounded-none print:border-0 print:p-0 print:shadow-none">
          <header className="border-b-2 border-[#007AFF] pb-4 print:border-black">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[#007AFF] print:text-black">
                  TAX DSS — TAX AUDIT DECISION SUPPORT SYSTEM
                </p>
                <h2 className="mt-1 text-xl font-bold text-[#1C1C1E]">
                  {reportMode === "summary"
                    ? "LAPORAN RINGKASAN REKOMENDASI PRIORITAS PEMERIKSAAN"
                    : "LAPORAN DETAIL PERHITUNGAN METODE SAW"}
                </h2>
              </div>
              <div className="font-mono text-xs font-bold text-[#007AFF] print:text-black">
                {run.runCode}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-white/60 p-3 text-xs print:rounded-none print:bg-slate-50 sm:grid-cols-4">
              <div>
                <div className="text-[#636366]">Periode Penilaian</div>
                <div className="font-semibold text-[#1C1C1E]">
                  {run.periodLabel}
                </div>
              </div>
              <div>
                <div className="text-[#636366]">Tanggal Penilaian</div>
                <div className="font-semibold text-[#1C1C1E]">
                  {new Date(run.createdAt).toLocaleString("id-ID")}
                </div>
              </div>
              <div>
                <div className="text-[#636366]">Konfigurasi Bobot</div>
                <div className="font-semibold text-[#1C1C1E]">
                  {run.weightVersionLabel}
                </div>
              </div>
              <div>
                <div className="text-[#636366]">Status Review</div>
                <div className="font-semibold text-[#1C1C1E]">
                  {FOLLOW_UP_STATUS_LABELS[run.reviewStatus] ?? run.reviewStatus}
                </div>
              </div>
            </div>
          </header>

          {/* Tabel Ringkasan Ranking */}
          <section>
            <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-[#1C1C1E]">
              1. Hasil Peringkat Prioritas Rekomendasi
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-300 text-left text-xs">
                <thead>
                  <tr className="bg-[#007AFF] text-white print:bg-slate-800">
                    <th className="border border-slate-300 px-3 py-2">Peringkat</th>
                    <th className="border border-slate-300 px-3 py-2">Kode WP</th>
                    <th className="border border-slate-300 px-3 py-2">
                      Nama Perusahaan
                    </th>
                    <th className="border border-slate-300 px-3 py-2">
                      Jenis Usaha
                    </th>
                    <th className="border border-slate-300 px-3 py-2">
                      Nilai Preferensi (Vᵢ)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {run.items.map((item) => (
                    <tr key={item.id}>
                      <td className="border border-slate-300 px-3 py-2 font-bold tabular-nums">
                        {item.rank} {item.isTied ? "(Seri)" : ""}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 font-mono font-semibold">
                        {item.kodeWp}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 font-semibold">
                        {item.namaPerusahaan}
                      </td>
                      <td className="border border-slate-300 px-3 py-2">
                        {item.jenisUsaha}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 font-mono font-bold tabular-nums">
                        {item.preferenceValue.toFixed(6)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Konfigurasi Bobot */}
          <section>
            <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-[#0F2942]">
              2. Konfigurasi Kriteria & Bobot yang Digunakan
            </h3>
            <table className="w-full border-collapse border border-slate-300 text-left text-xs">
              <thead>
                <tr className="bg-slate-100 text-[#0F2942]">
                  <th className="border border-slate-300 px-3 py-2">Kode</th>
                  <th className="border border-slate-300 px-3 py-2">Kriteria</th>
                  <th className="border border-slate-300 px-3 py-2">Jenis</th>
                  <th className="border border-slate-300 px-3 py-2">Bobot</th>
                  <th className="border border-slate-300 px-3 py-2">
                    Ekstremum Acuan
                  </th>
                </tr>
              </thead>
              <tbody>
                {codes.map((code) => {
                  const meta = OFFICIAL_CRITERIA_META.find((m) => m.code === code)!;
                  const ext = run.extremums[code];
                  return (
                    <tr key={code}>
                      <td className="border border-slate-300 px-3 py-1.5 font-mono font-bold">
                        {code}
                      </td>
                      <td className="border border-slate-300 px-3 py-1.5">
                        {meta.name}
                      </td>
                      <td className="border border-slate-300 px-3 py-1.5 uppercase">
                        {ext.type}
                      </td>
                      <td className="border border-slate-300 px-3 py-1.5 font-mono tabular-nums">
                        {ext.weight.toFixed(2)}
                      </td>
                      <td className="border border-slate-300 px-3 py-1.5 font-mono tabular-nums">
                        {ext.extremumLabel} = {ext.extremumValue}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          {/* Detail Matriks Awal & Normalisasi saat mode Detail */}
          {reportMode === "detail" && (
            <>
              <section>
                <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-[#0F2942]">
                  3. Matriks Keputusan Awal (X)
                </h3>
                <table className="w-full border-collapse border border-slate-300 text-left text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-[#0F2942]">
                      <th className="border border-slate-300 px-3 py-2">Kode</th>
                      <th className="border border-slate-300 px-3 py-2">
                        Perusahaan
                      </th>
                      <th className="border border-slate-300 px-3 py-2">C1 (%)</th>
                      <th className="border border-slate-300 px-3 py-2">C2 (%)</th>
                      <th className="border border-slate-300 px-3 py-2">C3</th>
                      <th className="border border-slate-300 px-3 py-2">
                        C4 (Rp M)
                      </th>
                      <th className="border border-slate-300 px-3 py-2">C5</th>
                    </tr>
                  </thead>
                  <tbody>
                    {run.items.map((item) => (
                      <tr key={item.id}>
                        <td className="border border-slate-300 px-3 py-1.5 font-mono font-bold">
                          {item.kodeWp}
                        </td>
                        <td className="border border-slate-300 px-3 py-1.5">
                          {item.namaPerusahaan}
                        </td>
                        <td className="border border-slate-300 px-3 py-1.5 tabular-nums">
                          {item.raw.C1}
                        </td>
                        <td className="border border-slate-300 px-3 py-1.5 tabular-nums">
                          {item.raw.C2}
                        </td>
                        <td className="border border-slate-300 px-3 py-1.5 tabular-nums">
                          {item.raw.C3}
                        </td>
                        <td className="border border-slate-300 px-3 py-1.5 tabular-nums">
                          {item.raw.C4}
                        </td>
                        <td className="border border-slate-300 px-3 py-1.5 tabular-nums">
                          {item.raw.C5}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              <section>
                <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-[#0F2942]">
                  4. Matriks Normalisasi (R) & Nilai Preferensi (Vᵢ)
                </h3>
                <table className="w-full border-collapse border border-slate-300 text-left text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-[#0F2942]">
                      <th className="border border-slate-300 px-3 py-2">Kode</th>
                      <th className="border border-slate-300 px-3 py-2">r₁</th>
                      <th className="border border-slate-300 px-3 py-2">r₂</th>
                      <th className="border border-slate-300 px-3 py-2">r₃</th>
                      <th className="border border-slate-300 px-3 py-2">r₄</th>
                      <th className="border border-slate-300 px-3 py-2">r₅</th>
                      <th className="border border-slate-300 px-3 py-2">
                        Preferensi (Vᵢ)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {run.items.map((item) => (
                      <tr key={item.id}>
                        <td className="border border-slate-300 px-3 py-1.5 font-mono font-bold">
                          {item.kodeWp}
                        </td>
                        <td className="border border-slate-300 px-3 py-1.5 font-mono tabular-nums">
                          {item.normalized.C1.toFixed(6)}
                        </td>
                        <td className="border border-slate-300 px-3 py-1.5 font-mono tabular-nums">
                          {item.normalized.C2.toFixed(6)}
                        </td>
                        <td className="border border-slate-300 px-3 py-1.5 font-mono tabular-nums">
                          {item.normalized.C3.toFixed(6)}
                        </td>
                        <td className="border border-slate-300 px-3 py-1.5 font-mono tabular-nums">
                          {item.normalized.C4.toFixed(6)}
                        </td>
                        <td className="border border-slate-300 px-3 py-1.5 font-mono tabular-nums">
                          {item.normalized.C5.toFixed(6)}
                        </td>
                        <td className="border border-slate-300 px-3 py-1.5 font-mono font-bold tabular-nums">
                          {item.preferenceValue.toFixed(6)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            </>
          )}

          {/* Keterangan Wajib */}
          <footer className="rounded-lg border border-slate-300 bg-slate-50 p-4 text-xs text-slate-700">
            <strong>Keterangan Resmi:</strong> Laporan ini dihasilkan oleh aplikasi internal TAX DSS sebagai{" "}
            <strong>rekomendasi prioritas pertimbangan pemeriksaan pajak</strong> berdasarkan metode Simple Additive Weighting (SAW). Dokumen ini bukan keputusan final pemeriksaan maupun bukti pelanggaran pajak.
          </footer>
        </article>
      )}
    </div>
  );
}
