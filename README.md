# ACCREDO: Institutional Quality & Evidence Tracking System

One application for NAAC accreditation evidence, from a faculty member's activity or metric
data through IQAC verification and approval into a central repository.

| Role | Landing page | What they do |
|---|---|---|
| **Admin** | `/dashboard` | Users, roles, NAAC framework (criteria → key indicators → metrics → sub-metrics), responsibilities, academic years |
| **Faculty** | `/faculty/dashboard` | Create and submit activities; submit **KMI data + evidence** for assigned metrics; fix and resubmit anything returned |
| **HOD** | `/hod/dashboard` | Review department activities; forward to IQAC or return with remarks |
| **IQAC Sub-Incharge** | `/subincharge/dashboard` | Verify activities; verify KMI submissions; compile metric reports and send them to the Coordinator |
| **IQAC Coordinator** | `/iqac/dashboard` | Approve activities (files them in the repository); evaluate and finalize metric reports; accreditation coverage reports |

## The two evidence flows

```
ACTIVITIES     Faculty ─▶ HOD ─▶ IQAC Sub-Incharge ─▶ IQAC Coordinator ─▶ Principal ─▶ Published
                (any stage can return the activity one step back, with remarks)
                                                       └─ approval files it in the Central Repository,
                                                          indexed by Criterion → Key Indicator → Metric

KMI DATA       Faculty KMI in-charge ─▶ Sub-Incharge verifies each sub-metric (or requests a correction)
                                    ─▶ Sub-Incharge compiles a metric report ─▶ Coordinator evaluates
                                    ─▶ Accepted: finalized into the repository / Returned: back with suggestions
```

Both IQAC roles review the **same activity records**, each at their own stage. Either can map an
activity to the NAAC framework; the Coordinator cannot approve until the mapping is complete.

## Run it

Requires Node.js 18+ (20 recommended).

```bash
# 1. backend  (http://localhost:5000)
cd backend && npm install && npm start

# 2. frontend (http://localhost:3000)   — in a second terminal
cd frontend && npm install && npm run dev
```

Or use `start-system.bat` / `start-system.ps1` on Windows, or `docker compose up --build`
(PostgreSQL + nginx; uploaded files persist in the `uploads_data` volume).

The first start creates the database and seeds the NAAC framework plus sample data.

### Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | `admin@accredo.edu` | `Admin@123` |
| Faculty | `p.sharma@accredo.edu` (also `s.menon@`, `k.patel@`, `a.deshmukh@`) | `Faculty@123` |
| HOD | `hod.cse@accredo.edu` | `Faculty@123` |
| IQAC Sub-Incharge | `iqac.sub@accredo.edu` | `Faculty@123` |
| IQAC Coordinator | `iqac.coord@accredo.edu` | `Faculty@123` |
| Principal | `principal@accredo.edu` | `Faculty@123` (no screens yet, see below) |

Good path to try: sign in as **s.menon** (a KMI is waiting for correction) → resubmit it → sign in
as **iqac.sub** to verify it → compile and submit a report → **iqac.coord** to evaluate it.

## Configuration (`backend/.env`)

| Variable | Purpose |
|---|---|
| `DB_DIALECT` | `sqlite` (default, file `backend/database.sqlite`) or `postgres` (+ `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, or `DATABASE_URL`) |
| `JWT_SECRET` | **Change this** for any real deployment |
| `SEED_DEMO_DATA=false` | Skip sample users/activities/KMI data. The NAAC framework is always created |
| `UPLOADS_DIR` | Where uploaded documents and evidence are stored (default `backend/uploads`) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Override the default admin; `npm run reset-admin` restores it |

**Upgrading an existing database** from the earlier Faculty/HOD build: just start the new server on
it. Missing columns are added and the new tables are created; existing users and activities are
untouched. Use `SEED_DEMO_DATA=false` if it holds real data.

## Tests

With a **fresh** database and the backend running:

```bash
cd backend
node tests/verify-api.js                 # original Admin/Faculty/HOD API checks
node tests/e2e.js                        # all five roles, access control, both evidence flows (71 checks)
```

Browser tests (need the frontend dev server on :3000 and `pip install playwright && playwright install chromium`):
`python3 tests/ui_smoke.py` (every screen, all roles) · `ui_flow.py` (file upload, evidence viewer, gated
checklist) · `ui_admin.py` (Admin sub-metrics). The flow tests change data, so reset the database between runs.

## What changed when the modules were merged

- **One auth system.** The IQAC module's role-switch endpoint and "Demo Role Switcher" were removed: the
  endpoint issued a valid token for *any* role (including Admin) without a password.
- **IQAC activity review uses the real workflow** instead of the IQAC module's parallel `ActivityReport` tables.
- **Faculty → Sub-Incharge KMI hand-off** (new): neither module had the faculty-side screen. It supports
  real file uploads (PDF, Word, Excel, JPG/PNG), and a submission needs an assigned KMI responsibility.
- **Real evidence viewer.** The modules' viewer displayed made-up "verification digest" text; files are now
  fetched through the authenticated API and shown (or downloaded) for real.
- **Sub-metrics** such as `3.3.1(a)` are first-class: Admin can create them, faculty submit KMI data against them.
- **Dashboards show real numbers.** Placeholder fallbacks (e.g. "2 / 37") were removed.
- **The evaluation checklist is enforced:** it starts unticked and every item is required to accept a metric report.
- **NAAC data matched by title.** The IQAC seed numbered some Criterion 3 indicators differently from the
  base framework; metrics are filed under the matching indicator (and renumbered), not the matching number.

## Known limitations

- **No Principal screens.** The last approval stage exists in the API (and a Principal can approve or return
  via `POST /api/activities/:id/review`), but there is no Principal UI, so approved activities wait at
  "Pending Principal Approval".
- **PostgreSQL is untested** in this merge; all verification ran on SQLite. The code uses portable Sequelize
  calls only, but run `tests/e2e.js` against your Postgres before relying on it. Text search is
  case-sensitive on PostgreSQL.
- The Coordinator has no read-only KMI inbox (the IQAC module's shared screen was Sub-Incharge work);
  the Coordinator sees each KMI's data and evidence inside the metric report instead.
- `docker-compose.yml` and the demo accounts ship with placeholder secrets and passwords. Change them before
  exposing this to anyone.
- Uploads are stored on local disk (`UPLOADS_DIR`), not object storage.

## Layout

```
backend/src
  controllers/ routes/        activity, HOD, Admin (existing) + kmi, subincharge, iqac (new)
  services/
    workflowService.js        the stage engine (forward/return) shared by HOD, IQAC and Principal
    kmiService.js             faculty KMI submissions + evidence
    subInchargeService.js     verify / compile / metric reports
    iqacService.js            activity queues, NAAC mapping, evaluation, repository, dashboard
    repositoryService.js      Central Repository entries
  seeders/                    base seed, workflow demo, IQAC framework + KMI demo
frontend/src/pages
  faculty/ hod/ (existing; faculty gained KMI pages)   subincharge/   iqac/
```
