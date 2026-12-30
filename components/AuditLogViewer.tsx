"use client";

import { useState } from "react";

export interface AuditLogItem {
  id: number;
  actorUsername: string;
  actorRole: string;
  actionType: string;
  targetEntity: string;
  targetId: string;
  detailJson: string | null;
  createdAt: string;
}

interface AuditLogViewerProps {
  initialLogs: AuditLogItem[];
}

export default function AuditLogViewer({ initialLogs }: AuditLogViewerProps) {
  const [logs, setLogs] = useState<AuditLogItem[]>(initialLogs);
  const [actionFilter, setActionFilter] = useState("");
  const [actorFilter, setActorFilter] = useState("");
  const [loading, setLoading] = useState(false);

  async function applyFilter(nextAction = actionFilter, nextActor = actorFilter) {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (nextAction) qs.set("action", nextAction);
      if (nextActor) qs.set("actor", nextActor);
      const res = await fetch(`/api/audit-logs?${qs.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as { logs: AuditLogItem[] };
        setLogs(data.logs);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="ios-glass rounded-3xl p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
              Filter Jenis Tindakan
            </label>
            <select
              value={actionFilter}
              onChange={(e) => {
                const val = e.target.value;
                setActionFilter(val);
                void applyFilter(val, actorFilter);
              }}
              className="ios-input w-full px-3.5 py-2 text-sm"
            >
              <option value="">Semua Tindakan</option>
              <option value="LOGIN">Login / Logout</option>
              <option value="USER_">Manajemen Pengguna</option>
              <option value="TAXPAYER_">Data & Arsip Wajib Pajak</option>
              <option value="CRITERIA_">Perubahan Bobot / Kriteria</option>
              <option value="SAW_RUN">Proses Perhitungan SAW</option>
              <option value="REVIEW_">Review & Evaluasi</option>
              <option value="REPORT_">Ekspor Laporan</option>
              <option value="SETTINGS_">Pengaturan Sistem</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
              Cari Username Pelaku
            </label>
            <input
              type="text"
              value={actorFilter}
              onChange={(e) => {
                const val = e.target.value;
                setActorFilter(val);
                void applyFilter(actionFilter, val);
              }}
              placeholder="mis. admin, petugas, reviewer..."
              className="ios-input w-full px-3.5 py-2 text-sm"
            />
          </div>
        </div>
      </section>

      <section className="ios-glass overflow-hidden rounded-3xl">
        <div className="flex items-center justify-between border-b border-slate-900/10 px-6 py-4">
          <h3 className="text-base font-bold text-[#1C1C1E]">
            Catatan Audit ({logs.length})
          </h3>
          {loading && <span className="text-xs text-[#636366]">Memuat...</span>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="ios-table-head text-xs uppercase tracking-wider">
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Pengguna</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Tindakan</th>
                <th className="px-4 py-3">Objek</th>
                <th className="px-4 py-3">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/10">
              {logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-sm text-[#636366]"
                  >
                    Tidak ada catatan audit yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                logs.map((row) => (
                  <tr key={row.id} className="transition hover:bg-white/55">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-[#636366]">
                      {new Date(row.createdAt).toLocaleString("id-ID")}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#007AFF]">
                      @{row.actorUsername}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#3C3C43]">
                      {row.actorRole}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-lg bg-[#007AFF]/10 px-2 py-0.5 font-mono text-xs font-semibold text-[#007AFF]">
                        {row.actionType}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#3C3C43]">
                      {row.targetEntity} #{row.targetId}
                    </td>
                    <td className="max-w-sm break-all px-4 py-3 font-mono text-[11px] text-[#636366]">
                      {row.detailJson ?? "-"}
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
