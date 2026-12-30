import ForbiddenView from "@/components/ForbiddenView";
import SettingsManager from "@/components/SettingsManager";
import { requirePageUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function PengaturanPage() {
  const auth = await requirePageUser("settings:manage");
  if (!auth.authorized) {
    return (
      <ForbiddenView role={auth.user.role} resourceName="Halaman Pengaturan" />
    );
  }

  const db = getDb();
  const rows = db
    .prepare("SELECT key, value FROM app_settings ORDER BY key ASC")
    .all();

  const initialSettings: Record<string, string> = {};
  for (const r of rows) {
    initialSettings[String(r.key)] = String(r.value);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="ios-glass-strong rounded-3xl p-6">
        <h2 className="text-2xl font-bold tracking-tight text-[#1C1C1E]">
          Pengaturan
        </h2>
        <p className="mt-1 text-sm text-[#636366]">
          Kelola informasi aplikasi dan tinjau parameter operasional metode SAW yang berlaku.
        </p>
      </div>

      <SettingsManager initialSettings={initialSettings} />
    </div>
  );
}
