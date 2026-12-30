"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { OFFICIAL_CRITERIA_META, type CriterionCode } from "@/lib/criteria-meta";
import type { SawRunSnapshotDetail, SawSnapshotItem } from "@/lib/saw-snapshot";

interface RunSelectorOption {
  id: number;
  runCode: string;
  periodYear: number;
  createdAt: string;
}

interface RecommendationViewerProps {
  run: SawRunSnapshotDetail | null;
  availableRuns: RunSelectorOption[];
  canReview: boolean;
  followUpStatuses: string[];
  isHistoricalView?: boolean;
}

const STATUS_BADGES: Record<string, string> = {
  belum_direview: "bg-slate-900/10 text-[#3C3C43]",
  dalam_penelaahan: "bg-[#FF9500]/15 text-[#b56700]",
  direkomendasikan_pemeriksaan: "bg-[#34C759]/15 text-[#1f8a3c]",
  ditunda_observasi: "bg-[#007AFF]/12 text-[#007AFF]",
  selesai_ditindaklanjuti: "bg-[#007AFF] text-white",
};

const STATUS_LABELS: Record<string, string> = {
  belum_direview: "Belum Direview",
  dalam_penelaahan: "Dalam Penelaahan",
  direkomendasikan_pemeriksaan: "Direkomendasikan Pemeriksaan",
  ditunda_observasi: "Ditunda / Observasi Lanjutan",
  selesai_ditindaklanjuti: "Selesai Ditindaklanjuti",
};

