# OA Office Company Website

Modern financial dashboard with OCR-assisted document parsing and payment matching.  
Includes Node.js REST API, Admin React app, Customer React app, and a public Thai Tax & Law site.  
**Mobile-first · Minimal · Fast · Secure**

> ⚠️ **Security:** Never commit real secrets (API keys/tokens/passwords). Use `.env.example` → `.env` and rotate keys regularly.

---

## 🔎 Quick Nav
- Open each section below (click to expand). มีเวอร์ชันไทยสรุปในแต่ละส่วน

---

<details>
<summary><strong>1) Access Repository (Source Code)</strong></summary>

**EN**  
- **Git URL:** `https://github.com/OrAnongAccount/WebsiteCompany.git`  
- **Branches:** `main` (protected release), `dev` (integration), `feature/*` (tasks)  
- **Permissions:** Maintainer (release/secrets), Developer (PR), Reporter (read-only)

**TH**  
- **ลิงก์โค้ด:** `https://github.com/OrAnongAccount/WebsiteCompany.git` · หลัก `main` / `dev` / `feature/*`  
- สิทธิ์: Maintainer/Developer/Reporter ตามหน้าที่
</details>

---

<details>
<summary><strong>2) Tech Stack, Libraries, Services</strong></summary>

### 🌐 Frontend (React Apps)
- **Framework/UI**: React 18, React Router, React-Bootstrap, Bootstrap 5, Chakra UI, Styled-Components  
- **UX/UI**: Framer Motion, Animate.css, SweetAlert2, React Hot Toast, React Icons, Bootstrap Icons  
- **Forms & Inputs**: React Select, React Dropzone, React Window, React Paginate  
- **Data & Utils**: Axios, Fuse.js (search), i18next + react-i18next (multi-language), Day.js  
- **Charts/Reports**: Chart.js, React-Chartjs-2, Recharts  
- **Docs/Export**: ExcelJS, xlsx, html2pdf.js, File Saver, Thai-Baht-Text  
- **Specialized**: Face-api.js (image/face detect), Promptpay-QR, QRCode-terminal  
- **Testing**: React Testing Library, Jest DOM, User Event  

### ⚙️ Backend (Node.js API)
- **Core**: Node.js (Express 5), Socket.IO (JWT-aware), Morgan (logging), Cors  
- **Auth/Security**: Bcrypt, JSON Web Token (JWT), dotenv  
- **File/OCR**: Multer, Tesseract.js, pdf-lib, pdf-parse, pdf-poppler, pdf2pic, Sharp  
- **Database**: MySQL2  
- **Scheduler/Jobs**: Node-cron  
- **Mail**: Nodemailer  
- **AI/LLM APIs**: OpenAI SDK, Google Generative AI SDK  
- **Export/Reports**: ExcelJS, xlsx, Puppeteer (PDF render)  
- **Utils**: Qrcode, Path, Fontkit, Moment-timezone  

### 🗄️ Database & Admin
- **MySQL 5.7** (containerized with persistent volume)  
- **phpMyAdmin** (for DB admin)  

### 🛠️ Infrastructure
- **Docker Compose** (multi-service orchestration: backend, frontends, MySQL, phpMyAdmin)  
- **Reverse Proxy**: Caddy or Nginx (for HTTPS, domain routing, TLS, gzip/brotli)  
- **Timezone**: `Asia/Bangkok`  

### 📡 Optional Integrations
- **LINE Messaging API** (push/webhook, LINE OA integration)  
- **External AI APIs** (OpenAI, Google Gemini)  

</details>


---

<details>
<summary><strong>3) Configuration Files (.env.example, Docker Compose, Makefile)</strong></summary>

### Backend — `financial-api/.env.example`
```env
PORT=3000
NODE_ENV=development
TZ=Asia/Bangkok
CORS_ORIGIN=http://localhost:3001,http://localhost:3002,http://localhost:3003

DB_HOST=mysql
DB_PORT=3306
DB_USER=admin
DB_PASSWORD=oa022769968
DB_NAME=officedatabase

JWT_SECRET=oa022769968

# Optional
EMAIL_USER=
EMAIL_PASS=
OPENAI_API_KEY=
GEMINI_API_KEY=
IAPP_API_KEY=
LINE_CHANNEL_ACCESS_TOKEN=
LINE_CHANNEL_SECRET=
BASE_URL=http://localhost:3000
API_BASE_URL=http://localhost:3000/api
TIMESHEET_BASE_URL=http://localhost:3000/api
CRON_BEARER=
REMINDER_HMAC_SECRET=
```

