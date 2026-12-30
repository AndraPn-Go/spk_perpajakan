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

  const activeNavItem = NAV_GROUPS.flatMap((g) => g.items).find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
  const activePageTitle = activeNavItem?.label ?? "Dashboard";

  return (
    <div className="flex h-screen flex-col overflow-hidden p-3 text-[#1C1C1E] print:block print:h-auto print:overflow-visible print:p-0 sm:p-4">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/25 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Navbar tunggal satu layer glass penuh (tidak terpotong di kiri-kanan) */}
      <header className="relative z-20 grid h-16 shrink-0 grid-cols-3 items-center rounded-full border border-white/65 bg-white/30 px-4 shadow-[0_12px_24px_-14px_rgba(15,23,42,0.14),inset_0_1px_0_rgba(255,255,255,0.75)] backdrop-blur-xl backdrop-saturate-180 print:hidden sm:px-6 lg:grid-cols-[18rem_1fr_18rem] lg:rounded-tl-[28px] lg:rounded-tr-[32px] lg:rounded-br-[32px] lg:rounded-bl-none lg:border-b-0 lg:border-r-0 lg:px-0">
        {/* Border bawah & kanan khusus area kanan navbar (mulai x=18rem) agar sambungan kiri mulus */}
        <span
          aria-hidden="true"
          className="pointer-events-none hidden lg:block lg:absolute lg:inset-y-0 lg:right-0 lg:left-72 lg:rounded-r-[32px] lg:border-r lg:border-b lg:border-white/65"
        />

        {/* Kiri: TAX DSS */}
        <div className="relative flex items-center gap-2.5 lg:px-6">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="ios-btn-secondary rounded-full px-3 py-1.5 text-xs font-semibold lg:hidden"
            aria-label="Buka menu"
          >
            Menu
          </button>
          <span className="text-base font-bold tracking-tight text-[#1C1C1E] sm:text-lg">
            TAX DSS
          </span>
        </div>

        {/* Tengah: Nama halaman yang dipilih di sidebar */}
        <div className="relative text-center">
          <span className="truncate text-sm font-semibold tracking-tight text-[#1C1C1E] sm:text-base">
            {activePageTitle}
          </span>
        </div>

        {/* Kanan: Profil login + Tombol Keluar */}
        <div className="relative flex items-center justify-end gap-3 lg:pr-6">
          <div className="hidden text-right sm:block">
            <div className="text-xs font-semibold text-[#1C1C1E] sm:text-sm">
              {user.fullName}
            </div>
            <div className="text-[11px] text-[#52525B]">
              {ROLE_LABELS[user.role]}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="rounded-full border border-red-200/80 bg-red-50/75 px-4 py-2 text-xs font-semibold text-[#FF3B30] backdrop-blur-md transition hover:bg-red-100/90 disabled:opacity-60"
          >
            {loggingOut ? "Keluar..." : "Keluar"}
          </button>
        </div>
      </header>

      {/* Body Row: Sidebar tersambung langsung & Section scroll independen */}
      <div className="flex min-h-0 flex-1 print:block">
        {/* Sidebar: warna & blur identik, shadow hanya mengarah ke bawah/kanan agar tidak membayangi sambungan atas */}
        <aside
          className={`fixed inset-y-3 left-3 z-40 flex w-72 shrink-0 flex-col overflow-hidden rounded-3xl border border-white/65 bg-white/30 shadow-[8px_12px_20px_-14px_rgba(15,23,42,0.14)] backdrop-blur-xl backdrop-saturate-180 transition-transform duration-200 print:hidden lg:static lg:h-full lg:translate-x-0 lg:rounded-t-none lg:rounded-b-[28px] lg:border-t-0 ${
            mobileOpen ? "translate-x-0" : "-translate-x-[calc(100%+1.5rem)]"
          }`}
        >
          <div className="flex items-center justify-between border-b border-white/50 px-5 py-3.5 lg:hidden">
            <span className="text-sm font-bold text-[#1C1C1E]">TAX DSS</span>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg p-1.5 text-[#52525B] hover:bg-white/40"
              aria-label="Tutup navigasi"
            >
              ✕
            </button>
          </div>

          <nav className="ios-scrollbar flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 pt-3 pb-5">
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
        </aside>

        {/* Scrollable Section Content */}
        <div className="ios-scrollbar min-w-0 flex-1 overflow-y-auto overscroll-contain pt-4 pr-1 print:overflow-visible print:p-0 lg:pl-4">
          <main className="pb-6 print:p-0">{children}</main>

          <footer className="ios-glass-subtle mb-2 rounded-2xl px-5 py-3 text-xs text-[#52525B] print:hidden">
            <strong className="text-[#1C1C1E]">Prinsip Utama TAX DSS:</strong> Hasil metode SAW adalah rekomendasi prioritas berbasis data. Keputusan pemeriksaan dan tindak lanjut tetap menjadi kewenangan petugas yang berwenang.
          </footer>
        </div>
      </div>
    </div>
  );
}
