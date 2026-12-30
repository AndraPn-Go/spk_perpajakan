"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface SettingsManagerProps {
  initialSettings: Record<string, string>;
}

export default function SettingsManager({
  initialSettings,
}: SettingsManagerProps) {
  const router = useRouter();
  const [appName, setAppName] = useState(initialSettings.app_name ?? "TAX DSS");
  const [appSubtitle, setAppSubtitle] = useState(
    initialSettings.app_subtitle ?? "Tax Audit Decision Support System",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);

    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          app_name: appName,
          app_subtitle: appSubtitle,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Gagal memperbarui pengaturan.");
        return;
      }
      setSuccess("Pengaturan aplikasi berhasil disimpan.");
      router.refresh();
    } catch {
      setError("Terjadi gangguan jaringan saat menyimpan pengaturan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-2xl border border-red-200/80 bg-red-50/90 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/90 px-4 py-3 text-sm text-emerald-700">
          {success}
        </div>
      )}

      <section className="ios-glass rounded-3xl p-6">
        <h3 className="text-base font-bold text-[#1C1C1E]">
          Informasi Aplikasi & Operasional
        </h3>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
                Nama Aplikasi
              </label>
              <input
                type="text"
                required
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                className="ios-input w-full px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
                Deskripsi / Subjudul
              </label>
              <input
                type="text"
                required
                value={appSubtitle}
                onChange={(e) => setAppSubtitle(e.target.value)}
                className="ios-input w-full px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="ios-glass-subtle grid grid-cols-1 gap-4 rounded-2xl p-4 text-xs md:grid-cols-3">
            <div>
              <div className="font-semibold text-[#636366]">Metode Keputusan</div>
              <div className="mt-1 font-bold text-[#1C1C1E]">
                Simple Additive Weighting (SAW) — Terkunci
              </div>
            </div>
            <div>
              <div className="font-semibold text-[#636366]">
                Satuan Omzet Usaha (C4)
              </div>
              <div className="mt-1 font-bold text-[#007AFF]">
                {initialSettings.omzet_unit ?? "Rp Miliar"}
              </div>
            </div>
            <div>
              <div className="font-semibold text-[#636366]">
                Mode Interpretasi Prioritas
              </div>
              <div className="mt-1 font-bold text-[#1C1C1E]">
                Peringkat & Nilai SAW (Tanpa Kategori Buatan)
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="ios-btn-primary px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
            >
              {saving ? "Menyimpan..." : "Simpan Pengaturan"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