### Admin — `Frontend/.env.example`
```env
REACT_APP_API_URL=http://localhost:3000
REACT_APP_BILLING_BASE_URL=http://localhost:3000
PORT=3001
```

### oaaudit.com — `FrontendCustomer/.env.example`
```env
REACT_APP_API_URL=http://localhost:3000
PORT=3002
```

### ttlthailaw.com— `FrontendThaiTax-Law/.env.example`
```env
REACT_APP_API_URL=http://localhost:3000
PORT=3003
```

> Only `REACT_APP_*` is exposed to the browser.

### Makefile (optional)
```makefile
up:
\tdocker compose up -d --build
down:
\tdocker compose down
logs:
\tdocker compose logs -f backend
migrate:
\tdocker compose exec backend npm run db:migrate
seed:
\tdocker compose exec backend npm run db:seed
```

### `.gitignore`
```gitignore
# Node modules
**/node_modules/

# Env
**/.env

# Build files
**/build/
**/dist/

# Uploads, logs
**/uploads/
*.log

# Output data
*.json
!package.json
!package-lock.json
financial-api/logs.txt
*.xlsx
*.txt

```
</details>

---

<details>
<summary><strong>4) Installation & Deployment (All Envs)</strong></summary>

### Development (Docker)
```bash
cp financial-api/.env.example financial-api/.env
cp Frontend/.env.example Frontend/.env
cp FrontendCustomer/.env.example FrontendCustomer/.env
cp FrontendThaiTax-Law/.env.example FrontendThaiTax-Law/.env
docker compose build
docker compose up -d
```

**Services**
| Service | Port | URL |
|---|---:|---|
| Backend API | 3000 | http://localhost:3000 |
| Admin | 3001 | http://localhost:3001 |
| Customer | 3002 | http://localhost:3002 |
| Thai Tax & Law | 3003 | http://localhost:3003 |
| phpMyAdmin | 8080 | http://localhost:8080 |

> In Docker, connect DB via host **`mysql`** (service name), not `localhost`.

### Local (no Docker)
```bash
cd financial-api && cp .env.example .env && npm i && nodemon index.js
cd ../Frontend && cp .env.example .env && npm i && npm start
```

### Staging
- Set domains & secrets (Secret Manager/env)  
- CI build & push tagged images  
- Server: `docker compose pull && docker compose up -d` then `docker compose exec backend npm run db:migrate`  
- Verify `/healthz` + UIs

### Production
- Versioned images (e.g. `oaoffice/backend:vX.Y.Z`)  
- Pull, run, migrate, health checks  
- Daily encrypted DB backups & tested restore  
- Rollback plan (previous compose & migration rollback)
</details>

---

<details>
<summary><strong>5) Developer Guide & Project Guidelines</strong></summary>

- **Branching:** `main` (release), `dev` (integration), `feature/<scope>`  
- **Commits:** Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`)  
- **Code Style:** ESLint + Prettier (format on save)  
- **PR Rules:** build/lint/tests pass · screenshots for UI changes · docs updated  
- **Backend Layout:** `financial-api/src/{routes,controllers,services,models,middlewares,utils}`  
- **Frontend Layout:** `src/{pages,components,services,store,hooks}`  
- **Testing:** jest/vitest (unit/integration), Playwright (E2E optional)
</details>

---

<details>
# API Documentation

> **Env shortcuts used in this doc**  
> `API_BASE_URL` = `http://localhost:3000/api`  
> `AUTH_HEADER`  = `Authorization: Bearer <jwt>`

> **Auth model**  
> - Routes mounted **before** the Gate are **Public** (no JWT required).  
> - All other `/api/*` routes mounted **after** the Gate are **Protected** and require a valid JWT and one of roles:  
>   `admin`, `manager`, `head`, `member`, `employee`, `system`.

---

## 1) Authentication

### Login
**POST** `${API_BASE_URL}/auth/login`
```http
Content-Type: application/json
```
**Body**
```json
{ "email": "user@example.com", "password": "string" }
```
**200**
```json
{ "token": "jwt-string", "user": { "id": 1, "username": "alice", "role": "admin" } }
```
**401**
```json
{ "error": "Invalid credentials" }
```

### Register  *(mounted public at Gate; restrict in handler in production)*
**POST** `${API_BASE_URL}/auth/register`

---

## 2) Public Routes (no JWT)

