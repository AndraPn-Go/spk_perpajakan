"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CriteriaWeightVersion } from "@/lib/criteria-meta";
import type { SawCalculationOutput, SawValidationIssue } from "@/lib/saw";
import type { PeriodOption, TaxpayerItem } from "@/components/TaxpayersManager";

interface SawCalculatorProps {
  periods: PeriodOption[];
  initialPeriodId: number;
  initialTaxpayers: TaxpayerItem[];
  activeWeightVersion: CriteriaWeightVersion;
}

export default function SawCalculator({
  periods,
  initialPeriodId,
  initialTaxpayers,
  activeWeightVersion,
}: SawCalculatorProps) {
  const router = useRouter();
  const [selectedPeriodId, setSelectedPeriodId] = useState(initialPeriodId);
  const [taxpayers, setTaxpayers] = useState<TaxpayerItem[]>(initialTaxpayers);
  const [showArchived, setShowArchived] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>(() =>
    initialTaxpayers
      .filter((t) => !t.isArchived && t.completeness.isComplete)
      .map((t) => t.id),
  );
  const [loadingPeriod, setLoadingPeriod] = useState(false);

  const [preview, setPreview] = useState<SawCalculationOutput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [issues, setIssues] = useState<SawValidationIssue[]>([]);
  const [computing, setComputing] = useState(false);

  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedRun, setSavedRun] = useState<{ id: number; runCode: string } | null>(null);

  async function loadPeriodTaxpayers(periodId: number, includeArchived: boolean) {
    setLoadingPeriod(true);
    setPreview(null);
    setError(null);
    setIssues([]);
    setSavedRun(null);

    try {
      const qs = new URLSearchParams({
        periodId: String(periodId),
        status: includeArchived ? "all" : "active",
      });
      const res = await fetch(`/api/taxpayers?${qs.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as { taxpayers: TaxpayerItem[] };
        setTaxpayers(data.taxpayers);
        setSelectedIds(
          data.taxpayers
            .filter((t) => !t.isArchived && t.completeness.isComplete)
            .map((t) => t.id),
        );
      }
    } finally {
      setLoadingPeriod(false);
    }
  }

  function toggleSelection(id: number) {
    setPreview(null);
    setSavedRun(null);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function selectAllComplete() {
    setPreview(null);
    setSelectedIds(
      taxpayers
        .filter((t) => (!t.isArchived || showArchived) && t.completeness.isComplete)
        .map((t) => t.id),
    );
  }

  function clearSelection() {
    setPreview(null);
    setSelectedIds([]);
  }

  const allowArchivedIds = taxpayers
    .filter((t) => t.isArchived && selectedIds.includes(t.id))
    .map((t) => t.id);

  async function handleRunPreview() {
    setError(null);
    setIssues([]);
    setPreview(null);
    setSavedRun(null);
    setComputing(true);

    try {
      const res = await fetch("/api/saw/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          periodId: selectedPeriodId,
          taxpayerIds: selectedIds,
          allowArchivedIds,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        issues?: SawValidationIssue[];
        calculation?: SawCalculationOutput;
      };

      if (!res.ok || !data.calculation) {
        setError(data.error ?? "Perhitungan SAW gagal dijalankan.");
        setIssues(data.issues ?? []);
        return;
      }

      setPreview(data.calculation);
    } catch {
      setError("Terjadi gangguan jaringan saat menjalankan perhitungan SAW.");
    } finally {
      setComputing(false);
    }
  }

  async function handleSaveSnapshot() {
    if (!preview) return;
    setError(null);
    setSaving(true);

    try {
      const res = await fetch("/api/saw/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          periodId: selectedPeriodId,
          taxpayerIds: selectedIds,
          allowArchivedIds,
          notes,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        issues?: SawValidationIssue[];
        run?: { id: number; runCode: string };
      };
      if (!res.ok || !data.run) {
        setError(data.error ?? "Gagal menyimpan proses penilaian SAW.");
        setIssues(data.issues ?? []);
        return;
      }

      setSavedRun(data.run);
      router.refresh();
    } catch {
      setError("Terjadi gangguan jaringan saat menyimpan snapshot SAW.");
    } finally {
      setSaving(false);
    }
  }

  const selectedItems = taxpayers.filter((t) => selectedIds.includes(t.id));
  const incompleteSelectedCount = selectedItems.filter(
    (t) => !t.completeness.isComplete,
  ).length;

  return (
    <div className="space-y-6">
      {/* Ringkasan Konfigurasi Aktif & Pilihan Periode */}
      <section className="ios-glass rounded-3xl p-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
              1. Pilih Periode Penilaian
            </label>
            <select
              value={selectedPeriodId}
              onChange={(e) => {
                const pid = Number(e.target.value);
                setSelectedPeriodId(pid);
                void loadPeriodTaxpayers(pid, showArchived);
              }}
              className="ios-input w-full px-3 py-2 text-sm font-medium"
            >
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="ios-glass-subtle rounded-2xl px-4 py-2.5 text-xs">
            <div className="text-[#636366]">Versi Bobot Aktif</div>
            <div className="mt-0.5 font-bold text-[#1C1C1E]">
              {activeWeightVersion.versionLabel}
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-[#007AFF]">
              C1:{activeWeightVersion.items.C1.weight.toFixed(2)} | C2:
              {activeWeightVersion.items.C2.weight.toFixed(2)} | C3:
              {activeWeightVersion.items.C3.weight.toFixed(2)} | C4:
              {activeWeightVersion.items.C4.weight.toFixed(2)} | C5:
              {activeWeightVersion.items.C5.weight.toFixed(2)}
            </div>
          </div>

          <div className="ios-glass-subtle rounded-2xl px-4 py-2.5 text-xs">
            <div className="text-[#636366]">Ringkasan Validasi Sebelum Hitung</div>
            <div className="mt-0.5 font-bold text-[#1C1C1E]">
              {selectedIds.length} perusahaan dipilih
            </div>
            <div
              className={`mt-0.5 font-medium ${
                incompleteSelectedCount > 0 ? "text-[#b56700]" : "text-[#1f8a3c]"
              }`}
            >
              {incompleteSelectedCount > 0
                ? `${incompleteSelectedCount} pilihan belum lengkap (harus diperbaiki)`
                : "Seluruh pilihan memiliki data C1–C5 lengkap"}
            </div>
          </div>
        </div>
      </section>

      {/* Pilihan Alternatif Wajib Pajak */}
      <section className="ios-glass overflow-hidden rounded-3xl">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-900/10 px-6 py-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-bold text-[#1C1C1E]">
              2. Pilih Daftar Perusahaan (Alternatif)
            </h3>
            <p className="text-xs text-[#636366]">
              Perusahaan berstatus arsip tidak disertakan otomatis.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="mr-2 flex items-center gap-1.5 text-xs text-[#3C3C43]">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => {
                  const next = e.target.checked;
                  setShowArchived(next);
                  void loadPeriodTaxpayers(selectedPeriodId, next);
                }}
              />
              Tampilkan data arsip
            </label>
            <button
              type="button"
              onClick={selectAllComplete}
              className="ios-btn-secondary px-3 py-1.5 text-xs font-semibold"
            >
              Pilih Semua Lengkap
            </button>
            <button
              type="button"
              onClick={clearSelection}
              className="rounded-xl border border-slate-900/15 bg-white/70 px-3 py-1.5 text-xs font-semibold text-[#636366] hover:bg-white"
            >
              Kosongkan
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="ios-table-head text-xs uppercase tracking-wider">
                <th className="px-4 py-3">Pilih</th>
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Perusahaan</th>
                <th className="px-4 py-3">C1</th>
                <th className="px-4 py-3">C2</th>
                <th className="px-4 py-3">C3</th>
                <th className="px-4 py-3">C4</th>
                <th className="px-4 py-3">C5</th>
                <th className="px-4 py-3">Status Data</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/10">
              {loadingPeriod ? (
                <tr>
                  <td colSpan={9} className="px-6 py-6 text-center text-[#636366]">
                    Memuat wajib pajak...
                  </td>
                </tr>
              ) : taxpayers.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-6 text-center text-[#636366]">
                    Tidak ada wajib pajak pada periode ini.
                  </td>
                </tr>
              ) : (
                taxpayers.map((item) => {
                  const checked = selectedIds.includes(item.id);
                  return (
                    <tr
                      key={item.id}
                      className={checked ? "bg-[#007AFF]/6" : "transition hover:bg-white/55"}
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelection(item.id)}
                        />
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-[#007AFF]">
                        {item.kodeWp}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#1C1C1E]">
                          {item.namaPerusahaan}
                        </div>
                        {item.isArchived && (
                          <span className="text-[11px] font-semibold text-[#b56700]">
                            Status Arsip (hanya ikut jika dipilih sengaja)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 tabular-nums">{item.score.c1 ?? "—"}</td>
                      <td className="px-4 py-3 tabular-nums">{item.score.c2 ?? "—"}</td>
                      <td className="px-4 py-3 tabular-nums">{item.score.c3 ?? "—"}</td>
                      <td className="px-4 py-3 tabular-nums">{item.score.c4 ?? "—"}</td>
                      <td className="px-4 py-3 tabular-nums">{item.score.c5 ?? "—"}</td>
                      <td className="px-4 py-3">
                        {item.completeness.isComplete ? (
                          <span className="rounded-full bg-[#34C759]/15 px-2.5 py-0.5 text-xs font-semibold text-[#1f8a3c]">
                            Siap Dinilai
                          </span>
                        ) : (
                          <span className="rounded-full bg-[#FF9500]/15 px-2.5 py-0.5 text-xs font-semibold text-[#b56700]">
                            Belum Lengkap ({item.completeness.missingFields.join(", ")})
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-900/10 bg-white/40 px-6 py-4">
          <div className="text-xs text-[#636366]">
            Sistem memvalidasi kelengkapan data, bobot = 1,00, dan kondisi pembagian nol sebelum menghitung.
          </div>
          <button
            type="button"
            disabled={computing || selectedIds.length === 0}
            onClick={handleRunPreview}
            className="ios-btn-primary px-5 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
          >
            {computing ? "Menghitung SAW..." : "3. Validasi & Hitung SAW"}
          </button>
        </div>
      </section>

      {/* Error / Masalah Validasi */}
      {error && (
        <section
          role="alert"
          className="rounded-3xl border border-red-200/80 bg-red-50/90 p-6 text-red-900 shadow-sm"
        >
          <h3 className="text-base font-bold">
            Perhitungan SAW Dihentikan — Masalah Validasi Data
          </h3>
          <p className="mt-1 text-sm">{error}</p>
          {issues.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-xs">
              {issues.map((issue, idx) => (
                <li key={`${issue.kodeWp ?? "global"}-${idx}`}>{issue.message}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Hasil Matriks & Simpan Snapshot */}
      {preview && (
        <div className="space-y-6">
          {/* Matriks Keputusan Awal */}
          <section className="ios-glass overflow-hidden rounded-3xl">
            <div className="border-b border-slate-900/10 px-6 py-4">
              <h3 className="text-base font-bold text-[#1C1C1E]">
                Matriks Keputusan Awal (X)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="ios-table-head">
                    <th className="px-4 py-2.5">Alternatif</th>
                    <th className="px-4 py-2.5">Perusahaan</th>
                    <th className="px-4 py-2.5">C1 (Cost)</th>
                    <th className="px-4 py-2.5">C2 (Cost)</th>
                    <th className="px-4 py-2.5">C3 (Benefit)</th>
                    <th className="px-4 py-2.5">C4 (Benefit)</th>
                    <th className="px-4 py-2.5">C5 (Benefit)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/10">
                  {preview.decisionMatrix.map((row) => (
                    <tr key={row.taxpayerId} className="transition hover:bg-white/55">
                      <td className="px-4 py-2.5 font-mono font-bold text-[#007AFF]">
                        {row.kodeWp}
                      </td>
                      <td className="px-4 py-2.5 font-medium">{row.namaPerusahaan}</td>
                      <td className="px-4 py-2.5 tabular-nums">{row.raw.C1}</td>
                      <td className="px-4 py-2.5 tabular-nums">{row.raw.C2}</td>
                      <td className="px-4 py-2.5 tabular-nums">{row.raw.C3}</td>
                      <td className="px-4 py-2.5 tabular-nums">{row.raw.C4}</td>
                      <td className="px-4 py-2.5 tabular-nums">{row.raw.C5}</td>
                    </tr>
                  ))}
                  <tr className="bg-white/55 font-mono text-xs font-semibold text-[#3C3C43]">
                    <td colSpan={2} className="px-4 py-2.5">
                      Nilai Ekstremum Acuan Normalisasi
                    </td>
                    <td className="px-4 py-2.5">
                      min = {preview.extremums.C1.extremumValue}
                    </td>
                    <td className="px-4 py-2.5">
                      min = {preview.extremums.C2.extremumValue}
                    </td>
                    <td className="px-4 py-2.5">
                      max = {preview.extremums.C3.extremumValue}
                    </td>
                    <td className="px-4 py-2.5">
                      max = {preview.extremums.C4.extremumValue}
                    </td>
                    <td className="px-4 py-2.5">
                      max = {preview.extremums.C5.extremumValue}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Matriks Normalisasi */}
          <section className="ios-glass overflow-hidden rounded-3xl">
            <div className="border-b border-slate-900/10 px-6 py-4">
              <h3 className="text-base font-bold text-[#1C1C1E]">
                Matriks Normalisasi (R)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="ios-table-head">
                    <th className="px-4 py-2.5">Alternatif</th>
                    <th className="px-4 py-2.5">Perusahaan</th>
                    <th className="px-4 py-2.5">r₁ (w={preview.weightVersion.items.C1.weight.toFixed(2)})</th>
                    <th className="px-4 py-2.5">r₂ (w={preview.weightVersion.items.C2.weight.toFixed(2)})</th>
                    <th className="px-4 py-2.5">r₃ (w={preview.weightVersion.items.C3.weight.toFixed(2)})</th>
                    <th className="px-4 py-2.5">r₄ (w={preview.weightVersion.items.C4.weight.toFixed(2)})</th>
                    <th className="px-4 py-2.5">r₅ (w={preview.weightVersion.items.C5.weight.toFixed(2)})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/10">
                  {preview.decisionMatrix.map((row) => (
                    <tr key={row.taxpayerId} className="transition hover:bg-white/55">
                      <td className="px-4 py-2.5 font-mono font-bold text-[#007AFF]">
                        {row.kodeWp}
                      </td>
                      <td className="px-4 py-2.5 font-medium">{row.namaPerusahaan}</td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">
                        {row.normalized.C1.toFixed(6)}
                      </td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">
                        {row.normalized.C2.toFixed(6)}
                      </td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">
                        {row.normalized.C3.toFixed(6)}
                      </td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">
                        {row.normalized.C4.toFixed(6)}
                      </td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">
                        {row.normalized.C5.toFixed(6)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Peringkat & Nilai Preferensi */}
          <section className="ios-glass-strong overflow-hidden rounded-3xl">
            <div className="flex flex-col justify-between gap-2 border-b border-slate-900/10 px-6 py-4 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-base font-bold text-[#1C1C1E]">
                  Nilai Preferensi (Vᵢ) & Peringkat Rekomendasi SAW
                </h3>
                <p className="text-xs text-[#636366]">
                  Urutan peringkat dari nilai preferensi tertinggi ke terendah (pembulatan 6 desimal hanya pada tampilan).
                </p>
              </div>
              {preview.hasTies && (
                <span className="rounded-full bg-[#FF9500]/15 px-3 py-1 text-xs font-semibold text-[#b56700]">
                  Terdapat Nilai Seri (Tie)
                </span>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="ios-table-head text-xs uppercase tracking-wider">
                    <th className="px-4 py-3">Peringkat</th>
                    <th className="px-4 py-3">Alternatif</th>
                    <th className="px-4 py-3">Perusahaan</th>
                    <th className="px-4 py-3">Nilai Preferensi (Vᵢ)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/10">
                  {preview.rankedResults.map((row) => (
                    <tr key={row.taxpayerId} className="transition hover:bg-white/55">
                      <td className="px-4 py-3 font-bold tabular-nums text-[#1C1C1E]">
                        #{row.rank}
                        {row.isTied && (
                          <span className="ml-2 rounded-full bg-[#FF9500]/15 px-2 py-0.5 text-[10px] font-semibold text-[#b56700]">
                            Seri
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-[#007AFF]">
                        {row.kodeWp}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#1C1C1E]">
                        {row.namaPerusahaan}
                      </td>
                      <td className="px-4 py-3 font-mono text-sm font-bold tabular-nums text-[#007AFF]">
                        {row.preferenceValue.toFixed(6)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border-t border-slate-900/10 bg-white/45 p-6">
              {savedRun ? (
                <div className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-300/80 bg-emerald-50/90 px-4 py-3 text-sm text-emerald-900 sm:flex-row sm:items-center">
                  <div>
                    Snapshot proses penilaian <strong>{savedRun.runCode}</strong> berhasil disimpan secara permanen.
                  </div>
                  <Link
                    href={`/hasil-rekomendasi?runId=${savedRun.id}`}
                    className="ios-btn-primary inline-flex shrink-0 px-4 py-2 text-xs font-semibold"
                  >
                    Buka Hasil Rekomendasi →
                  </Link>
                </div>
              ) : (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div className="flex-1">
                    <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
                      Catatan Proses Penilaian (Opsional)
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="mis. Pengujian dataset ilustratif atau evaluasi awal 2025"
                      className="ios-input w-full px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveSnapshot}
                    className="ios-btn-primary px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
                  >
                    {saving
                      ? "Menyimpan Snapshot..."
                      : "4. Simpan Proses Penilaian (Snapshot)"}
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
