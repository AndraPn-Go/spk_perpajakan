export type Role = "admin" | "petugas" | "reviewer";

export type Permission =
  | "dashboard:view"
  | "wajib_pajak:view"
  | "wajib_pajak:write"
  | "wajib_pajak:archive"
  | "kriteria:view"
  | "kriteria:write"
  | "saw:run"
  | "hasil:view"
  | "hasil:review"
  | "riwayat:view"
  | "laporan:view"
  | "users:manage"
  | "audit:view"
  | "settings:manage";

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  petugas: "Petugas Pajak",
  reviewer: "Kepala / Reviewer",
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  admin:
    "Mengelola akun pengguna, data wajib pajak (termasuk arsip), kriteria & bobot, periode penilaian, pengaturan, serta memantau audit log.",
  petugas:
    "Mengelola data wajib pajak (tambah/ubah/impor), memvalidasi kelengkapan data, menjalankan perhitungan SAW, melihat hasil, dan membuat laporan.",
  reviewer:
    "Melihat hasil rekomendasi, memeriksa rincian perhitungan & riwayat penilaian, memberikan catatan evaluasi & tindak lanjut, serta mengakses laporan.",
};

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  admin: [
    "dashboard:view",
    "wajib_pajak:view",
    "wajib_pajak:write",
    "wajib_pajak:archive",
    "kriteria:view",
    "kriteria:write",
    "saw:run",
    "hasil:view",
    "riwayat:view",
    "laporan:view",
    "users:manage",
    "audit:view",
    "settings:manage",
  ],
  petugas: [
    "dashboard:view",
    "wajib_pajak:view",
    "wajib_pajak:write",
    "kriteria:view",
    "saw:run",
    "hasil:view",
    "riwayat:view",
    "laporan:view",
  ],
  reviewer: [
    "dashboard:view",
    "wajib_pajak:view",
    "kriteria:view",
    "hasil:view",
    "hasil:review",
    "riwayat:view",
    "laporan:view",
  ],
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function isValidRole(value: unknown): value is Role {
  return value === "admin" || value === "petugas" || value === "reviewer";
}

export interface NavItem {
  label: string;
  href: string;
  permission: Permission;
  phaseLabel?: string;
}

export interface NavGroup {
  group: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    group: "Overview",
    items: [{ label: "Dashboard", href: "/dashboard", permission: "dashboard:view" }],
  },
  {
    group: "Master Data",
    items: [
      {
        label: "Data Wajib Pajak",
        href: "/wajib-pajak",
        permission: "wajib_pajak:view",
      },
      {
        label: "Kriteria & Bobot",
        href: "/kriteria-bobot",
        permission: "kriteria:view",
      },
    ],
  },
  {
    group: "Decision Support",
    items: [
      {
        label: "Proses Perhitungan SAW",
        href: "/saw",
        permission: "saw:run",
      },
      {
        label: "Hasil Rekomendasi",
        href: "/hasil-rekomendasi",
        permission: "hasil:view",
      },
      {
        label: "Riwayat Penilaian",
        href: "/riwayat",
        permission: "riwayat:view",
      },
    ],
  },
  {
    group: "Reporting",
    items: [
      {
        label: "Laporan",
        href: "/laporan",
        permission: "laporan:view",
      },
    ],
  },
  {
    group: "System Management",
    items: [
      {
        label: "Manajemen Pengguna",
        href: "/pengguna",
        permission: "users:manage",
      },
      {
        label: "Audit Log",
        href: "/audit-log",
        permission: "audit:view",
      },
      {
        label: "Pengaturan",
        href: "/pengaturan",
        permission: "settings:manage",
      },
    ],
  },
];
