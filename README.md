# ACCREDO: Institutional Quality & Evidence Tracking System

One formal academic portal for NAAC accreditation evidence—from a faculty member's activity or Key Metric Indicator (KMI) submission through HOD and IQAC verification and approval into the Central Repository.

| Role | Landing page | Responsibilities |
|---|---|---|
| **Admin** | `/dashboard` | Users, roles, NAAC framework (criteria -> key indicators -> metrics -> sub-metrics), responsibilities, academic years |
| **Faculty** | `/faculty/dashboard` | Create and submit activities; submit **KMI data + evidence** for assigned metrics; fix and resubmit returned work |
| **HOD** | `/hod/dashboard` | Review department activities; forward to IQAC or return with remarks |
| **IQAC Sub-Incharge** | `/subincharge/dashboard` | Verify activities and KMI submissions; compile metric reports and submit them to the Coordinator |
| **IQAC Coordinator** | `/iqac/dashboard` | Approve activities (files them in the repository); evaluate and finalize metric reports; accreditation coverage reports |
| **Principal** | API (`/api/activities/:id/review`) | Final approval stage for publishing activities |

## Architecture Overview

- **Frontend:** React 18, Vite 6, Tailwind CSS 3, React Router 6 (route-level code splitting with `React.lazy`), Lucide icons, Axios.
- **Backend:** Node.js, Express 4, Sequelize 6 ORM + Sequelize CLI migrations, JWT authentication, native C++ `crypto.scrypt` password hashing (with transparent upgrade for existing bcrypt hashes), `compression`.
- **Database:** **PostgreSQL only** (`pg`), with primary keys, foreign keys, UNIQUE/CHECK constraints, B-tree + functional `LOWER(email)` indexes, case-insensitive `ILIKE` search, and connection pooling.
- **File Storage:** **Cloudinary** signed uploads (`POST /api/files/sign` keeping `CLOUDINARY_API_SECRET` strictly on the server), server-side MIME/extension/magic-byte validation (PDF, JPG/PNG/WEBP, DOCX, XLSX, max 10 MB), authenticated delivery for confidential files, and automatic Cloudinary asset rollback if database persistence fails.

## Quick Setup (Local Development)

Requires Node.js 18+ (20+ recommended) and PostgreSQL 14+.

### 1. Environment Configuration
Copy the example environment files and fill in your credentials (never commit `.env` files):

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Required backend variables in `backend/.env`:
- `DATABASE_URL` (or `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSL`)
- `JWT_SECRET` (strong random 48+ byte secret)
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_FOLDER`

### 2. Run PostgreSQL Migrations
```bash
cd backend
npm install
npm run db:migrate
```

### 3. Migrate Existing SQLite Data (Optional — Zero Data Loss)
If upgrading an existing SQLite deployment (`backend/database.sqlite`), run the migration script after `npm run db:migrate`:

```bash
cd backend
npm run db:migrate:from-sqlite -- --source=./database.sqlite
```

What the script does:
1. Creates a verified binary backup (`backend/backups/sqlite-backup-<timestamp>.sqlite`) and JSON snapshot before touching PostgreSQL.
2. Transfers all 23 tables in foreign-key dependency order inside a single transaction using parameterised queries (`$1, $2, ...`), keeping existing user password hashes intact (both bcrypt and scrypt passwords keep working without resets).
3. Resets all PostgreSQL `SERIAL` sequences to `MAX(id)`.
4. Compares exact row counts across all 23 tables and verifies byte-for-byte user password-hash preservation.

### 4. Start the Application
```bash
# Terminal 1 — Backend (http://localhost:5000)
cd backend && npm start

# Terminal 2 — Frontend (http://localhost:3000)
cd frontend && npm install && npm run dev
```

Or run with Docker Compose (requires `.env` with `DB_PASSWORD`, `JWT_SECRET`, and `CLOUDINARY_*` set):
```bash
docker compose up --build
```

## Testing

Run the full automated PostgreSQL + Cloudinary + E2E verification suite (uses an isolated embedded PostgreSQL instance):

```bash
cd backend
npm run test:postgres
```

Or run individual test suites against a running backend:
```bash
cd backend
npm run test:cloudinary
npm run test:e2e
```

## Production Deployment Checklist

1. **Co-locate backend and PostgreSQL in the same cloud region** (e.g., both in Mumbai `ap-south-1` or Singapore `ap-southeast-1` or Oregon `us-west-2`) to avoid cross-region round-trip latency on login and dashboard queries.
2. **Prevent cold starts:** On Render/Railway free tiers, containers sleep after 15 minutes of inactivity (causing 20–50 s first login delays). Use an always-on tier or schedule a 5-minute keep-alive ping to `GET /api/health`.
3. **Run migrations during build/release (`npm run db:migrate`)** and set `SKIP_STARTUP_SYNC=true` and `SKIP_STARTUP_SEED=true` in production so container restarts open the port in <200 ms.
4. **Configure PostgreSQL pooling:** `DB_POOL_MAX=10`, `DB_POOL_MIN=2`, `DB_SSL=true`.
5. **Keep secrets strictly in environment variables:** `JWT_SECRET`, `DATABASE_URL`, `CLOUDINARY_API_SECRET`, and optional Vercel `SITE_GATE_PASSWORD`.
