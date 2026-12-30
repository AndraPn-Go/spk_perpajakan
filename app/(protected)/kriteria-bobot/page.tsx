import CriteriaManager from "@/components/CriteriaManager";
import ForbiddenView from "@/components/ForbiddenView";
import { requirePageUser } from "@/lib/auth";
import {
  getActiveCriteriaVersion,
  listCriteriaVersions,
  OFFICIAL_CRITERIA_META,
} from "@/lib/criteria";
import { hasPermission } from "@/lib/roles";

export const dynamic = "force-dynamic";

export default async function KriteriaBobotPage() {
  const auth = await requirePageUser("kriteria:view");
  if (!auth.authorized) {
    return (
      <ForbiddenView
        role={auth.user.role}
        resourceName="Halaman Kriteria & Bobot"
      />
    );
  }

  const activeVersion = getActiveCriteriaVersion();
  const versions = listCriteriaVersions();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="ios-glass-strong rounded-3xl p-6">
        <h2 className="text-2xl font-bold tracking-tight text-[#1C1C1E]">
          Kriteria & Bobot
        </h2>
        <p className="mt-1 text-sm text-[#636366]">
          Lima kriteria resmi metode Simple Additive Weighting (SAW) beserta tipe Cost/Benefit dan konfigurasi bobot berversi.
        </p>
      </div>

      <CriteriaManager
        criteriaMeta={OFFICIAL_CRITERIA_META}
        initialActive={activeVersion}
        initialVersions={versions}
        canEdit={hasPermission(auth.user.role, "kriteria:write")}
      />
    </div>
  );
}
