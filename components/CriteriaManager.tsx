"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type {
  CriteriaWeightVersion,
  CriterionCode,
  CriterionMeta,
  CriterionType,
} from "@/lib/criteria-meta";

interface CriteriaManagerProps {
  criteriaMeta: CriterionMeta[];
  initialActive: CriteriaWeightVersion;
  initialVersions: CriteriaWeightVersion[];
  canEdit: boolean;
}

export default function CriteriaManager({
  criteriaMeta,
  initialActive,
  initialVersions,
  canEdit,
}: CriteriaManagerProps) {
  const router = useRouter();
  const [activeVersion, setActiveVersion] = useState(initialActive);
  const [versions, setVersions] = useState(initialVersions);

  const [draft, setDraft] = useState<
    Record<CriterionCode, { type: CriterionType; weight: string }>
  >({
    C1: { type: initialActive.items.C1.type, weight: String(initialActive.items.C1.weight) },
    C2: { type: initialActive.items.C2.type, weight: String(initialActive.items.C2.weight) },
    C3: { type: initialActive.items.C3.type, weight: String(initialActive.items.C3.weight) },
    C4: { type: initialActive.items.C4.type, weight: String(initialActive.items.C4.weight) },
    C5: { type: initialActive.items.C5.type, weight: String(initialActive.items.C5.weight) },
  });

  const [versionLabel, setVersionLabel] = useState("");
  const [effectiveDate, setEffectiveDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [reason, setReason] = useState("");
  const [typeChangeAuthorized, setTypeChangeAuthorized] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const totalWeight = criteriaMeta.reduce((acc, m) => {
    const num = Number(draft[m.code].weight);
    return acc + (Number.isFinite(num) ? num : 0);
  }, 0);

  const isTotalValid = Math.abs(totalWeight - 1) <= 1e-6;
  const hasTypeDeviation = criteriaMeta.some(
    (m) => draft[m.code].type !== m.defaultType,
  );

  function resetToOfficialDefaults() {
    setDraft({
      C1: { type: "cost", weight: "0.25" },
      C2: { type: "cost", weight: "0.2" },
      C3: { type: "benefit", weight: "0.15" },
      C4: { type: "benefit", weight: "0.25" },
      C5: { type: "benefit", weight: "0.15" },
    });
    setTypeChangeAuthorized(false);
    setReason("Mengembalikan bobot dan tipe ke konfigurasi resmi penelitian (Bagian 5.1).");
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);

    try {
      const res = await fetch("/api/criteria", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          versionLabel,
          effectiveDate,
          reason,
          typeChangeAuthorized,
          items: {
            C1: { type: draft.C1.type, weight: Number(draft.C1.weight) },
            C2: { type: draft.C2.type, weight: Number(draft.C2.weight) },
            C3: { type: draft.C3.type, weight: Number(draft.C3.weight) },
            C4: { type: draft.C4.type, weight: Number(draft.C4.weight) },
            C5: { type: draft.C5.type, weight: Number(draft.C5.weight) },
          },
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        activeVersion?: CriteriaWeightVersion;
        versions?: CriteriaWeightVersion[];
      };
      if (!res.ok) {
        setError(data.error ?? "Gagal menyimpan versi bobot baru.");
        return;
      }

      if (data.activeVersion && data.versions) {
        setActiveVersion(data.activeVersion);
        setVersions(data.versions);
      }
      setVersionLabel("");
      setReason("");
      setSuccess("Versi konfigurasi bobot baru berhasil disimpan dan diaktifkan.");
      router.refresh();
    } catch {
      setError("Terjadi gangguan jaringan saat menyimpan konfigurasi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200/80 bg-red-50/90 px-4 py-3 text-sm text-red-700"
        >
          {error}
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

      {/* Konfigurasi Aktif Saat Ini */}
      <section className="ios-glass overflow-hidden rounded-3xl">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-900/10 px-6 py-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-bold text-[#1C1C1E]">
              Konfigurasi Aktif: {activeVersion.versionLabel}
            </h3>
            <p className="text-xs text-[#636366]">
              Berlaku sejak {activeVersion.effectiveDate} • Perubahan hanya memengaruhi penilaian baru (snapshot lama tetap terjaga).
            </p>
          </div>
          <span className="inline-flex rounded-full bg-[#34C759]/15 px-3 py-1 text-xs font-semibold text-[#1f8a3c]">
            Total Bobot: {activeVersion.totalWeight.toFixed(2)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="ios-table-head text-xs uppercase tracking-wider">
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Kriteria</th>
                <th className="px-4 py-3">Jenis</th>
                <th className="px-4 py-3">Bobot</th>
                <th className="px-4 py-3">Arah Interpretasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/10">
              {criteriaMeta.map((meta) => {
                const current = activeVersion.items[meta.code];
                return (
                  <tr key={meta.code} className="transition hover:bg-white/55">
                    <td className="px-4 py-3 font-mono font-bold text-[#007AFF]">
                      {meta.code}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#1C1C1E]">
                        {meta.name}
                      </div>
                      <div className="text-xs text-[#636366]">
                        Satuan: {meta.unit}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                          current.type === "cost"
                            ? "bg-[#FF9500]/15 text-[#b56700]"
                            : "bg-[#007AFF]/12 text-[#007AFF]"
                        }`}
                      >
                        {current.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold tabular-nums text-[#1C1C1E]">
                      {current.weight.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#636366]">
                      {meta.interpretation}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Form Perubahan Bobot Khusus Admin */}
      {canEdit ? (
        <section className="ios-glass rounded-3xl p-6">
          <div className="flex flex-col justify-between gap-2 border-b border-slate-900/10 pb-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-base font-bold text-[#1C1C1E]">
                Buat Versi Konfigurasi Bobot Baru (Khusus Admin)
              </h3>
              <p className="text-xs text-[#636366]">
                Total bobot seluruh kriteria wajib tepat 1,00. Tipe Cost/Benefit terkunci sesuai penelitian kecuali diberi otorisasi eksplisit.
              </p>
            </div>
            <button
              type="button"
              onClick={resetToOfficialDefaults}
              className="ios-btn-secondary px-3 py-1.5 text-xs font-semibold"
            >
              Set ke Bobot Resmi Penelitian
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
              {criteriaMeta.map((meta) => (
                <div
                  key={meta.code}
                  className="ios-glass-subtle rounded-2xl p-3.5"
                >
                  <div className="font-mono text-xs font-bold text-[#007AFF]">
                    {meta.code} — {meta.name}
                  </div>
                  <div className="mt-2">
                    <label className="mb-1 block text-[11px] font-medium text-[#636366]">
                      Bobot
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      max="0.99"
                      required
                      value={draft[meta.code].weight}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          [meta.code]: { ...prev[meta.code], weight: e.target.value },
                        }))
                      }
                      className="ios-input w-full px-2.5 py-1.5 font-mono text-sm"
                    />
                  </div>
                  <div className="mt-2">
                    <label className="mb-1 block text-[11px] font-medium text-[#636366]">
                      Jenis
                    </label>
                    <select
                      value={draft[meta.code].type}
                      disabled={!typeChangeAuthorized}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          [meta.code]: {
                            ...prev[meta.code],
                            type: e.target.value as CriterionType,
                          },
                        }))
                      }
                      className="ios-input w-full px-2 py-1 text-xs disabled:opacity-60"
                    >
                      <option value="cost">Cost</option>
                      <option value="benefit">Benefit</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>

            <div className="ios-glass-subtle flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs">
              <div>
                Total Bobot Saat Ini:{" "}
                <span
                  className={`font-mono text-sm font-bold ${
                    isTotalValid ? "text-[#1f8a3c]" : "text-[#FF3B30]"
                  }`}
                >
                  {totalWeight.toFixed(4)}
                </span>{" "}
                {isTotalValid ? "(Valid = 1,00)" : "(Harus tepat 1,00)"}
              </div>
              <label className="flex items-center gap-2 font-medium text-[#3C3C43]">
                <input
                  type="checkbox"
                  checked={typeChangeAuthorized}
                  onChange={(e) => setTypeChangeAuthorized(e.target.checked)}
                />
                Otorisasi Ubah Tipe Cost/Benefit (dengan pencatatan alasan)
              </label>
            </div>

            {hasTypeDeviation && !typeChangeAuthorized && (
              <div className="rounded-2xl border border-amber-200/80 bg-amber-50/90 px-4 py-2 text-xs text-amber-800">
                Terdapat perubahan tipe Cost/Benefit dari standar penelitian. Centang kotak otorisasi di atas dan tulis alasannya sebelum menyimpan.
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
                  Label Versi (Opsional)
                </label>
                <input
                  type="text"
                  value={versionLabel}
                  onChange={(e) => setVersionLabel(e.target.value)}
                  placeholder={`mis. v${activeVersion.versionNumber + 1}.0`}
                  className="ios-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
                  Tanggal Berlaku
                </label>
                <input
                  type="date"
                  required
                  value={effectiveDate}
                  onChange={(e) => setEffectiveDate(e.target.value)}
                  className="ios-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
                  Alasan Perubahan (Wajib)
                </label>
                <input
                  type="text"
                  required
                  minLength={5}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Jelaskan dasar penyesuaian bobot"
                  className="ios-input w-full px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving || !isTotalValid}
                className="ios-btn-primary px-5 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Menyimpan Versi..." : "Simpan & Aktifkan Versi Bobot"}
              </button>
            </div>
          </form>
        </section>
      ) : (
        <div className="ios-glass rounded-3xl px-6 py-4 text-sm text-[#636366]">
          Mode baca: Perubahan kriteria dan bobot hanya dapat dilakukan oleh Administrator.
        </div>
      )}

      {/* Riwayat Versi Bobot */}
      <section className="ios-glass overflow-hidden rounded-3xl">
        <div className="border-b border-slate-900/10 px-6 py-4">
          <h3 className="text-base font-bold text-[#1C1C1E]">
            Riwayat Versi Konfigurasi Bobot ({versions.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="ios-table-head text-[#3C3C43]">
                <th className="px-4 py-3">Versi</th>
                <th className="px-4 py-3">Berlaku</th>
                <th className="px-4 py-3">C1</th>
                <th className="px-4 py-3">C2</th>
                <th className="px-4 py-3">C3</th>
                <th className="px-4 py-3">C4</th>
                <th className="px-4 py-3">C5</th>
                <th className="px-4 py-3">Alasan & Pembuat</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/10">
              {versions.map((v) => (
                <tr key={v.id} className="transition hover:bg-white/55">
                  <td className="px-4 py-3 font-semibold text-[#1C1C1E]">
                    {v.versionLabel}
                  </td>
                  <td className="px-4 py-3 font-mono">{v.effectiveDate}</td>
                  <td className="px-4 py-3 font-mono">{v.items.C1.weight.toFixed(2)}</td>
                  <td className="px-4 py-3 font-mono">{v.items.C2.weight.toFixed(2)}</td>
                  <td className="px-4 py-3 font-mono">{v.items.C3.weight.toFixed(2)}</td>
                  <td className="px-4 py-3 font-mono">{v.items.C4.weight.toFixed(2)}</td>
                  <td className="px-4 py-3 font-mono">{v.items.C5.weight.toFixed(2)}</td>
                  <td className="px-4 py-3 text-[#636366]">
                    <div>{v.reason}</div>
                    <div className="text-[11px] text-[#8E8E93]">
                      Oleh: {v.createdByUsername ? `@${v.createdByUsername}` : "system"}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {v.isActive ? (
                      <span className="rounded-full bg-[#34C759]/15 px-2.5 py-0.5 font-semibold text-[#1f8a3c]">
                        Aktif
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-900/10 px-2.5 py-0.5 font-semibold text-[#636366]">
                        Historis
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
