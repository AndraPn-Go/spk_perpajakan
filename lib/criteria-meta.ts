export type CriterionCode = "C1" | "C2" | "C3" | "C4" | "C5";
export type CriterionType = "cost" | "benefit";

export interface CriterionMeta {
  code: CriterionCode;
  name: string;
  unit: string;
  defaultType: CriterionType;
  defaultWeight: number;
  interpretation: string;
}

export const OFFICIAL_CRITERIA_META: CriterionMeta[] = [
  {
    code: "C1",
    name: "Kepatuhan pelaporan SPT",
    unit: "%",
    defaultType: "cost",
    defaultWeight: 0.25,
    interpretation:
      "Kepatuhan lebih rendah menghasilkan nilai normalisasi Cost lebih besar sehingga prioritas pemeriksaan lebih tinggi.",
  },
  {
    code: "C2",
    name: "Tax Ratio",
    unit: "%",
    defaultType: "cost",
    defaultWeight: 0.2,
    interpretation:
      "Tax Ratio lebih rendah menghasilkan nilai normalisasi Cost lebih besar sehingga prioritas pemeriksaan lebih tinggi.",
  },
  {
    code: "C3",
    name: "Riwayat pemeriksaan sebelumnya",
    unit: "Temuan",
    defaultType: "benefit",
    defaultWeight: 0.15,
    interpretation:
      "Temuan pemeriksaan sebelumnya lebih banyak menghasilkan prioritas pemeriksaan lebih tinggi.",
  },
  {
    code: "C4",
    name: "Besaran omzet usaha",
    unit: "Rp Miliar",
    defaultType: "benefit",
    defaultWeight: 0.25,
    interpretation:
      "Omzet usaha lebih besar meningkatkan pertimbangan prioritas pemeriksaan.",
  },
  {
    code: "C5",
    name: "Frekuensi keterlambatan pembayaran",
    unit: "Kejadian",
    defaultType: "benefit",
    defaultWeight: 0.15,
    interpretation:
      "Keterlambatan pembayaran lebih sering menghasilkan prioritas pemeriksaan lebih tinggi.",
  },
];

export const WEIGHT_SUM_TOLERANCE = 1e-6;

export interface CriteriaWeightVersion {
  id: number;
  versionNumber: number;
  versionLabel: string;
  effectiveDate: string;
  items: Record<
    CriterionCode,
    {
      type: CriterionType;
      weight: number;
    }
  >;
  totalWeight: number;
  reason: string;
  typeChangeAuthorized: boolean;
  createdByUsername: string | null;
  isActive: boolean;
  createdAt: string;
}
