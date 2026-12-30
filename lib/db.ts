import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { hashPassword } from "@/lib/password";
import type { Role } from "@/lib/roles";

declare global {
  var __taxDssDb: DatabaseSync | undefined;
}

function getDbPath(): string {
  return process.env.TAX_DSS_DB_PATH ?? path.join(process.cwd(), "data", "tax_dss.db");
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'petugas', 'reviewer')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor_username TEXT,
      actor_role TEXT,
      action_type TEXT NOT NULL,
      target_entity TEXT NOT NULL,
      target_id TEXT,
      detail_json TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS assessment_periods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      year INTEGER NOT NULL UNIQUE,
      label TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS taxpayers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kode_wp TEXT NOT NULL UNIQUE,
      nama_perusahaan TEXT NOT NULL,
      jenis_usaha TEXT NOT NULL,
      is_archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS taxpayer_scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      taxpayer_id INTEGER NOT NULL REFERENCES taxpayers(id) ON DELETE CASCADE,
      period_id INTEGER NOT NULL REFERENCES assessment_periods(id) ON DELETE CASCADE,
      c1_kepatuhan_spt REAL,
      c2_tax_ratio REAL,
      c3_riwayat_pemeriksaan INTEGER,
      c4_omzet_usaha REAL,
      c5_keterlambatan_bayar INTEGER,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(taxpayer_id, period_id)
    );

    CREATE INDEX IF NOT EXISTS idx_taxpayer_scores_period ON taxpayer_scores(period_id);

    CREATE TABLE IF NOT EXISTS criteria_weight_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      version_number INTEGER NOT NULL UNIQUE,
      version_label TEXT NOT NULL,
      effective_date TEXT NOT NULL,
      c1_type TEXT NOT NULL CHECK (c1_type IN ('cost', 'benefit')),
      c1_weight REAL NOT NULL,
      c2_type TEXT NOT NULL CHECK (c2_type IN ('cost', 'benefit')),
      c2_weight REAL NOT NULL,
      c3_type TEXT NOT NULL CHECK (c3_type IN ('cost', 'benefit')),
      c3_weight REAL NOT NULL,
      c4_type TEXT NOT NULL CHECK (c4_type IN ('cost', 'benefit')),
      c4_weight REAL NOT NULL,
      c5_type TEXT NOT NULL CHECK (c5_type IN ('cost', 'benefit')),
      c5_weight REAL NOT NULL,
      reason TEXT NOT NULL,
      type_change_authorized INTEGER NOT NULL DEFAULT 0,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS saw_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_code TEXT NOT NULL UNIQUE,
      period_id INTEGER NOT NULL REFERENCES assessment_periods(id),
      period_year_snapshot INTEGER NOT NULL,
      period_label_snapshot TEXT NOT NULL,
      weight_version_id INTEGER NOT NULL REFERENCES criteria_weight_versions(id),
      weight_version_label_snapshot TEXT NOT NULL,
      criteria_snapshot_json TEXT NOT NULL,
      alternatives_count INTEGER NOT NULL,
      has_ties INTEGER NOT NULL DEFAULT 0,
      executed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      executed_by_username TEXT NOT NULL,
      executed_by_name TEXT NOT NULL,
      notes TEXT,
      review_status TEXT NOT NULL DEFAULT 'belum_direview',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS saw_run_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      saw_run_id INTEGER NOT NULL REFERENCES saw_runs(id) ON DELETE CASCADE,
      taxpayer_id INTEGER REFERENCES taxpayers(id) ON DELETE SET NULL,
      kode_wp_snapshot TEXT NOT NULL,
      nama_perusahaan_snapshot TEXT NOT NULL,
      jenis_usaha_snapshot TEXT NOT NULL,
      raw_c1 REAL NOT NULL,
      raw_c2 REAL NOT NULL,
      raw_c3 INTEGER NOT NULL,
      raw_c4 REAL NOT NULL,
      raw_c5 INTEGER NOT NULL,
      norm_c1 REAL NOT NULL,
      norm_c2 REAL NOT NULL,
      norm_c3 REAL NOT NULL,
      norm_c4 REAL NOT NULL,
      norm_c5 REAL NOT NULL,
      contrib_c1 REAL NOT NULL,
      contrib_c2 REAL NOT NULL,
      contrib_c3 REAL NOT NULL,
      contrib_c4 REAL NOT NULL,
      contrib_c5 REAL NOT NULL,
      preference_value REAL NOT NULL,
      rank INTEGER NOT NULL,
      is_tied INTEGER NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_saw_run_items_run ON saw_run_items(saw_run_id);

    CREATE TABLE IF NOT EXISTS saw_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      saw_run_id INTEGER NOT NULL REFERENCES saw_runs(id) ON DELETE CASCADE,
      saw_run_item_id INTEGER REFERENCES saw_run_items(id) ON DELETE CASCADE,
      reviewer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      reviewer_username TEXT NOT NULL,
      reviewer_name TEXT NOT NULL,
      follow_up_status TEXT NOT NULL,
      evaluation_note TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_saw_reviews_run ON saw_reviews(saw_run_id);
  `);
}

function seedInitialData(db: DatabaseSync): void {
  const row = db.prepare("SELECT COUNT(*) AS count FROM users").get() as
    | { count: number }
    | undefined;

  if (!row || Number(row.count) === 0) {
    const now = new Date().toISOString();
    const insertUser = db.prepare(`
      INSERT INTO users (username, full_name, password_hash, role, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const defaultUsers: Array<{
      username: string;
      fullName: string;
      password: string;
      role: Role;
    }> = [
      {
        username: "admin",
        fullName: "Administrator Sistem",
        password: "Admin123!",
        role: "admin",
      },
      {
        username: "petugas",
        fullName: "Petugas Pemeriksa Pajak",
        password: "Petugas123!",
        role: "petugas",
      },
      {
        username: "reviewer",
        fullName: "Kepala Seksi Pemeriksaan",
        password: "Reviewer123!",
        role: "reviewer",
      },
    ];

    for (const user of defaultUsers) {
      insertUser.run(
        user.username,
        user.fullName,
        hashPassword(user.password),
        user.role,
        1,
        now,
        now,
      );
    }

    db.prepare(`
      INSERT INTO audit_logs (actor_id, actor_username, actor_role, action_type, target_entity, target_id, detail_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      null,
      "system",
      "system",
      "SYSTEM_SEED",
      "users",
      "initial",
      JSON.stringify({ message: "Inisialisasi akun internal default (admin, petugas, reviewer)" }),
      now,
    );
  }

  const settingRow = db.prepare("SELECT COUNT(*) AS count FROM app_settings").get() as
    | { count: number }
    | undefined;

  if (!settingRow || Number(settingRow.count) === 0) {
    const now = new Date().toISOString();
    const insertSetting = db.prepare(
      "INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)",
    );
    insertSetting.run("app_name", "TAX DSS", now);
    insertSetting.run("app_subtitle", "Tax Audit Decision Support System", now);
    insertSetting.run("omzet_unit", "Rp Miliar", now);
    insertSetting.run("priority_category_mode", "rank_only", now);
  }

  const periodRow = db
    .prepare("SELECT COUNT(*) AS count FROM assessment_periods")
    .get() as { count: number } | undefined;

  if (!periodRow || Number(periodRow.count) === 0) {
    const now = new Date().toISOString();
    const insertPeriod = db.prepare(
      "INSERT INTO assessment_periods (year, label, is_active, created_at) VALUES (?, ?, ?, ?)",
    );
    insertPeriod.run(2024, "Tahun Pajak 2024", 1, now);
    insertPeriod.run(2025, "Tahun Pajak 2025", 1, now);
    insertPeriod.run(2026, "Tahun Pajak 2026", 1, now);
  }

  const wpRow = db.prepare("SELECT COUNT(*) AS count FROM taxpayers").get() as
    | { count: number }
    | undefined;

  if (!wpRow || Number(wpRow.count) === 0) {
    const now = new Date().toISOString();
    const period2025 = db
      .prepare("SELECT id FROM assessment_periods WHERE year = 2025")
      .get() as { id: number } | undefined;

    const insertWp = db.prepare(`
      INSERT INTO taxpayers (kode_wp, nama_perusahaan, jenis_usaha, is_archived, created_at, updated_at)
      VALUES (?, ?, ?, 0, ?, ?)
    `);
    const insertScore = db.prepare(`
      INSERT INTO taxpayer_scores (
        taxpayer_id, period_id, c1_kepatuhan_spt, c2_tax_ratio, c3_riwayat_pemeriksaan,
        c4_omzet_usaha, c5_keterlambatan_bayar, updated_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)
    `);

    const illustrativeDataset = [
      {
        kode: "A1",
        nama: "PT Maju Sejahtera",
        jenis: "Perdagangan Umum",
        c1: 75,
        c2: 8,
        c3: 5,
        c4: 50,
        c5: 6,
      },
      {
        kode: "A2",
        nama: "CV Berkah Mandiri",
        jenis: "Jasa Konstruksi",
        c1: 90,
        c2: 15,
        c3: 2,
        c4: 30,
        c5: 2,
      },
      {
        kode: "A3",
        nama: "PT Sumber Makmur",
        jenis: "Manufaktur Industri",
        c1: 60,
        c2: 5,
        c3: 8,
        c4: 80,
        c5: 9,
      },
      {
        kode: "A4",
        nama: "PT Citra Abadi",
        jenis: "Distribusi & Logistik",
        c1: 85,
        c2: 12,
        c3: 3,
        c4: 45,
        c5: 4,
      },
      {
        kode: "A5",
        nama: "CV Karya Utama",
        jenis: "Teknologi & Jasa",
        c1: 70,
        c2: 7,
        c3: 6,
        c4: 65,
        c5: 7,
      },
    ];

    for (const item of illustrativeDataset) {
      const res = insertWp.run(item.kode, item.nama, item.jenis, now, now);
      if (period2025) {
        insertScore.run(
          Number(res.lastInsertRowid),
          Number(period2025.id),
          item.c1,
          item.c2,
          item.c3,
          item.c4,
          item.c5,
          now,
        );
      }
    }
  }

  const weightRow = db
    .prepare("SELECT COUNT(*) AS count FROM criteria_weight_versions")
    .get() as { count: number } | undefined;

  if (!weightRow || Number(weightRow.count) === 0) {
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO criteria_weight_versions (
        version_number, version_label, effective_date,
        c1_type, c1_weight,
        c2_type, c2_weight,
        c3_type, c3_weight,
        c4_type, c4_weight,
        c5_type, c5_weight,
        reason, type_change_authorized, created_by, is_active, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 1, ?)
    `).run(
      1,
      "v1.0 (Konfigurasi Resmi Penelitian)",
      now.slice(0, 10),
      "cost",
      0.25,
      "cost",
      0.2,
      "benefit",
      0.15,
      "benefit",
      0.25,
      "benefit",
      0.15,
      "Konfigurasi awal sesuai tabel resmi penelitian (Bagian 5.1).",
      0,
      now,
    );
  }
}

export function getDb(): DatabaseSync {
  if (!globalThis.__taxDssDb) {
    const dbPath = getDbPath();
    if (dbPath !== ":memory:") {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    const db = new DatabaseSync(dbPath);
    initSchema(db);
    seedInitialData(db);
    globalThis.__taxDssDb = db;
  }
  return globalThis.__taxDssDb;
}

export interface AuditLogInput {
  actorId: number | null;
  actorUsername: string | null;
  actorRole: string | null;
  actionType: string;
  targetEntity: string;
  targetId?: string | number | null;
  detail?: Record<string, unknown>;
}

export function writeAuditLog(input: AuditLogInput): void {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO audit_logs (
      actor_id, actor_username, actor_role, action_type, target_entity, target_id, detail_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    input.actorId,
    input.actorUsername,
    input.actorRole,
    input.actionType,
    input.targetEntity,
    input.targetId !== undefined && input.targetId !== null ? String(input.targetId) : null,
    input.detail ? JSON.stringify(input.detail) : null,
    now,
  );
}
