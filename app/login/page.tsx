import { redirect } from "next/navigation";
import LoginForm from "@/components/LoginForm";
import { getCurrentSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const user = await getCurrentSessionUser();
  if (user) {
    redirect("/dashboard");
  }

  const params = await searchParams;
  let initialNotice: string | null = null;
  if (params.reason === "inactive") {
    initialNotice =
      "Sesi dihentikan karena akun Anda dinonaktifkan oleh Administrator.";
  } else if (params.reason === "expired") {
    initialNotice = "Sesi Anda telah berakhir. Silakan login kembali.";
  }

  return (
    <div className="min-h-screen px-4 pt-5 pb-10">
      <header className="sticky top-4 z-10 mx-auto w-full max-w-6xl">
        <div className="w-full rounded-full border border-white/65 bg-white/30 px-8 py-4 text-center shadow-[0_8px_32px_-8px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.75)] backdrop-blur-xl backdrop-saturate-180">
          <span className="text-sm font-semibold tracking-tight text-[#1C1C1E]/85 sm:text-base">
            Sistem Pendukung Keputusan Pemeriksaan Pajak (SAW)
          </span>
        </div>
      </header>

      <main className="mx-auto flex min-h-[calc(100vh-88px)] max-w-5xl flex-col items-center justify-center py-8">
        <LoginForm initialNotice={initialNotice} />
      </main>
    </div>
  );
}