| Group             | Method | Path                          | Notes                                |
|-------------------|--------|-------------------------------|--------------------------------------|
| Auth              | POST   | `/auth/login`                 | Returns `{ token, user }`            |
| Auth              | POST   | `/auth/register`              | Public at Gate (harden in handler)   |
| Internship        | GET/POST | `/internship-applicants`    | Submit/list applicants               |
| LINE Webhook      | POST   | `/webhook`                    | Legacy LINE OA webhook               |
| Scheduler         | *      | `/scheduler/*`                | From `routes/schedulerlineflex`      |
| LINE Group Hook   | POST   | `/linegroup/webhook`          | Allowed through Gate                 |
| LINE Group Reminder | *    | `/linegroup/*`                | From `routes/linereminder` (public)  |

> ℹ️ Other `/linegroup/*` endpoints also exist **after** the Gate (see Protected).

---

## 3) Protected Routes (JWT + role)

Send header on all requests:
```http
Authorization: Bearer <jwt>
```

### 3.1 Timesheet & Assignments
| Method | Path                       | Notes                                   |
|-------:|----------------------------|-----------------------------------------|
| *      | `/assign/*`                | Assignments API                         |
| *      | `/ts/admin/*`              | Timesheet admin                         |
| *      | `/ts/user-dashboard/*`     | User dashboard summary                  |
| *      | `/` (timesheet routes)     | Endpoints inside `routes/timesheet`     |

### 3.2 SME Data
| Method | Path                         | Notes            |
|-------:|------------------------------|------------------|
| *      | `/dashboardsme/*`            | SME dashboard    |
| *      | `/customers/*`               | Customers        |
| *      | `/chart-of-accounts/*`       | COA              |
| *      | `/chart-of-accounts-sub/*`   | COA Sub          |

### 3.3 Finance (Sales)
| Method | Path                     | Notes                                   |
|-------:|--------------------------|-----------------------------------------|
| *      | `/quotations/*`          | Quotations                              |
| *      | `/invoices/*`            | Invoices                                |
| *      | `/receipts/*`            | Receipts                                |
| *      | `/credit-notes/*`        | Credit notes                            |
| *      | `/cancelled-documents/*` | Cancelled docs                          |
| *      | `/quotation_items/*`     | Mounted under `/api`                    |

**Printables (Frontend pages)**
- `GET /quotation/:id/print`
- `GET /invoice/:id/print`
- `GET /receipt/:id/print`

### 3.4 Company / Teams / Users / Profile / Logs
| Method | Path                        | Notes                                                  |
|-------:|-----------------------------|--------------------------------------------------------|
| *      | `/companies/*`              | Companies                                              |
| *      | `/sme_company/*`            | Company detail (`sme_company_detail` & `sme_company`)  |
| *      | `/teams/*` / `/team-users/*`| Teams / team users                                     |
| *      | `/users/*` / `/usersdashboard/*` | Users / dashboards                               |
| *      | `/profile/*` / `/me/*`      | Profile / current user                                 |
| *      | `/logs/*`                   | Logs                                                   |

### 3.5 Accounting
| Method | Path                          | Notes                         |
|-------:|-------------------------------|-------------------------------|
| *      | `/notes/*`                    | Notes                         |
| *      | `/excel-editor/*`             | Excel editor                  |
| *      | `/monthly-tax-checklists/*`   | Monthly tax checklists        |
| *      | `/registration-checklists/*`  | Registration checklists       |
| *      | `/template/*` / `/export/*`   | Templates / exports           |
| *      | `/sales-tasks/*`              | Sales tasks                   |
| *      | `/company-tasks/*` / `/tasks/*` | Company/general tasks       |

### 3.6 FinancialsOfYear
| Method | Path                   | Notes                         |
|-------:|------------------------|-------------------------------|
| *      | `/financials/*`        | Financials                    |
| *      | `/merge/*`             | Merge                         |
| *      | `/compare/*`           | Compare                       |
| *      | `/ledger-process/*`    | Mounted under `/api`          |

### 3.7 Reconcile / Payments
| Method | Path                    | Notes                                                        |
|-------:|-------------------------|--------------------------------------------------------------|
| *      | `/reconcilepayment/*`   | 3 routers: `paymentReconcile`, `match-invoice`, `payment-process` |
| *      | `/reconcile/*`          | Reconcile                                                    |
| *      | `/payment-receipts/*`   | Payment receipts                                             |