export default function RecommendationViewer({
  run,
  availableRuns,
  canReview,
  followUpStatuses,
  isHistoricalView = false,
}: RecommendationViewerProps) {
  const router = useRouter();
  const [selectedItem, setSelectedItem] = useState<SawSnapshotItem | null>(
    run?.items[0] ?? null,
  );
  const [followUpStatus, setFollowUpStatus] = useState(
    run?.reviewStatus && run.reviewStatus !== "belum_direview"
      ? run.reviewStatus
      : followUpStatuses[0] ?? "direkomendasikan_pemeriksaan",
  );
  const [evaluationNote, setEvaluationNote] = useState("");
  const [reviewScopeItemId, setReviewScopeItemId] = useState<string>("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccess, setReviewSuccess] = useState<string | null>(null);

  if (!run) {
    return (
      <div className="rounded-xl border border-[#DCE3EA] bg-white p-8 text-center shadow-sm">
        <h3 className="text-lg font-bold text-[#0F2942]">
          Belum Ada Hasil Perhitungan SAW Tersimpan
        </h3>
        <p className="mt-2 text-sm text-slate-600">
          Jalankan proses perhitungan pada menu <strong>Proses Perhitungan SAW</strong> dan simpan snapshot terlebih dahulu.
        </p>
        <div className="mt-4">
          <Link
            href="/saw"
            className="inline-flex rounded-lg bg-[#0F2942] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163A5C]"
          >
            Buka Proses Perhitungan SAW
          </Link>
        </div>
      </div>
    );
  }

  async function handleSubmitReview(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!run) return;
    setReviewError(null);
    setReviewSuccess(null);
    setSubmittingReview(true);

    try {
      const res = await fetch(`/api/saw/runs/${run.id}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          followUpStatus,
          evaluationNote,
          sawRunItemId: reviewScopeItemId ? Number(reviewScopeItemId) : null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setReviewError(data.error ?? "Gagal menyimpan catatan review.");
        return;
      }

      setEvaluationNote("");
      setReviewSuccess("Catatan evaluasi dan status tindak lanjut berhasil dicatat.");
      router.refresh();
    } catch {
      setReviewError("Terjadi gangguan jaringan saat menyimpan review.");
    } finally {
      setSubmittingReview(false);
    }
  }

  const criteriaOrder: CriterionCode[] = ["C1", "C2", "C3", "C4", "C5"];

  return (
    <div className="space-y-6">
      {/* Banner Penegasan Prinsip Utama */}
      <div className="ios-glass rounded-3xl border border-[#007AFF]/25 bg-[#007AFF]/8 px-5 py-4 text-sm text-[#1C1C1E]">
        <strong>Catatan Interpretasi:</strong> Peringkat di bawah ini merupakan{" "}
        <strong>rekomendasi model SAW berbasis data</strong> dan{" "}
        <strong>bukan keputusan final pemeriksaan atau bukti pelanggaran pajak</strong>. Tindak lanjut tetap memerlukan pertimbangan petugas dan reviewer yang berwenang.
      </div>

      {/* Header Metadata & Pemilih Snapshot */}
      <section className="ios-glass-strong rounded-3xl p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#007AFF] px-3 py-0.5 font-mono text-xs font-bold text-white shadow-xs">
                {run.runCode}
              </span>
              {isHistoricalView && (
                <span className="rounded-full bg-slate-900/10 px-2.5 py-0.5 text-xs font-semibold text-[#3C3C43]">
                  Snapshot Historis (Tidak Dihitung Ulang)
                </span>
              )}
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  STATUS_BADGES[run.reviewStatus] ?? "bg-slate-100 text-slate-700"
                }`}
              >
                {STATUS_LABELS[run.reviewStatus] ?? run.reviewStatus}
              </span>
            </div>
            <h3 className="text-lg font-bold text-[#1C1C1E]">
              {run.periodLabel} • {run.weightVersionLabel}
            </h3>
            <p className="text-xs text-[#636366]">
              Diproses pada {new Date(run.createdAt).toLocaleString("id-ID")} oleh{" "}
              <span className="font-semibold text-[#1C1C1E]">
                {run.executedByName} (@{run.executedByUsername})
              </span>
              {run.notes ? ` • Catatan: ${run.notes}` : ""}
            </p>
          </div>

          {availableRuns.length > 1 && !isHistoricalView && (
            <div className="min-w-[240px]">
              <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
                Pilih Snapshot Penilaian
              </label>
              <select
                value={run.id}
                onChange={(e) => {
                  router.push(`/hasil-rekomendasi?runId=${e.target.value}`);
                }}
                className="ios-input w-full px-3 py-2 text-xs font-medium"
              >
                {availableRuns.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.runCode} — Tahun {r.periodYear} (
                    {new Date(r.createdAt).toLocaleDateString("id-ID")})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </section>

      {/* Tabel Ranking Hasil Rekomendasi */}
      <section className="ios-glass overflow-hidden rounded-3xl">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-900/10 px-6 py-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-bold text-[#1C1C1E]">
              Peringkat Prioritas Rekomendasi ({run.items.length} Wajib Pajak)
            </h3>
            <p className="text-xs text-[#636366]">
              Klik baris atau tombol &quot;Rincian&quot; untuk memeriksa asal perhitungan per kriteria.
            </p>
          </div>
          <Link
            href={`/laporan?runId=${run.id}`}
            className="ios-btn-secondary inline-flex px-3.5 py-1.5 text-xs font-semibold"
          >
            Buka di Halaman Laporan →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="ios-table-head text-xs uppercase tracking-wider">
                <th className="px-4 py-3">Peringkat</th>
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Nama Perusahaan</th>
                <th className="px-4 py-3">Nilai Preferensi (Vᵢ)</th>
                <th className="px-4 py-3 text-right">Transparansi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/10">
              {run.items.map((item) => {
                const isSelected = selectedItem?.id === item.id;
                return (
                  <tr
                    key={item.id}
                    className={
                      isSelected ? "bg-[#007AFF]/8" : "transition hover:bg-white/55"
                    }
                  >
                    <td className="px-4 py-3 font-bold tabular-nums text-[#1C1C1E]">
                      #{item.rank}
                      {item.isTied && (
                        <span className="ml-2 rounded-full bg-[#FF9500]/15 px-2 py-0.5 text-[10px] font-semibold text-[#b56700]">
                          Seri
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-[#007AFF]">
                      {item.kodeWp}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#1C1C1E]">
                        {item.namaPerusahaan}
                      </div>
                      <div className="text-xs text-[#636366]">
                        {item.jenisUsaha}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-sm font-bold tabular-nums text-[#007AFF]">
                      {item.preferenceValue.toFixed(6)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedItem(item)}
                        className={`px-3 py-1.5 text-xs font-semibold transition ${
                          isSelected
                            ? "ios-btn-primary"
                            : "ios-btn-secondary"
                        }`}
                      >
                        {isSelected ? "Sedang Ditampilkan" : "Lihat Rincian"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Detail Transparansi Perhitungan Per Perusahaan */}
      {selectedItem && (
        <section className="ios-glass-strong overflow-hidden rounded-3xl">
          <div className="border-b border-slate-900/10 bg-white/45 px-6 py-4">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <span className="font-mono text-xs font-bold text-[#007AFF]">
                  {selectedItem.kodeWp} • Peringkat #{selectedItem.rank}
                </span>
                <h3 className="text-lg font-bold text-[#1C1C1E]">
                  Rincian Transparansi Perhitungan: {selectedItem.namaPerusahaan}
                </h3>
              </div>
              <div className="text-right">
                <div className="text-xs text-[#636366]">Total Nilai Preferensi (Vᵢ)</div>
                <div className="font-mono text-xl font-bold tabular-nums text-[#007AFF]">
                  {selectedItem.preferenceValue.toFixed(6)}
                </div>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="ios-table-head">
                  <th className="px-4 py-2.5">Kriteria</th>
                  <th className="px-4 py-2.5">Jenis</th>
                  <th className="px-4 py-2.5">Nilai Awal (xᵢⱼ)</th>
                  <th className="px-4 py-2.5">Acuan (min/max)</th>
                  <th className="px-4 py-2.5">Normalisasi (rᵢⱼ)</th>
                  <th className="px-4 py-2.5">Bobot (wⱼ)</th>
                  <th className="px-4 py-2.5">Kontribusi (wⱼ × rᵢⱼ)</th>
                  <th className="px-4 py-2.5">Porsi (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/10">
                {criteriaOrder.map((code) => {
                  const meta = OFFICIAL_CRITERIA_META.find((m) => m.code === code)!;
                  const ext = run.extremums[code];
                  const raw = selectedItem.raw[code];
                  const norm = selectedItem.normalized[code];
                  const contrib = selectedItem.contributions[code];
                  const sharePct =
                    selectedItem.preferenceValue > 0
                      ? (contrib / selectedItem.preferenceValue) * 100
                      : 0;

                  return (
                    <tr key={code} className="transition hover:bg-white/55">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#1C1C1E]">
                          {code} — {meta.name}
                        </div>
                        <div className="text-[11px] text-[#636366]">
                          Satuan: {meta.unit}
                        </div>
                      </td>
                      <td className="px-4 py-3 uppercase text-xs font-semibold">
                        {ext.type}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">{raw}</td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#636366]">
                        {ext.extremumLabel} = {ext.extremumValue}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        {norm.toFixed(6)}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        {ext.weight.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold tabular-nums text-[#007AFF]">
                        {contrib.toFixed(6)}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-[#636366]">
                        {sharePct.toFixed(2)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-900/10 bg-white/45 px-6 py-4 text-xs text-[#3C3C43]">
            <strong>Penjelasan Numerik Terlacak:</strong> Nilai preferensi{" "}
            <span className="font-mono font-bold text-[#007AFF]">
              {selectedItem.preferenceValue.toFixed(6)}
            </span>{" "}
            diperoleh dari penjumlahan lima kontribusi kriteria di atas (
            {criteriaOrder
              .map((c) => `${c}: ${selectedItem.contributions[c].toFixed(6)}`)
              .join(" + ")}
            ) menggunakan bobot{" "}
            <span className="font-semibold">{run.weightVersionLabel}</span> pada{" "}
            <span className="font-semibold">{run.periodLabel}</span>.
          </div>
        </section>
      )}

      {/* Bagian Review & Catatan Evaluasi */}
      <section className="ios-glass rounded-3xl p-6">
        <h3 className="text-base font-bold text-[#1C1C1E]">
          Review & Status Tindak Lanjut ({run.reviews.length} Catatan)
        </h3>
        <p className="mt-1 text-xs text-[#636366]">
          Reviewer dapat mencatat evaluasi dan status tindak lanjut tanpa mengubah nilai perhitungan SAW yang telah tersimpan.
        </p>

        {canReview && (
          <form
            onSubmit={handleSubmitReview}
            className="ios-glass-subtle mt-4 space-y-4 rounded-2xl p-4"
          >
            {reviewError && (
              <div className="rounded-xl border border-red-200/80 bg-red-50/90 px-3 py-2 text-xs text-red-700">
                {reviewError}
              </div>
            )}
            {reviewSuccess && (
              <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/90 px-3 py-2 text-xs text-emerald-700">
                {reviewSuccess}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
                  Status Tindak Lanjut Rekomendasi
                </label>
                <select
                  value={followUpStatus}
                  onChange={(e) => setFollowUpStatus(e.target.value)}
                  className="ios-input w-full px-3 py-2 text-sm"
                >
                  {followUpStatuses.map((st) => (
                    <option key={st} value={st}>
                      {STATUS_LABELS[st] ?? st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
                  Cakupan Wajib Pajak (Opsional)
                </label>
                <select
                  value={reviewScopeItemId}
                  onChange={(e) => setReviewScopeItemId(e.target.value)}
                  className="ios-input w-full px-3 py-2 text-sm"
                >
                  <option value="">Seluruh Proses ({run.runCode})</option>
                  {run.items.map((it) => (
                    <option key={it.id} value={it.id}>
                      #{it.rank} {it.kodeWp} — {it.namaPerusahaan}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
                Catatan Evaluasi Reviewer
              </label>
              <textarea
                required
                minLength={5}
                rows={3}
                value={evaluationNote}
                onChange={(e) => setEvaluationNote(e.target.value)}
                placeholder="Tuliskan catatan penelaahan dan dasar pertimbangan tindak lanjut..."
                className="ios-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submittingReview}
                className="ios-btn-primary px-4 py-2 text-xs font-semibold disabled:opacity-60"
              >
                {submittingReview ? "Menyimpan Review..." : "Simpan Catatan Review"}
              </button>
            </div>
          </form>
        )}

        {run.reviews.length === 0 ? (
          <p className="mt-4 text-sm text-[#636366]">
            Belum ada catatan evaluasi dari Kepala / Reviewer untuk proses penilaian ini.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {run.reviews.map((rv) => {
              const scopedItem = rv.sawRunItemId
                ? run.items.find((i) => i.id === rv.sawRunItemId)
                : null;
              return (
                <li
                  key={rv.id}
                  className="ios-glass-subtle rounded-2xl p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-[#1C1C1E]">
                      {rv.reviewerName} (@{rv.reviewerUsername})
                      {scopedItem && (
                        <span className="ml-2 font-mono text-[#007AFF]">
                          • Khusus {scopedItem.kodeWp} ({scopedItem.namaPerusahaan})
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-semibold ${
                          STATUS_BADGES[rv.followUpStatus] ?? "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {STATUS_LABELS[rv.followUpStatus] ?? rv.followUpStatus}
                      </span>
                      <span className="font-mono text-slate-400">
                        {new Date(rv.createdAt).toLocaleString("id-ID")}
                      </span>
                    </div>
                  </div>
                  <p className="mt-2 text-sm text-slate-700">{rv.evaluationNote}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
