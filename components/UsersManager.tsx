"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ROLE_LABELS, type Role } from "@/lib/roles";

export interface ManagedUser {
  id: number;
  username: string;
  fullName: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface UsersManagerProps {
  initialUsers: ManagedUser[];
  currentUserId: number;
}

export default function UsersManager({
  initialUsers,
  currentUserId,
}: UsersManagerProps) {
  const router = useRouter();
  const [users, setUsers] = useState<ManagedUser[]>(initialUsers);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Create form state
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<Role>("petugas");
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);

  // Edit modal/inline state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editFullName, setEditFullName] = useState("");
  const [editRole, setEditRole] = useState<Role>("petugas");
  const [editPassword, setEditPassword] = useState("");
  const [savingId, setSavingId] = useState<number | null>(null);

  async function refreshUsers() {
    const res = await fetch("/api/users");
    if (res.ok) {
      const data = (await res.json()) as { users: ManagedUser[] };
      setUsers(data.users);
    }
    router.refresh();
  }

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setCreating(true);

    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, fullName, role, password, isActive: true }),
      });
      const data = (await res.json()) as { error?: string; user?: ManagedUser };
      if (!res.ok) {
        setError(data.error ?? "Gagal membuat pengguna.");
        return;
      }

      setUsername("");
      setFullName("");
      setRole("petugas");
      setPassword("");
      setSuccess(`Akun "${data.user?.username}" berhasil dibuat.`);
      await refreshUsers();
    } catch {
      setError("Terjadi kesalahan jaringan saat membuat akun.");
    } finally {
      setCreating(false);
    }
  }

  function startEdit(u: ManagedUser) {
    setEditingId(u.id);
    setEditFullName(u.fullName);
    setEditRole(u.role);
    setEditPassword("");
    setError(null);
    setSuccess(null);
  }

  async function handleSaveEdit(userId: number) {
    setError(null);
    setSuccess(null);
    setSavingId(userId);

    try {
      const payload: Record<string, unknown> = {
        fullName: editFullName,
        role: editRole,
      };
      if (editPassword.trim().length > 0) {
        payload.password = editPassword;
      }

      const res = await fetch(`/api/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Gagal memperbarui pengguna.");
        return;
      }

      setEditingId(null);
      setSuccess("Data pengguna berhasil diperbarui.");
      await refreshUsers();
    } catch {
      setError("Terjadi kesalahan jaringan saat memperbarui akun.");
    } finally {
      setSavingId(null);
    }
  }

  async function handleToggleActive(u: ManagedUser) {
    setError(null);
    setSuccess(null);
    setSavingId(u.id);

    try {
      const res = await fetch(`/api/users/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !u.isActive }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Gagal mengubah status aktif pengguna.");
        return;
      }

      setSuccess(
        `Status akun "${u.username}" diubah menjadi ${!u.isActive ? "Aktif" : "Nonaktif"}.`,
      );
      await refreshUsers();
    } catch {
      setError("Terjadi kesalahan jaringan saat mengubah status akun.");
    } finally {
      setSavingId(null);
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

      {/* Form Tambah Pengguna */}
      <section className="ios-glass rounded-3xl p-6">
        <h3 className="text-base font-bold text-[#1C1C1E]">
          Tambah Pengguna Internal
        </h3>
        <p className="mt-1 text-xs text-[#636366]">
          Akun hanya dapat dibuat oleh Admin. Pendaftaran publik tidak tersedia.
        </p>

        <form
          onSubmit={handleCreate}
          className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5"
        >
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
              Username
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="mis. petugas2"
              className="ios-input w-full px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
              Nama Lengkap
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nama petugas / reviewer"
              className="ios-input w-full px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
              Role
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              className="ios-input w-full px-3 py-2 text-sm"
            >
              <option value="admin">Admin</option>
              <option value="petugas">Petugas Pajak</option>
              <option value="reviewer">Kepala / Reviewer</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#3C3C43]">
              Kata Sandi Awal
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="ios-input w-full px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={creating}
              className="ios-btn-primary w-full px-4 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {creating ? "Menyimpan..." : "+ Tambah Akun"}
            </button>
          </div>
        </form>
      </section>

      {/* Tabel Daftar Pengguna */}
      <section className="ios-glass overflow-hidden rounded-3xl">
        <div className="border-b border-slate-900/10 px-6 py-4">
          <h3 className="text-base font-bold text-[#1C1C1E]">
            Daftar Akun Pengguna ({users.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="ios-table-head text-xs uppercase tracking-wider">
                <th className="px-5 py-3">Username</th>
                <th className="px-5 py-3">Nama Lengkap</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/10">
              {users.map((u) => {
                const isEditing = editingId === u.id;
                const isSelf = u.id === currentUserId;

                return (
                  <tr key={u.id} className="transition hover:bg-white/55">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#007AFF]">
                      @{u.username}
                      {isSelf && (
                        <span className="ml-2 rounded-full bg-[#007AFF]/12 px-2 py-0.5 font-sans text-[10px] font-semibold text-[#007AFF]">
                          Anda
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      {isEditing ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={editFullName}
                            onChange={(e) => setEditFullName(e.target.value)}
                            className="ios-input w-full px-2.5 py-1.5 text-sm"
                          />
                          <input
                            type="password"
                            value={editPassword}
                            onChange={(e) => setEditPassword(e.target.value)}
                            placeholder="Password baru (opsional)"
                            className="ios-input w-full px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      ) : (
                        <span className="font-medium text-[#1C1C1E]">
                          {u.fullName}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      {isEditing ? (
                        <select
                          value={editRole}
                          disabled={isSelf}
                          onChange={(e) => setEditRole(e.target.value as Role)}
                          className="ios-input px-2.5 py-1.5 text-sm disabled:opacity-50"
                        >
                          <option value="admin">Admin</option>
                          <option value="petugas">Petugas Pajak</option>
                          <option value="reviewer">Kepala / Reviewer</option>
                        </select>
                      ) : (
                        <span className="inline-flex rounded-full bg-[#007AFF]/10 px-2.5 py-1 text-xs font-semibold text-[#007AFF]">
                          {ROLE_LABELS[u.role]}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          u.isActive
                            ? "bg-[#34C759]/15 text-[#1f8a3c]"
                            : "bg-[#FF3B30]/12 text-[#FF3B30]"
                        }`}
                      >
                        {u.isActive ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              disabled={savingId === u.id}
                              onClick={() => handleSaveEdit(u.id)}
                              className="ios-btn-primary px-3 py-1.5 text-xs font-semibold"
                            >
                              Simpan
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="ios-btn-secondary px-3 py-1.5 text-xs font-semibold"
                            >
                              Batal
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => startEdit(u)}
                              className="ios-btn-secondary px-3 py-1.5 text-xs font-semibold"
                            >
                              Ubah
                            </button>
                            <button
                              type="button"
                              disabled={isSelf || savingId === u.id}
                              onClick={() => handleToggleActive(u)}
                              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                                u.isActive
                                  ? "border border-red-200 bg-red-50/85 text-[#FF3B30] hover:bg-red-100"
                                  : "border border-emerald-200 bg-emerald-50/85 text-[#1f8a3c] hover:bg-emerald-100"
                              }`}
                            >
                              {u.isActive ? "Nonaktifkan" : "Aktifkan"}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