### 3.8 OCR & Exports
| Method | Path                       | Notes                                            |
|-------:|----------------------------|--------------------------------------------------|
| *      | `/ocr-results/*`           | OCR Invoice Receipt Tax (e.g., upload/list)                 |
| *      | `/ocr-documents/*`         | OCR documents                                   |
| *      | `/ocrtaxcert/*`            | Withholding tax (export: `/:id/export`)         |
| *      | `/ocrexports/*`            | OCR-related exports                             |
| *      | `/ocrKbank/*`              | Bank OCR: KBank                                 |
| *      | `/ocrBBLbank/*`            | Bank OCR: BBL                                   |
| *      | `/ocrUOBbank/*`            | Bank OCR: UOB                                   |
| *      | `/ocrKrungsribank/*`       | Bank OCR: Krungsri                              |

### 3.9 LINE (after Gate)
| Method | Path                | Notes                                                |
|-------:|---------------------|------------------------------------------------------|
| *      | `/line-messages/*`  | mark read / messages (multiple routers on same base) |
| POST   | `/line/push`        | Push message                                        |
| *      | `/line-users/*`     | LINE users                                          |
| *      | `/linegroup/*`      | All non-`/linegroup/webhook` endpoints              |

### 3.10 Link user
| Method | Path           | Notes       |
|-------:|----------------|-------------|
| *      | `/linkuser/*`  | Link accounts |

---

## 4) Examples

### 4.1 OCR Upload
**POST** `${API_BASE_URL}/ocr-results/upload`
```http
${AUTH_HEADER}
Content-Type: multipart/form-data
```
**Body (form-data)**
- `file`: (binary)

**200**
```json
{
  "id": "uuid",
  "status": "parsed",
  "summary": { "bank": "KBank", "period": "2024-01", "txCount": 123 }
}
```
**422**
```json
{ "error": "Invalid file type" }
```

**cURL**
```bash
curl -X POST "${API_BASE_URL}/ocr-results/upload" \
  -H "Authorization: Bearer <jwt>" \
  -F "file=@/path/to/statement.pdf"
```

### 4.2 Not Found
If no route matches:
```json
{ "error": "Not Found" }
```

---

## 5) Socket.IO (JWT-aware)

- CORS origins from env `FRONTEND_ORIGIN` (comma-separated)
- Provide JWT via either:
  - `socket.handshake.auth.token = "<jwt>"`
  - `Authorization: Bearer <jwt>` header

**Rooms & Events**
- Auto-join personal room: `user:${username}`
- Team rooms:
  - `join-team` → join `team:${teamId}` *(sample skips DB membership check)*
  - `leave-team` → leave the room
- Broadcast:
  - Client emits `checklistUpdated` → server `broadcast.emit('checklistUpdated', data)`

**Errors**
- Missing/invalid JWT → `unauthorized` (from `io.use`)

---

## 6) Headers & Conventions

- **Auth**: `Authorization: Bearer <jwt>`
- **Body**: `application/json` or `multipart/form-data` (for uploads)
- **Time**: Server timezone `Asia/Bangkok`
- **Errors**: JSON with `{ "error": "message" }`
- **Roles**: Enforced after Gate; ensure your token carries a valid role

</details>

---

<details>
<summary><strong>7) ✅ Features (Done)</strong></summary>

- Login/Register Website
- AuthToken
- LogsFiles
- OCR upload & parsing (`KBank` / `BBL` / `UOB` / `Krungsri` / `Invoice` / `Receipt` / `Tax` / `Doc`)
- Export templates (Smemove / Peaks) & custom exports
- Finance Year Submission 2024 & 2023
- Merge Excel Files
- Reconcile Bank
- SME Data (`Team`, `Customer`, `Company`, `Chart of Account/Sub`)
- Finance docs: `Quotation` → `Invoice` → `Receipt` (+ printable pages)
- Monthly Tax Checklists `Manual`
- Registration Work `Manual`
- Timesheet Daily Report
- Timesheet Admin & Dashboard (`Assignments`, `Companies`, `Categories`, `Report`, `Users`, `Reminder`)
- Export Excel DataTimeSheet Month to Month
- LINE OA webhook & messaging (`Sending`, `Inbox`, `LineFlexNotification`)
- TTL Website
- OA Website

</details>

---

<details>
<summary><strong>8) 🚧 Features (In Progress / Backlog)</strong></summary>

- [WIP] Service Contract 70% - Owner: `<Jack>`  `<Dd>`
- [Todo] Automation Create Invoice Service Contract
- [Todo] Create Receipt By ServiceContractPage
- [Todo] Automation Create Receipt Servicce Contract
- [WIP] Print&Sending Files IV,QT,RE Automation by Nodemail & OA Line 40% `<M>`
- [Todo] Ai Agent
- [Todo] Link `Registration Work` > `Finance (Invoice,TaxInvoice,Receipt)`
</details>

