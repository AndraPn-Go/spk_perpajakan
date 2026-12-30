import ForbiddenView from "@/components/ForbiddenView";
import UsersManager, { type ManagedUser } from "@/components/UsersManager";
import { requirePageUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { Role } from "@/lib/roles";

export const dynamic = "force-dynamic";

export default async function ManajemenPenggunaPage() {
  const auth = await requirePageUser("users:manage");

  if (!auth.authorized) {
    return (
      <ForbiddenView
        role={auth.user.role}
        resourceName="Halaman Manajemen Pengguna"
      />
    );
  }

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, username, full_name, role, is_active, created_at, updated_at
       FROM users
       ORDER BY id ASC`,
    )
    .all();

  const initialUsers: ManagedUser[] = rows.map((row) => ({
    id: Number(row.id),
    username: String(row.username),
    fullName: String(row.full_name),
    role: String(row.role) as Role,
    isActive: Number(row.is_active) === 1,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="ios-glass-strong rounded-3xl p-6">
        <h2 className="text-2xl font-bold tracking-tight text-[#1C1C1E]">
          Manajemen Pengguna
        </h2>
        <p className="mt-1 text-sm text-[#636366]">
          Kelola akun internal, penugasan role (`Admin`, `Petugas Pajak`, `Kepala / Reviewer`), serta status aktif/nonaktif pengguna.
        </p>
      </div>

      <UsersManager initialUsers={initialUsers} currentUserId={auth.user.id} />
    </div>
  );
}
