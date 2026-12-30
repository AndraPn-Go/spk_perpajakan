"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export interface PeriodOption {
  id: number;
  year: number;
  label: string;
}

export interface TaxpayerItem {
  id: number;
  kodeWp: string;
  namaPerusahaan: string;
  jenisUsaha: string;
  isArchived: boolean;
  periodId: number;
  score: {
    c1: number | null;
    c2: number | null;
    c3: number | null;
    c4: number | null;
    c5: number | null;
  };
  completeness: {
    isComplete: boolean;
    missingFields: string[];
  };
}

interface TaxpayerDetailResponse {
  taxpayer: {
    id: number;
    kodeWp: string;
    namaPerusahaan: string;
    jenisUsaha: string;
    isArchived: boolean;
  };
  periodScores: Array<{
    periodId: number;
    periodYear: number;
    periodLabel: string;
    score: TaxpayerItem["score"];
    completeness: TaxpayerItem["completeness"];
  }>;
}

interface TaxpayersManagerProps {
  initialPeriods: PeriodOption[];
  initialPeriodId: number;
  initialTaxpayers: TaxpayerItem[];
  canWrite: boolean;
  canArchive: boolean;
  canManagePeriods: boolean;
}

export default function TaxpayersManager({
  initialPeriods,
  initialPeriodId,
  initialTaxpayers,
  canWrite,
  canArchive,
  canManagePeriods,
}: TaxpayersManagerProps) {
  const router = useRouter();
  const [periods, setPeriods] = useState<PeriodOption[]>(initialPeriods);
  const [selectedPeriodId, setSelectedPeriodId] = useState<number>(initialPeriodId);
  const [taxpayers, setTaxpayers] = useState<TaxpayerItem[]>(initialTaxpayers);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"active" | "archived" | "all">("active");
  const [loading, setLoading] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Add/Edit form modal state
  const [formMode, setFormMode] = useState<"create" | "edit" | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [kodeWp, setKodeWp] = useState("");
  const [namaPerusahaan, setNamaPerusahaan] = useState("");
  const [jenisUsaha, setJenisUsaha] = useState("");
  const [c1, setC1] = useState("");
  const [c2, setC2] = useState("");
  const [c3, setC3] = useState("");
  const [c4, setC4] = useState("");
  const [c5, setC5] = useState("");
  const [saving, setSaving] = useState(false);

  // Detail modal state
  const [detailData, setDetailData] = useState<TaxpayerDetailResponse | null>(null);

  // Import state
  const [showImport, setShowImport] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importErrors, setImportErrors] = useState<string[]>([]);

  // New period state (Admin)
  const [newYear, setNewYear] = useState("");
  const [addingPeriod, setAddingPeriod] = useState(false);

  async function fetchTaxpayers(
    nextPeriodId = selectedPeriodId,
    nextSearch = search,
    nextStatus = statusFilter,
  ) {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        periodId: String(nextPeriodId),
        search: nextSearch,
        status: nextStatus,
      });
      const res = await fetch(`/api/taxpayers?${qs.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as { taxpayers: TaxpayerItem[] };
        setTaxpayers(data.taxpayers);
      }
    } finally {
      setLoading(false);
    }
  }

  function openCreateForm() {
    setFormMode("create");
    setEditingId(null);
    setKodeWp("");
    setNamaPerusahaan("");
    setJenisUsaha("");
    setC1("");
    setC2("");
    setC3("");
    setC4("");
    setC5("");
    setError(null);
  }

  function openEditForm(item: TaxpayerItem) {
    setFormMode("edit");
    setEditingId(item.id);
    setKodeWp(item.kodeWp);
    setNamaPerusahaan(item.namaPerusahaan);
    setJenisUsaha(item.jenisUsaha);
    setC1(item.score.c1 !== null ? String(item.score.c1) : "");
    setC2(item.score.c2 !== null ? String(item.score.c2) : "");
    setC3(item.score.c3 !== null ? String(item.score.c3) : "");
    setC4(item.score.c4 !== null ? String(item.score.c4) : "");
    setC5(item.score.c5 !== null ? String(item.score.c5) : "");
    setError(null);
  }

  async function handleSaveForm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);

    try {
      const payload = {
        kodeWp,
        namaPerusahaan,
        jenisUsaha,
        periodId: selectedPeriodId,
        c1: c1.trim() === "" ? null : c1.trim(),
        c2: c2.trim() === "" ? null : c2.trim(),
        c3: c3.trim() === "" ? null : c3.trim(),
        c4: c4.trim() === "" ? null : c4.trim(),
        c5: c5.trim() === "" ? null : c5.trim(),
      };

      const url =
        formMode === "create" ? "/api/taxpayers" : `/api/taxpayers/${editingId}`;
      const method = formMode === "create" ? "POST" : "PATCH";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Gagal menyimpan data wajib pajak.");
        return;
      }

      setFormMode(null);
      setSuccess(
        formMode === "create"
          ? `Data wajib pajak "${kodeWp.toUpperCase()}" berhasil ditambahkan.`
          : `Data wajib pajak "${kodeWp}" berhasil diperbarui.`,
      );
      await fetchTaxpayers();
      router.refresh();
    } catch {
      setError("Terjadi gangguan jaringan saat menyimpan data.");
    } finally {
      setSaving(false);
    }
  }

  async function handleArchiveToggle(item: TaxpayerItem) {
    setError(null);
    setSuccess(null);
    const res = await fetch(`/api/taxpayers/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isArchived: !item.isArchived }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "Gagal mengubah status arsip.");
      return;
    }
    setSuccess(
      `Wajib pajak "${item.kodeWp}" ${
        !item.isArchived ? "diarsipkan" : "dipulihkan ke status aktif"
      }.`,
    );
    await fetchTaxpayers();
    router.refresh();
  }

  async function handleOpenDetail(id: number) {
    setError(null);
    const res = await fetch(`/api/taxpayers/${id}`);
    if (res.ok) {
      const data = (await res.json()) as TaxpayerDetailResponse;
      setDetailData(data);
    }
  }

  async function handleImportSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!importFile) {
      setError("Pilih berkas .csv atau .xlsx terlebih dahulu.");
      return;
    }

    setError(null);
    setSuccess(null);
    setImportErrors([]);
    setImporting(true);

    try {
      const fd = new FormData();
      fd.append("file", importFile);
      fd.append("periodId", String(selectedPeriodId));

      const res = await fetch("/api/taxpayers/import", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as {
        error?: string;
        details?: string[];
        totalRows?: number;
        createdCount?: number;
        updatedCount?: number;
      };
      if (!res.ok) {
        setError(data.error ?? "Impor gagal.");
        setImportErrors(data.details ?? []);
        return;
      }

      setShowImport(false);
      setImportFile(null);
      setSuccess(
        `Impor berhasil (${data.totalRows} baris: ${data.createdCount} baru, ${data.updatedCount} diperbarui).`,
      );
      await fetchTaxpayers();
      router.refresh();
    } catch {
      setError("Gagal mengunggah berkas impor.");
    } finally {
      setImporting(false);
    }
  }

  async function handleAddPeriod(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setAddingPeriod(true);
    try {
      const res = await fetch("/api/periods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ year: Number(newYear) }),
      });
      const data = (await res.json()) as { error?: string; period?: PeriodOption };
      if (!res.ok) {
        setError(data.error ?? "Gagal menambah periode.");
        return;
      }
      if (data.period) {
        const nextPeriods = [data.period, ...periods].sort((a, b) => b.year - a.year);
        setPeriods(nextPeriods);
        setSelectedPeriodId(data.period.id);
        setNewYear("");
        setSuccess(`Periode ${data.period.label} berhasil ditambahkan.`);
        await fetchTaxpayers(data.period.id, search, statusFilter);
        router.refresh();
      }
    } finally {
      setAddingPeriod(false);
    }
  }

  const selectedPeriod = periods.find((p) => p.id === selectedPeriodId);

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200/80 bg-red-50/90 px-4 py-3 text-sm text-red-700"
        >
          <div className="font-semibold">{error}</div>
          {importErrors.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
              {importErrors.map((msg) => (
                <li key={msg}>{msg}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {success && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-200/80 bg-emerald-50/90 px-4 py-3 text-sm text-emerald-700"
        >
          {success}
        </div>
      )}

      {/* Bar Filter & Aksi */}
      <section className="ios-glass rounded-3xl p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
                Periode Penilaian
              </label>
              <select
                value={selectedPeriodId}
                onChange={(e) => {
                  const pid = Number(e.target.value);
                  setSelectedPeriodId(pid);
                  void fetchTaxpayers(pid, search, statusFilter);
                }}
                className="ios-input w-full px-3 py-2 text-sm font-medium text-[#1C1C1E]"
              >
                {periods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
                Pencarian
              </label>
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearch(val);
                  void fetchTaxpayers(selectedPeriodId, val, statusFilter);
                }}
                placeholder="Cari kode, nama, atau usaha..."
                className="ios-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
                Status Arsip
              </label>
              <select
                value={statusFilter}
                onChange={(e) => {
                  const st = e.target.value as "active" | "archived" | "all";
                  setStatusFilter(st);
                  void fetchTaxpayers(selectedPeriodId, search, st);
                }}
                className="ios-input w-full px-3 py-2 text-sm"
              >
                <option value="active">Aktif</option>
                <option value="archived">Diarsipkan</option>
                <option value="all">Semua</option>
              </select>
            </div>
          </div>

          {canWrite && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={openCreateForm}
                className="ios-btn-primary px-4 py-2 text-sm font-semibold"
              >
                + Tambah Wajib Pajak
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowImport((v) => !v);
                  setImportErrors([]);
                }}
                className="ios-btn-secondary px-4 py-2 text-sm font-semibold"
              >
                Impor CSV / Excel
              </button>
            </div>
          )}
        </div>

        {canManagePeriods && (
          <form
            onSubmit={handleAddPeriod}
            className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-900/10 pt-3"
          >
            <span className="text-xs font-medium text-[#636366]">
              Tambah Tahun Pajak Baru:
            </span>
            <input
              type="number"
              min={2000}
              max={2100}
              required
              value={newYear}
              onChange={(e) => setNewYear(e.target.value)}
              placeholder="mis. 2027"
              className="ios-input w-28 px-2.5 py-1 text-xs"
            />
            <button
              type="submit"
              disabled={addingPeriod}
              className="ios-btn-secondary px-3 py-1.5 text-xs font-semibold"
            >
              {addingPeriod ? "Menambah..." : "Buat Periode"}
            </button>
          </form>
        )}
      </section>

      {/* Panel Impor Massal */}
      {showImport && canWrite && (
        <section className="ios-glass rounded-3xl border border-[#007AFF]/25 bg-[#007AFF]/5 p-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-base font-bold text-[#1C1C1E]">
                Impor Massal Wajib Pajak — {selectedPeriod?.label}
              </h3>
              <p className="mt-0.5 text-xs text-[#636366]">
                Mendukung berkas <code>.csv</code> dan <code>.xlsx</code>. Sel yang dibiarkan kosong akan dicatat sebagai belum lengkap (tidak otomatis diubah menjadi nol).
              </p>
            </div>
            <div className="flex gap-2">
              <a
                href="/api/taxpayers/import-template?format=csv"
                download="template_wajib_pajak.csv"
                className="ios-btn-secondary px-3 py-1.5 text-xs font-semibold"
              >
                Unduh Template CSV
              </a>
              <a
                href="/api/taxpayers/import-template?format=xlsx"
                download="template_wajib_pajak.xlsx"
                className="ios-btn-secondary px-3 py-1.5 text-xs font-semibold"
              >
                Unduh Template Excel
              </a>
            </div>
          </div>

          <form onSubmit={handleImportSubmit} className="mt-4 flex flex-wrap items-center gap-3">
            <input
              type="file"
              accept=".csv,.xlsx"
              onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
              className="text-xs text-[#3C3C43] file:mr-3 file:rounded-xl file:border-0 file:bg-[#007AFF] file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-white"
            />
            <button
              type="submit"
              disabled={importing}
              className="ios-btn-primary px-4 py-2 text-xs font-semibold disabled:opacity-60"
            >
              {importing ? "Memvalidasi & Mengimpor..." : "Proses Impor"}
            </button>
          </form>
        </section>
      )}

      {/* Modal Tambah / Edit */}
      {formMode && canWrite && (
        <section className="ios-glass-strong rounded-3xl p-6">
          <div className="mb-4 flex items-center justify-between border-b border-slate-900/10 pb-3">
            <h3 className="text-base font-bold text-[#1C1C1E]">
              {formMode === "create"
                ? `Tambah Wajib Pajak (${selectedPeriod?.label})`
                : `Ubah Data Wajib Pajak ${kodeWp} (${selectedPeriod?.label})`}
            </h3>
            <button
              type="button"
              onClick={() => setFormMode(null)}
              className="text-xs font-semibold text-[#636366] hover:text-[#1C1C1E]"
            >
              Tutup ✕
            </button>
          </div>

          <form onSubmit={handleSaveForm} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
                  Kode Wajib Pajak Internal
                </label>
                <input
                  type="text"
                  required
                  disabled={formMode === "edit"}
                  value={kodeWp}
                  onChange={(e) => setKodeWp(e.target.value)}
                  placeholder="mis. WP-006"
                  className="ios-input w-full px-3 py-2 text-sm uppercase disabled:opacity-60"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
                  Nama Perusahaan
                </label>
                <input
                  type="text"
                  required
                  value={namaPerusahaan}
                  onChange={(e) => setNamaPerusahaan(e.target.value)}
                  placeholder="Nama wajib pajak badan"
                  className="ios-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
                  Jenis Usaha
                </label>
                <input
                  type="text"
                  required
                  value={jenisUsaha}
                  onChange={(e) => setJenisUsaha(e.target.value)}
                  placeholder="mis. Manufaktur / Perdagangan"
                  className="ios-input w-full px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="ios-glass-subtle rounded-2xl p-4">
              <p className="text-xs font-semibold text-[#1C1C1E]">
                Nilai Kriteria Periode {selectedPeriod?.year} (Kosongkan jika data belum tersedia — tidak otomatis menjadi nol)
              </p>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#3C3C43]">
                    C1 Kepatuhan SPT (%)
                  </label>
                  <input
                    type="number"
                    step="any"
                    min={0}
                    max={100}
                    value={c1}
                    onChange={(e) => setC1(e.target.value)}
                    placeholder="0–100"
                    className="ios-input w-full px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#3C3C43]">
                    C2 Tax Ratio (%)
                  </label>
                  <input
                    type="number"
                    step="any"
                    min={0}
                    max={100}
                    value={c2}
                    onChange={(e) => setC2(e.target.value)}
                    placeholder="0–100"
                    className="ios-input w-full px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#3C3C43]">
                    C3 Riwayat Periksa (Temuan)
                  </label>
                  <input
                    type="number"
                    step={1}
                    min={0}
                    value={c3}
                    onChange={(e) => setC3(e.target.value)}
                    placeholder="Bilangan bulat ≥ 0"
                    className="ios-input w-full px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#3C3C43]">
                    C4 Omzet (Rp Miliar)
                  </label>
                  <input
                    type="number"
                    step="any"
                    min={0}
                    value={c4}
                    onChange={(e) => setC4(e.target.value)}
                    placeholder="dalam Rp Miliar"
                    className="ios-input w-full px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#3C3C43]">
                    C5 Keterlambatan (Kali)
                  </label>
                  <input
                    type="number"
                    step={1}
                    min={0}
                    value={c5}
                    onChange={(e) => setC5(e.target.value)}
                    placeholder="Bilangan bulat ≥ 0"
                    className="ios-input w-full px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFormMode(null)}
                className="ios-btn-secondary px-4 py-2 text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="ios-btn-primary px-4 py-2 text-xs font-semibold disabled:opacity-60"
              >
                {saving ? "Menyimpan..." : "Simpan Data"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Modal Detail */}
      {detailData && (
        <section className="ios-glass-strong rounded-3xl p-6">
          <div className="flex items-start justify-between border-b border-slate-900/10 pb-3">
            <div>
              <span className="font-mono text-xs font-bold text-[#007AFF]">
                {detailData.taxpayer.kodeWp}
              </span>
              <h3 className="text-lg font-bold text-[#1C1C1E]">
                {detailData.taxpayer.namaPerusahaan}
              </h3>
              <p className="text-xs text-[#636366]">
                Jenis Usaha: {detailData.taxpayer.jenisUsaha} • Status:{" "}
                {detailData.taxpayer.isArchived ? "Diarsipkan" : "Aktif"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDetailData(null)}
              className="text-xs font-semibold text-[#636366] hover:text-[#1C1C1E]"
            >
              Tutup ✕
            </button>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="ios-table-head">
                  <th className="px-3 py-2">Periode</th>
                  <th className="px-3 py-2">C1 (%)</th>
                  <th className="px-3 py-2">C2 (%)</th>
                  <th className="px-3 py-2">C3</th>
                  <th className="px-3 py-2">C4 (Rp Miliar)</th>
                  <th className="px-3 py-2">C5</th>
                  <th className="px-3 py-2">Kelengkapan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/10">
                {detailData.periodScores.map((ps) => (
                  <tr key={ps.periodId}>
                    <td className="px-3 py-2 font-semibold">{ps.periodLabel}</td>
                    <td className="px-3 py-2 tabular-nums">{ps.score.c1 ?? "—"}</td>
                    <td className="px-3 py-2 tabular-nums">{ps.score.c2 ?? "—"}</td>
                    <td className="px-3 py-2 tabular-nums">{ps.score.c3 ?? "—"}</td>
                    <td className="px-3 py-2 tabular-nums">{ps.score.c4 ?? "—"}</td>
                    <td className="px-3 py-2 tabular-nums">{ps.score.c5 ?? "—"}</td>
                    <td className="px-3 py-2">
                      {ps.completeness.isComplete ? (
                        <span className="rounded-full bg-[#34C759]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#1f8a3c]">
                          Lengkap
                        </span>
                      ) : (
                        <span className="rounded-full bg-[#FF9500]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#b56700]">
                          Belum Lengkap ({ps.completeness.missingFields.length} kosong)
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tabel Data Wajib Pajak */}
      <section className="ios-glass overflow-hidden rounded-3xl">
        <div className="flex items-center justify-between border-b border-slate-900/10 px-6 py-4">
          <h3 className="text-base font-bold text-[#1C1C1E]">
            Daftar Wajib Pajak — {selectedPeriod?.label} ({taxpayers.length})
          </h3>
          {loading && (
            <span className="text-xs text-[#636366]">Memuat data...</span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="ios-table-head text-xs uppercase tracking-wider">
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Perusahaan</th>
                <th className="px-4 py-3">C1 (%)</th>
                <th className="px-4 py-3">C2 (%)</th>
                <th className="px-4 py-3">C3</th>
                <th className="px-4 py-3">C4 (Rp M)</th>
                <th className="px-4 py-3">C5</th>
                <th className="px-4 py-3">Kelengkapan</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/10">
              {taxpayers.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-6 py-8 text-center text-sm text-[#636366]"
                  >
                    Tidak ada data wajib pajak yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                taxpayers.map((item) => (
                  <tr key={item.id} className="transition hover:bg-white/55">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-[#007AFF]">
                      {item.kodeWp}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#1C1C1E]">
                        {item.namaPerusahaan}
                      </div>
                      <div className="text-xs text-[#636366]">
                        {item.jenisUsaha}
                        {item.isArchived && (
                          <span className="ml-2 rounded-full bg-slate-900/10 px-2 py-0.5 text-[10px] font-semibold text-[#3C3C43]">
                            Diarsipkan
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {item.score.c1 ?? (
                        <span className="font-medium text-[#b56700]">Kosong</span>
                      )}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {item.score.c2 ?? (
                        <span className="font-medium text-[#b56700]">Kosong</span>
                      )}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {item.score.c3 ?? (
                        <span className="font-medium text-[#b56700]">Kosong</span>
                      )}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {item.score.c4 ?? (
                        <span className="font-medium text-[#b56700]">Kosong</span>
                      )}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {item.score.c5 ?? (
                        <span className="font-medium text-[#b56700]">Kosong</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {item.completeness.isComplete ? (
                        <span className="inline-flex rounded-full bg-[#34C759]/15 px-2.5 py-0.5 text-xs font-semibold text-[#1f8a3c]">
                          Lengkap
                        </span>
                      ) : (
                        <span
                          title={item.completeness.missingFields.join(", ")}
                          className="inline-flex rounded-full bg-[#FF9500]/15 px-2.5 py-0.5 text-xs font-semibold text-[#b56700]"
                        >
                          Belum Lengkap
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenDetail(item.id)}
                          className="ios-btn-secondary px-2.5 py-1 text-xs font-semibold"
                        >
                          Detail
                        </button>
                        {canWrite && (
                          <button
                            type="button"
                            onClick={() => openEditForm(item)}
                            className="ios-btn-secondary px-2.5 py-1 text-xs font-semibold"
                          >
                            Ubah
                          </button>
                        )}
                        {canArchive && (
                          <button
                            type="button"
                            onClick={() => handleArchiveToggle(item)}
                            className="rounded-xl border border-slate-900/15 bg-white/70 px-2.5 py-1 text-xs font-semibold text-[#3C3C43] transition hover:bg-white"
                          >
                            {item.isArchived ? "Pulihkan" : "Arsipkan"}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
