import Link from "next/link";
import { ROLE_LABELS, type Role } from "@/lib/roles";

interface ForbiddenViewProps {
  role: Role;
  resourceName: string;
}

export default function ForbiddenView({ role, resourceName }: ForbiddenViewProps) {
  return (
    <div className="ios-glass-strong mx-auto max-w-2xl rounded-3xl p-8">
      <div className="inline-flex items-center rounded-full bg-[#FF3B30]/12 px-3 py-1 text-xs font-semibold text-[#FF3B30]">
        HTTP 403 • AKSES DITOLAK
      </div>
      <h2 className="mt-3 text-xl font-bold text-[#1C1C1E]">
        Anda tidak memiliki izin mengakses {resourceName}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-[#636366]">
        Akun Anda saat ini masuk dengan role{" "}
        <span className="font-semibold text-[#1C1C1E]">{ROLE_LABELS[role]}</span>.
        Sesuai aturan hak akses TAX DSS, halaman dan tindakan ini dilindungi di tingkat server dan tidak tersedia untuk role Anda.
      </p>
      <div className="mt-6">
        <Link
          href="/dashboard"
          className="ios-btn-primary inline-flex items-center px-4 py-2.5 text-sm font-semibold"
        >
          Kembali ke Dashboard
        </Link>
      </div>
    </div>
  );
}
