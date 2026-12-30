"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

interface LoginFormProps {
  initialNotice?: string | null;
}

const DEMO_ACCOUNTS = [
  { label: "Admin", username: "admin", password: "Admin123!", role: "Admin" },
  { label: "Petugas Pajak", username: "petugas", password: "Petugas123!", role: "Petugas Pajak" },
  { label: "Kepala / Reviewer", username: "reviewer", password: "Reviewer123!", role: "Kepala / Reviewer" },
];

export default function LoginForm({ initialNotice }: LoginFormProps) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(initialNotice ?? null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Login gagal. Periksa kembali kredensial Anda.");
        setSubmitting(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Terjadi gangguan koneksi saat menghubungi server.");
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-md space-y-5">
      <div className="ios-glass-strong rounded-3xl p-8">
        <div className="mb-6 flex justify-center border-b border-slate-900/10 pb-5">
          <div className="inline-flex items-center justify-center rounded-full bg-[#007AFF]/12 px-6 py-2 text-base font-bold tracking-wide text-[#007AFF] sm:text-lg">
            HI THERE!
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-2xl border border-red-200/80 bg-red-50/90 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="username"
              className="mb-1.5 block text-xs font-semibold text-[#3C3C43]"
            >
              Username
            </label>
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Masukkan username internal"
              className="ios-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-xs font-semibold text-[#3C3C43]"
            >
              Kata Sandi
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi"
              className="ios-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="ios-btn-primary w-full px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Memverifikasi..." : "Masuk ke Sistem"}
          </button>
        </form>

        <div className="mt-5 rounded-2xl border border-white/60 bg-white/30 px-3.5 py-2.5 text-xs text-[#52525B]">
          Pendaftaran publik dan portal wajib pajak tidak tersedia. Hubungi Administrator apabila akun belum terdaftar atau berstatus nonaktif.
        </div>
      </div>

      <div className="ios-glass rounded-3xl p-5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#636366]">
          Akun Uji Internal
        </p>
        <p className="mt-1 text-xs text-[#636366]">
          Klik salah satu role di bawah untuk mengisi form login secara cepat:
        </p>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.username}
              type="button"
              onClick={() => {
                setUsername(acc.username);
                setPassword(acc.password);
                setError(null);
              }}
              className="rounded-2xl border border-white/65 bg-white/30 px-3 py-2.5 text-left shadow-xs backdrop-blur-md transition hover:border-[#007AFF]/45 hover:bg-white/60"
            >
              <div className="text-xs font-semibold text-[#1C1C1E]">{acc.label}</div>
              <div className="mt-0.5 font-mono text-[11px] text-[#007AFF]">
                @{acc.username}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
