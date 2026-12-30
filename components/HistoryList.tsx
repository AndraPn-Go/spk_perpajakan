"use client";

import Link from "next/link";
import { useState } from "react";
import { FOLLOW_UP_STATUS_LABELS } from "@/lib/review-constants";

export interface HistoryRunSummary {
  id: number;
  runCode: string;
  periodYear: number;
  periodLabel: string;
  weightVersionLabel: string;
  alternativesCount: number;
  hasTies: boolean;
  executedByUsername: string;
  executedByName: string;
  reviewStatus: string;
  createdAt: string;
}

interface HistoryListProps {
  initialRuns: HistoryRunSummary[];
  availableYears: number[];
}

export default function HistoryList({
  initialRuns,
  availableYears,
}: HistoryListProps) {
  const [runs, setRuns] = useState<HistoryRunSummary[]>(initialRuns);
  const [year, setYear] = useState("");
  const [executor, setExecutor] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(false);

  async function applyFilters(
    nextYear = year,
    nextExecutor = executor,
    nextFrom = dateFrom,
    nextTo = dateTo,
  ) {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (nextYear) qs.set("year", nextYear);
      if (nextExecutor) qs.set("executor", nextExecutor);
      if (nextFrom) qs.set("dateFrom", nextFrom);
      if (nextTo) qs.set("dateTo", nextTo);

      const res = await fetch(`/api/saw/runs?${qs.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as { runs: HistoryRunSummary[] };
        setRuns(data.runs);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="ios-glass rounded-3xl p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
              Periode Tahun Pajak
            </label>
            <select
              value={year}
              onChange={(e) => {
                const v = e.target.value;
                setYear(v);
                void applyFilters(v, executor, dateFrom, dateTo);
              }}
              className="ios-input w-full px-3.5 py-2 text-sm"
            >
              <option value="">Semua Periode</option>
              {availableYears.map((y) => (
                <option key={y} value={String(y)}>
                  Tahun Pajak {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
              Pelaksana (Nama / Username)
            </label>
            <input
              type="text"
              value={executor}
              onChange={(e) => {
                const v = e.target.value;
                setExecutor(v);
                void applyFilters(year, v, dateFrom, dateTo);
              }}
              placeholder="Cari pelaksana..."
              className="ios-input w-full px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
              Dari Tanggal
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                const v = e.target.value;
                setDateFrom(v);
                void applyFilters(year, executor, v, dateTo);
              }}
              className="ios-input w-full px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
              Sampai Tanggal
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                const v = e.target.value;
                setDateTo(v);
                void applyFilters(year, executor, dateFrom, v);
              }}
              className="ios-input w-full px-3.5 py-2 text-sm"
            />
          </div>
        </div>
      </section>

      <section className="ios-glass overflow-hidden rounded-3xl">
        <div className="flex items-center justify-between border-b border-slate-900/10 px-6 py-4">
          <h3 className="text-base font-bold text-[#1C1C1E]">
            Daftar Snapshot Penilaian ({runs.length})
          </h3>
          {loading && <span className="text-xs text-[#636366]">Memuat...</span>}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="ios-table-head text-xs uppercase tracking-wider">
                <th className="px-4 py-3">Kode Proses</th>
                <th className="px-4 py-3">Periode</th>
                <th className="px-4 py-3">Versi Bobot</th>
                <th className="px-4 py-3">Alternatif</th>
                <th className="px-4 py-3">Pelaksana</th>
                <th className="px-4 py-3">Waktu Proses</th>
                <th className="px-4 py-3">Status Review</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/10">
              {runs.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-6 py-8 text-center text-sm text-[#636366]"
                  >
                    Belum ada snapshot penilaian yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                runs.map((run) => (
                  <tr key={run.id} className="transition hover:bg-white/55">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-[#007AFF]">
                      {run.runCode}
                    </td>
                    <td className="px-4 py-3">{run.periodLabel}</td>
                    <td className="px-4 py-3 text-xs text-[#636366]">
                      {run.weightVersionLabel}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {run.alternativesCount} WP
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-semibold text-[#1C1C1E]">
                        {run.executedByName}
                      </div>
                      <div className="font-mono text-[#636366]">
                        @{run.executedByUsername}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-[#636366]">
                      {new Date(run.createdAt).toLocaleString("id-ID")}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="rounded-full bg-[#007AFF]/10 px-2.5 py-0.5 font-semibold text-[#007AFF]">
                        {FOLLOW_UP_STATUS_LABELS[run.reviewStatus] ??
                          run.reviewStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <Link
                          href={`/riwayat/${run.id}`}
                          className="ios-btn-secondary px-3 py-1.5 text-xs font-semibold"
                        >
                          Buka Snapshot
                        </Link>
                        <Link
                          href={`/laporan?runId=${run.id}`}
                          className="ios-btn-primary px-3 py-1.5 text-xs font-semibold"
                        >
                          Laporan
                        </Link>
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
