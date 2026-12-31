/**
 * Full End-to-End Verification against REAL PostgreSQL:
 *  1. Spins up a clean embedded PostgreSQL instance (isolated temp dir).
 *  2. Runs Sequelize CLI migrations (up -> down -> up) to verify schema, FKs, constraints, indexes.
 *  3. Runs scripts/migrate-sqlite-to-postgres.js against the copied original SQLite database,
 *     verifying backup creation, exact row-count parity on all 23 tables, and existing password login.
 *  4. Runs Cloudinary signed upload, validation, DB-failure rollback, and RBAC tests on PostgreSQL.
 *  5. Runs the full 71-check E2E workflow suite (all roles: Admin, Faculty, HOD, Sub-Incharge,
 *     Coordinator, Principal) on a freshly migrated & seeded PostgreSQL database.
 *  6. Captures steady-state login & post-login timings on PostgreSQL.
 */
const fs = require('fs');
const os = require('os');
const net = require('net');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const { performance } = require('perf_hooks');
const EmbeddedPostgres = require('embedded-postgres').default;

const BACKEND_DIR = path.resolve(__dirname, '..');
const PG_USER = 'postgres';
const PG_PASS = 'accredo_test_pg_pass';
const PG_DB_MIGRATED = 'accredo_migrated';
const PG_DB_FRESH = 'accredo_fresh';

const getFreePort = () =>
  new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
    s.on('error', reject);
  });

const pgEnv = (dbName, pgPort, apiPort) => ({
  ...process.env,
  NODE_ENV: 'test',
  PORT: String(apiPort),
  DB_HOST: '127.0.0.1',
  DB_PORT: String(pgPort),
  DB_NAME: dbName,
  DB_USER: PG_USER,
  DB_PASSWORD: PG_PASS,
  DB_SSL: 'false',
  DATABASE_URL: '',
  JWT_SECRET: 'accredo_test_verification_jwt_secret_key',
  CLOUDINARY_MOCK_MODE: 'true'
});

const runNode = (script, args, env) => {
  execFileSync(process.execPath, [script, ...args], {
    cwd: BACKEND_DIR,
    env,
    stdio: 'inherit'
  });
};

const runSequelizeCli = (args, env) => {
  const cli = path.join(BACKEND_DIR, 'node_modules/sequelize-cli/lib/sequelize');
  execFileSync(process.execPath, [cli, ...args], {
    cwd: BACKEND_DIR,
    env,
    stdio: 'inherit'
  });
};

