export const FOLLOW_UP_STATUSES = [
  "dalam_penelaahan",
  "direkomendasikan_pemeriksaan",
  "ditunda_observasi",
  "selesai_ditindaklanjuti",
] as const;

export const FOLLOW_UP_STATUS_LABELS: Record<string, string> = {
  belum_direview: "Belum Direview",
  dalam_penelaahan: "Dalam Penelaahan",
  direkomendasikan_pemeriksaan: "Direkomendasikan Pemeriksaan",
  ditunda_observasi: "Ditunda / Observasi Lanjutan",
  selesai_ditindaklanjuti: "Selesai Ditindaklanjuti",
};