---

<details>
<summary><strong>9) 🐞 Known Issues & Fix Plan</strong></summary>

- Low-quality OCR docs → add validation & manual-correction UI  
- Large tables (10k+ rows) → server-side pagination + DB indexing  
- CORS in prod must match real domains → pre-deploy CORS check
</details>

---

<details>
<summary><strong>10) 💡 Recommendations / Next Steps</strong></summary>

- Add `/healthz` and `/readiness` (probes)  
- Secret Manager with rotation policy  
- Enable gzip/brotli + strong cache for static assets  
- CI (GitHub Actions): build/lint/test/docker push  
- Monitoring: API latency, DB health, error rate
</details>

---

<details>
<summary><strong>11) Accounts & Access (no secrets)</strong></summary>

- **Cloud/Server:** `<provider>` project `<name>` — owners `<team>`  
- **Registry:** `<ghcr.io/your-org/...>` (scoped tokens)  
- **Database (Prod):** MySQL users `app_rw`, `app_ro` (IP allowlist)  
- **Email:** app passwords + 2FA  
- **3rd-party:** OpenAI, Google Gemini, LINE OA — managed in secrets

> ห้ามใส่รหัสผ่านจริงใน README สาธารณะ
</details>

---

<details>
<summary><strong>12) ER Diagram & SQL Migrations</strong></summary>

**ER (Mermaid)**
```mermaid
erDiagram
  COMPANIES ||--o{ MONTHLY_TAX_HEADERS : has
  MONTHLY_TAX_HEADERS ||--o{ MONTHLY_TAX_CHECKLISTS : contains

  COMPANIES ||--o{ QUOTATIONS : has
  QUOTATIONS ||--o{ INVOICE_ITEMS : includes
  QUOTATIONS ||--o{ RECEIPTS : linked

  LINE_USERS ||--o{ LINE_MESSAGES : sends

  OCR_RESULTS ||--o{ OCR_ITEMS : has
```

**Migrations / Seeds (example paths)**
```
financial-api/db/migrations/*
financial-api/db/seeds/*
```

**Commands**
```bash
npm run db:migrate
npm run db:seed
```
</details>

---

<details>
<summary><strong>13) UX/UI Assets (Figma, Icons, Logo)</strong></summary>

- **Figma:** `<paste-figma-link-here>` (design system, wireframes, flows)  
- **Logos/Icons:** `docs/assets/brand/*` (SVG/PNG) or brand repo  
- **Screenshots/GIFs:** `docs/screens/*` (for README/PRs)
</details>

---

<details>
<summary><strong>Security Hardening</strong></summary>

- Keep secrets out of Git; use environment variables/Secret Manager  
- Rotate keys on share/incident  
- Enforce HTTPS, strict CORS, and rate-limit `/api/auth/*`  
- Avoid logging PII; log only necessary metadata  
- Restrict/disable phpMyAdmin in production (IP allowlist / private)
</details>

---

<details>
<summary><strong>Operations & Troubleshooting</strong></summary>

- Frontend `.env` changes require **rebuild** (values baked at build time)  
- In containers, use DB host **`mysql`**, not `localhost`  
- Public webhooks are open; other `/api/*` behind role gate  
- **Common Docker**
```bash
docker compose logs -f backend
docker compose build backend && docker compose up -d backend
docker compose down
```
- **Frequent issues**
  - API unreachable from FE → check `REACT_APP_API_URL`  
  - DB connect error in Docker → `DB_HOST=mysql`, credentials match  
  - CORS blocked → add origins to `CORS_ORIGIN`  
  - Port conflicts → adjust ports or stop services
</details>

---

<details>
<summary><strong>Contributing</strong></summary>

- Open Issues/PRs freely  
- Branch from `dev` or `feature/*`  
- Follow code style + PR checklist in **Developer Guide**
</details>

---

<details>
<summary><strong>License</strong></summary>

MIT (or your chosen license)
</details>

---

<details>
<summary><strong>Support & Contacts</strong></summary>

- Open a GitHub Issue  
- Email : `<oaoffice1984@gmail.com>`
</details>

---

<details>
<!-- <summary><strong>Changelog</strong></summary> -->

<!-- See `CHANGELOG.md` (update every sprint) -->
</details>