const waitHealth = async (port) => {
  for (let i = 0; i < 120; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/api/health`);
      if (r.ok) return;
    } catch (_) {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Backend server failed to become healthy');
};

(async () => {
  const PG_PORT = await getFreePort();
  const API_PORT = await getFreePort();
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'accredo-pg-'));
  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: PG_USER,
    password: PG_PASS,
    port: PG_PORT,
    persistent: false,
    initdbFlags: ['-E', 'UTF8', '--locale=C']
  });

  console.log(`\n=== 1. Starting real PostgreSQL instance on 127.0.0.1:${PG_PORT} ===`);
  await pg.initialise();
  await pg.start();

  try {
    await pg.createDatabase(PG_DB_MIGRATED);
    await pg.createDatabase(PG_DB_FRESH);
    console.log(`Created PostgreSQL databases: ${PG_DB_MIGRATED}, ${PG_DB_FRESH}`);

    // ── 2. Verify Migrations (up -> undo -> up) ──
    console.log('\n=== 2. Running Sequelize PostgreSQL Migrations (up -> undo -> up) ===');
    const migratedEnv = pgEnv(PG_DB_MIGRATED, PG_PORT, API_PORT);
    runSequelizeCli(['db:migrate'], migratedEnv);
    runSequelizeCli(['db:migrate:undo'], migratedEnv);
    runSequelizeCli(['db:migrate'], migratedEnv);
    runSequelizeCli(['db:migrate:status'], migratedEnv);

    // ── 3. Test SQLite -> PostgreSQL Zero-Loss Data Migration Script ──
    console.log('\n=== 3. Running SQLite -> PostgreSQL Data Migration Script ===');
    // Use the untouched original database.sqlite copied into our working directory
    runNode('scripts/migrate-sqlite-to-postgres.js', ['--source=./database.sqlite', '--truncate'], migratedEnv);

    // Verify existing migrated users can log in against PostgreSQL with their existing passwords
    console.log('\n=== 4. Verifying Migrated Users Login & Benchmark on PostgreSQL ===');
    const srvMigrated = spawn(process.execPath, ['src/server.js'], {
      cwd: BACKEND_DIR,
      env: { ...migratedEnv, SKIP_STARTUP_SYNC: 'true', SKIP_STARTUP_SEED: 'true' },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    srvMigrated.stdout.on('data', (d) => process.stdout.write('[pg-srv] ' + d));
    srvMigrated.stderr.on('data', (d) => process.stderr.write('[pg-err] ' + d));

    try {
      const tBoot = performance.now();
      await waitHealth(API_PORT);
      console.log(`PostgreSQL server cold start (migrations pre-applied): ${(performance.now() - tBoot).toFixed(1)} ms`);

      const API = `http://127.0.0.1:${API_PORT}/api`;
      const accounts = [
        { role: 'Admin', email: 'admin@accredo.edu', password: 'Admin@123', dash: '/dashboard/overview' },
        { role: 'Faculty', email: 'p.sharma@accredo.edu', password: 'Faculty@123', dash: '/activities/dashboard' },
        { role: 'HOD', email: 'hod.cse@accredo.edu', password: 'Faculty@123', dash: '/hod/dashboard' },
        { role: 'IQAC Sub-Incharge', email: 'iqac.sub@accredo.edu', password: 'Faculty@123', dash: '/subincharge/dashboard' },
        { role: 'IQAC Coordinator', email: 'iqac.coord@accredo.edu', password: 'Faculty@123', dash: '/iqac/dashboard' },
        { role: 'Principal', email: 'principal@accredo.edu', password: 'Faculty@123', dash: null }
      ];

      // First pass verifies existing migrated password hashes work (and triggers transparent scrypt upgrade if bcrypt)
      for (const a of accounts) {
        const res = await fetch(`${API}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: a.email, password: a.password })
        });
        const j = await res.json();
        if (res.status !== 200 || !j.token) {
          throw new Error(`Migrated user login FAILED for ${a.role} (${a.email}): ${res.status} ${JSON.stringify(j)}`);
        }
        console.log(`  ✓ Migrated ${a.role} (${a.email}) logged in cleanly on PostgreSQL`);
      }

      // Brief pause so background scrypt rehash completes before steady-state benchmark
      await new Promise((r) => setTimeout(r, 400));

      // Steady-state timing benchmark on PostgreSQL (3 runs each)
      const bench = [];
      for (const a of accounts.filter((x) => x.dash)) {
        let loginMs = 0, meMs = 0, dashMs = 0, notifMs = 0;
        for (let i = 0; i < 3; i++) {
          let t0 = performance.now();
          const lr = await fetch(`${API}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: a.email, password: a.password })
          });
          const lj = await lr.json();
          loginMs += performance.now() - t0;

          t0 = performance.now();
          await fetch(`${API}/auth/me`, { headers: { Authorization: `Bearer ${lj.token}` } });
          meMs += performance.now() - t0;

          t0 = performance.now();
          const dr = await fetch(`${API}${a.dash}`, { headers: { Authorization: `Bearer ${lj.token}` } });
          if (dr.status !== 200) throw new Error(`Dashboard ${a.dash} returned ${dr.status}`);
          dashMs += performance.now() - t0;

          t0 = performance.now();
          await fetch(`${API}/notifications/summary`, { headers: { Authorization: `Bearer ${lj.token}` } });
          notifMs += performance.now() - t0;
        }
        bench.push({
          Role: a.role,
          'Login (ms)': +(loginMs / 3).toFixed(1),
          '/auth/me (ms)': +(meMs / 3).toFixed(1),
          'Dashboard (ms)': +(dashMs / 3).toFixed(1),
          'Notif (ms)': +(notifMs / 3).toFixed(1),
          'Total Post-Login (ms)': +((loginMs + meMs + dashMs + notifMs) / 3).toFixed(1)
        });
      }
      console.log('\n=== PostgreSQL Steady-State Login & Dashboard Timings (avg 3 runs) ===');
      console.table(bench);

      // Verify case-insensitive PostgreSQL search (Op.iLike)
      const adminLogin = await (await fetch(`${API}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'ADMIN@ACCREDO.EDU', password: 'Admin@123' })
      })).json();
      const searchRes = await (await fetch(`${API}/users?search=arvind`, {
        headers: { Authorization: `Bearer ${adminLogin.token}` }
      })).json();
      if (!searchRes.users?.some((u) => /Arvind/i.test(u.fullName))) {
        throw new Error('Case-insensitive PostgreSQL search (Op.iLike) failed!');
      }
      console.log('  ✓ Case-insensitive PostgreSQL search (Op.iLike) & case-insensitive email login verified');
    } finally {
      srvMigrated.kill();
    }

    // ── 5. Run Cloudinary Storage Integration Suite against PostgreSQL ──
    console.log('\n=== 5. Running Cloudinary Storage Suite (27 checks) against PostgreSQL ===');
    runNode('tests/test-cloudinary.js', [], migratedEnv);

    // ── 6. Run Full 71-Check E2E Workflow Suite against Fresh Migrated PostgreSQL ──
    console.log('\n=== 6. Running Full E2E Workflow Suite (71 checks, all roles) against PostgreSQL ===');
    const freshEnv = pgEnv(PG_DB_FRESH, PG_PORT, API_PORT);
    runSequelizeCli(['db:migrate'], freshEnv);

    const srvFresh = spawn(process.execPath, ['src/server.js'], {
      cwd: BACKEND_DIR,
      env: { ...freshEnv, SKIP_STARTUP_SYNC: 'true', SKIP_STARTUP_SEED: 'false' },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    srvFresh.stdout.on('data', (d) => process.stdout.write('[pg-e2e] ' + d));
    srvFresh.stderr.on('data', (d) => process.stderr.write('[pg-e2e-err] ' + d));

    try {
      await waitHealth(API_PORT);
      runNode('tests/e2e.js', [], { ...freshEnv, API: `http://127.0.0.1:${API_PORT}/api` });
    } finally {
      srvFresh.kill();
    }

    console.log('\nALL POSTGRESQL + CLOUDINARY + LOGIN + WORKFLOW VERIFICATIONS PASSED!');
  } finally {
    await pg.stop().catch(() => {});
    try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch (_) {}
  }
})().catch((err) => {
  console.error('\n[POSTGRES VERIFICATION FAILED]', err);
  process.exit(1);
});
