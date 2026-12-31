"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  hasPermission,
  NAV_GROUPS,
  ROLE_LABELS,
  type Role,
} from "@/lib/roles";

export interface ShellUser {
  id: number;
  username: string;
  fullName: string;
  role: Role;
}

interface AppShellProps {
  user: ShellUser;
  children: ReactNode;
}

export default function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => hasPermission(user.role, item.permission)),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="flex h-screen gap-4 overflow-hidden p-3 text-[#1C1C1E] print:block print:h-auto print:overflow-visible print:p-0 sm:p-4">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/25 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar Glass Tunggal (tanpa navbar) */}
      <aside
        className={`ios-glass fixed inset-y-3 left-3 z-40 flex w-72 shrink-0 flex-col overflow-hidden rounded-[28px] transition-transform duration-200 print:hidden lg:static lg:h-full lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-[calc(100%+1.5rem)]"
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/50 px-6 py-5">
          <span className="text-lg font-bold tracking-tight text-[#1C1C1E]">
            TAX DSS
          </span>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-[#52525B] hover:bg-white/40 lg:hidden"
            aria-label="Tutup navigasi"
          >
            ✕
          </button>
        </div>

        <nav className="ios-scrollbar flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
          {visibleGroups.map((group) => (
            <div
              key={group.group}
              className="border-t border-white/45 pt-3.5 first:border-t-0 first:pt-0"
            >
              <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wider text-[#0066D6]">
                {group.group}
              </p>
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const isActive =
                    pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        prefetch={true}
                        onClick={() => setMobileOpen(false)}
                        className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]/60 ${
                          isActive
                            ? "bg-[#007AFF] text-white shadow-sm shadow-[#007AFF]/30"
                            : "text-[#0F172A] hover:bg-white/55 hover:text-[#007AFF]"
                        }`}
                      >
                        <span>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Profil Login & Tombol Keluar di bagian bawah Sidebar */}
        <div className="m-3 space-y-2.5 rounded-2xl border border-white/65 bg-white/30 p-3.5 text-xs shadow-xs backdrop-blur-md">
          <div>
            <div className="truncate text-sm font-semibold text-[#1C1C1E]">
              {user.fullName}
            </div>
            <div className="mt-1 flex items-center justify-between gap-2 text-[#52525B]">
              <span className="truncate font-mono">@{user.username}</span>
              <span className="shrink-0 rounded-full bg-[#007AFF]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#007AFF]">
                {ROLE_LABELS[user.role]}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full rounded-xl border border-red-200/80 bg-red-50/75 px-3 py-2 text-xs font-semibold text-[#FF3B30] transition hover:bg-red-100/90 disabled:opacity-60"
          >
            {loggingOut ? "Keluar..." : "Keluar"}
          </button>
        </div>
      </aside>

      {/* Scrollable Section Content (tanpa navbar atas) */}
      <div className="ios-scrollbar min-w-0 flex-1 overflow-y-auto overscroll-contain pr-1 print:overflow-visible print:p-0">
        {/* Tombol buka sidebar khusus tampilan mobile */}
        <div className="mb-3 flex items-center justify-between print:hidden lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="ios-btn-secondary rounded-full px-4 py-2 text-xs font-semibold"
            aria-label="Buka menu"
          >
            Menu
          </button>
        </div>

        <main className="pb-6 print:p-0">{children}</main>

        <footer className="ios-glass-subtle mb-2 rounded-2xl px-5 py-3 text-xs text-[#52525B] print:hidden">
          <strong className="text-[#1C1C1E]">Prinsip Utama TAX DSS:</strong> Hasil metode SAW adalah rekomendasi prioritas berbasis data. Keputusan pemeriksaan dan tindak lanjut tetap menjadi kewenangan petugas yang berwenang.
        </footer>
      </div>
    </div>
  );
}
