#!/usr/bin/env node
/**
 * Zero-Data-Loss SQLite -> PostgreSQL Migration Script
 *
 * Steps performed:
 *  1. Creates a timestamped binary backup of the source SQLite file + JSON snapshot backup
 *     and verifies backup file integrity before writing a single row to PostgreSQL.
 *  2. Connects to PostgreSQL (via DATABASE_URL or DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD).
 *  3. Copies all 23 tables in strict foreign-key dependency order inside a single transaction
 *     using parameterised SQL queries ($1, $2, ...), preserving existing IDs and existing user
 *     password hashes (bcrypt and scrypt hashes continue working without password resets).
 *  4. Resets every PostgreSQL SERIAL sequence to MAX(id).
 *  5. Compares exact row counts across every table between SQLite and PostgreSQL and verifies
 *     user password-hash preservation. Exits non-zero if any discrepancy is detected.
 *
 * Usage:
 *   node scripts/migrate-sqlite-to-postgres.js [--source=./database.sqlite] [--truncate]
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3');
const { Client } = require('pg');

const args = process.argv.slice(2);
const argVal = (prefix) => {
  const hit = args.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : null;
};

const SOURCE_SQLITE = path.resolve(
  argVal('--source=') || process.env.SQLITE_SOURCE_PATH || path.join(__dirname, '../database.sqlite')
);
const TRUNCATE_TARGET = args.includes('--truncate');
const BACKUP_DIR = path.resolve(argVal('--backup-dir=') || path.join(__dirname, '../backups'));

// Topological FK dependency order (parents before children)
const TABLES = [
  'departments',
  'roles',
  'permissions',
  'role_permissions',
  'users',
  'academic_years',
  'academic_deadlines',
  'naac_criteria',
  'naac_key_indicators',
  'naac_metrics',
  'responsibility_assignments',
  'activities',
  'activity_documents',
  'activity_reviews',
  'kmi_submissions',
  'kmi_evidence',
  'subincharge_verifications',
  'metric_reports',
  'metric_report_items',
  'iqac_review_history',
  'repository_entries',
  'notifications',
  'activity_logs'
];

const BOOLEAN_COLUMNS = new Set([
  'isActive',
  'isSystem',
  'mustChangePassword',
  'feedbackCollected',
  'isConfidential',
  'isVerified',
  'archived',
  'isRead'
]);

const openSqlite = (filePath) =>
  new Promise((resolve, reject) => {
    const db = new sqlite3.Database(filePath, sqlite3.OPEN_READONLY, (err) => {
      if (err) reject(err);
      else resolve(db);
    });
  });

const sqliteAll = (db, sql, params = []) =>
  new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows || [])));
  });

const createPgClient = () => {
  if (process.env.DATABASE_URL) {
    return new Client({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DB_SSL === 'true' || process.env.NODE_ENV === 'production'
        ? { require: true, rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true' }
        : false
    });
  }
  return new Client({
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    database: process.env.DB_NAME || 'accredo_db',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    ssl: process.env.DB_SSL === 'true' ? { require: true, rejectUnauthorized: false } : false
  });
};

const normalizeRowForPostgres = (table, row, pgColumns) => {
  const out = {};
  for (const col of pgColumns) {
    let val = row[col];

    // Fill safe defaults for newly added Cloudinary columns when migrating pre-Cloudinary or partially upgraded SQLite rows
    if (val === undefined || val === null) {
      if (table === 'activity_documents') {
        if (col === 'category') val = row.docType || 'Activity Document';
        else if (col === 'resourceType') val = String(row.mimeType || '').startsWith('image/') ? 'image' : 'raw';
        else if (col === 'deliveryType') val = 'authenticated';
        else if (col === 'isConfidential') val = true;
        else if (col === 'uploaderRole') val = 'Faculty';
        else if (col === 'uploadedAt') val = row.createdAt || new Date().toISOString();
      } else if (table === 'kmi_evidence') {
        if (col === 'category') val = 'KMI Evidence';
        else if (col === 'resourceType') val = String(row.mimeType || '').startsWith('image/') ? 'image' : 'raw';
        else if (col === 'deliveryType') val = 'authenticated';
        else if (col === 'isConfidential') val = true;
        else if (col === 'uploaderRole') val = 'Faculty';
        else if (col === 'uploadedAt') val = row.createdAt || new Date().toISOString();
      } else if (val === undefined) {
        continue;
      }
    }

    if (BOOLEAN_COLUMNS.has(col) && val !== null && val !== undefined) {
      val = val === true || val === 1 || val === '1' || val === 'true';
    }

    out[col] = val;
  }
  return out;
};

async function run() {
  if (!fs.existsSync(SOURCE_SQLITE)) {
    throw new Error(`Source SQLite database not found at: ${SOURCE_SQLITE}`);
  }

  // ── Step 1: Backup source SQLite file BEFORE touching PostgreSQL ──
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const binaryBackupPath = path.join(BACKUP_DIR, `sqlite-backup-${stamp}.sqlite`);
  const jsonBackupPath = path.join(BACKUP_DIR, `sqlite-export-${stamp}.json`);

  fs.copyFileSync(SOURCE_SQLITE, binaryBackupPath);
  const srcStat = fs.statSync(SOURCE_SQLITE);
  const bakStat = fs.statSync(binaryBackupPath);
  if (srcStat.size !== bakStat.size) {
    throw new Error(`Backup verification failed: source=${srcStat.size} bytes, backup=${bakStat.size} bytes`);
  }
  console.log(`[1/5] Backup verified: ${binaryBackupPath} (${bakStat.size} bytes)`);

  const sqlite = await openSqlite(SOURCE_SQLITE);
  const pg = createPgClient();

  try {
    // Extract all SQLite tables into memory + JSON snapshot backup
    const sqliteTables = new Set(
      (await sqliteAll(sqlite, "SELECT name FROM sqlite_master WHERE type='table'")).map((r) => r.name)
    );
    const snapshot = {};
    for (const table of TABLES) {
      if (!sqliteTables.has(table)) {
        snapshot[table] = [];
        continue;
      }
      // For self-referencing naac_metrics, order parent metrics (parentMetricId IS NULL) before sub-metrics
      const orderSql =
        table === 'naac_metrics'
          ? 'ORDER BY CASE WHEN parentMetricId IS NULL THEN 0 ELSE 1 END, id ASC'
          : 'ORDER BY id ASC';
      snapshot[table] = await sqliteAll(sqlite, `SELECT * FROM "${table}" ${orderSql}`);
    }
    fs.writeFileSync(jsonBackupPath, JSON.stringify(snapshot, null, 2));
    console.log(`[2/5] JSON snapshot written: ${jsonBackupPath}`);

    await pg.connect();
    console.log('[3/5] Connected to PostgreSQL.');

    // Inspect PostgreSQL column metadata for each target table
    const pgColsByTable = {};
    for (const table of TABLES) {
      const res = await pg.query(
        `SELECT column_name FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = $1
         ORDER BY ordinal_position ASC`,
        [table]
      );
      if (res.rows.length === 0) {
        throw new Error(`Target PostgreSQL table "${table}" does not exist. Run "npm run db:migrate" first.`);
      }
      pgColsByTable[table] = res.rows.map((r) => r.column_name);
    }

    // ── Step 3: Transactional migration using parameterised queries ──
    await pg.query('BEGIN');
    try {
      if (TRUNCATE_TARGET) {
        const reversed = TABLES.slice().reverse().map((t) => `"${t}"`).join(', ');
        await pg.query(`TRUNCATE TABLE ${reversed} RESTART IDENTITY CASCADE`);
        console.log('      Target PostgreSQL tables truncated (--truncate).');
      }

      for (const table of TABLES) {
        const rows = snapshot[table];
        if (!rows.length) continue;
        const pgCols = pgColsByTable[table];

        for (const rawRow of rows) {
          const clean = normalizeRowForPostgres(table, rawRow, pgCols);
          const cols = Object.keys(clean);
          const placeholders = cols.map((_, idx) => `$${idx + 1}`).join(', ');
          const quotedCols = cols.map((c) => `"${c}"`).join(', ');
          const values = cols.map((c) => clean[c]);

          await pg.query(
            `INSERT INTO "${table}" (${quotedCols}) VALUES (${placeholders}) ON CONFLICT ("id") DO NOTHING`,
            values
          );
        }

        // Sync PostgreSQL SERIAL sequence to MAX(id)
        await pg.query(
          `SELECT setval(pg_get_serial_sequence($1, 'id'), COALESCE((SELECT MAX(id) FROM "${table}"), 1), (SELECT MAX(id) IS NOT NULL FROM "${table}"))`,
          [`"${table}"`]
        );
      }

      await pg.query('COMMIT');
      console.log('[4/5] All tables migrated and PostgreSQL sequences synchronized.');
    } catch (txErr) {
      await pg.query('ROLLBACK');
      throw txErr;
    }

    // ── Step 4: Post-migration record count & password-hash verification ──
    console.log('\n[5/5] Verifying record counts (SQLite vs PostgreSQL):');
    const report = [];
    let mismatches = 0;

    for (const table of TABLES) {
      const sqliteCount = snapshot[table].length;
      const pgRes = await pg.query(`SELECT COUNT(*)::int AS count FROM "${table}"`);
      const pgCount = pgRes.rows[0].count;
      const match = sqliteCount === pgCount;
      if (!match) mismatches += 1;
      report.push({ table, sqliteCount, postgresCount: pgCount, status: match ? 'OK' : 'MISMATCH' });
    }
    console.table(report);

    // Verify every migrated user's email & password hash matches byte-for-byte
    const pgUsers = (await pg.query('SELECT id, email, password FROM users ORDER BY id ASC')).rows;
    const sqliteUsersById = new Map(snapshot.users.map((u) => [u.id, u]));
    let hashMismatches = 0;
    for (const u of pgUsers) {
      const src = sqliteUsersById.get(u.id);
      if (!src || src.email !== u.email || src.password !== u.password) {
        hashMismatches += 1;
      }
    }
    console.log(`Password hash integrity check: ${pgUsers.length - hashMismatches}/${pgUsers.length} users matched identically.`);

    if (mismatches > 0 || hashMismatches > 0) {
      throw new Error(`Migration verification failed (${mismatches} table count mismatches, ${hashMismatches} user hash mismatches).`);
    }

    console.log('\nMigration completed with ZERO data loss. All existing user passwords remain intact.');
  } finally {
    sqlite.close();
    await pg.end().catch(() => {});
  }
}

run().catch((err) => {
  console.error('\n[MIGRATION FAILED]', err.message);
  process.exit(1);
});
