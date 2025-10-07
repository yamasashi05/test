# OA Office Company Website

Modern financial dashboard with OCR-assisted document parsing and payment matching.  
Includes **Node.js REST API**, **Admin React app**, **public Oaaudit site**, and a **public Thai Tax & Law site**.  

**Mobile-first · Minimal · Fast · Secure**

---

## 📝 Project Overview (TH)

เป็น Website สำหรับพนักงานในเครือ ที่มีการใช้งานดังนี้:  

- เก็บ **Timesheet ของพนักงานรายคน** (พนักงานต้องบันทึกข้อมูลเอง)  
- มี **รายงาน (Report)** แจ้งผลการทำงานและชั่วโมงการทำงาน  
- ระบบ **OCR** สำหรับใบแจ้งหนี้, ใบเสร็จรับเงิน, ใบกำกับภาษี → แปลงเป็น Template รูปแบบที่บริษัทต้องการได้  
- ระบบออกเอกสารทางการเงิน:  
  - **ใบแจ้งหนี้ (Invoice)**  
  - **ใบเสนอราคา (Quotation)**  
  - **ใบเสร็จ (Receipt)**  
- เชื่อมกับระบบ **TaxMonthly** เพื่อ:  
  - ดึงข้อมูลภาษีเข้าระบบงบการเงิน  
  - สร้างใบแจ้งหนี้อัตโนมัติ  
- จุดมุ่งหมายหลัก: ลดขั้นตอนงาน → พนักงานใช้งานสะดวกขึ้น → ทำงานได้เร็วขึ้น  

---

## ✨ Key Features (EN Summary)
- Employee **Timesheet Management** (self-reported) with daily/weekly/monthly reports  
- **OCR-powered** invoice, receipt, and tax document parsing with customizable templates  
- **Financial Docs Workflow**: Quotation → Invoice → Receipt  
- Integration with **TaxMonthly** for automated financial reporting & invoicing  
- **LINE OA integration**: notifications, chat, and reminders  
- **Export & Reporting**: Excel/PDF custom templates  

---

<details>
<summary><strong>1) Access Repository (Source Code)</strong></summary>

**EN**  
- **Git URL:** `https://github.com/OrAnongAccount/WebsiteCompany.git`  
- **Branches:** `main` (protected release), `dev` (integration), `feature/*` (tasks)  
- **Permissions:** admin (release/secrets), write (PR), read (read-only)

**TH**  
- **ลิงก์โค้ด:** `https://github.com/OrAnongAccount/WebsiteCompany.git` · หลัก `main` / `dev` / `feature/*`  
- สิทธิ์: admin/write/read ตามหน้าที่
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
# ===== Database / Server =====
DB_HOST=localhost
DB_USER=admin
DB_PASSWORD=2314
DB_NAME=officedatabase
PORT=3000
JWT_SECRET=oaoffice1234

# ===== Mail (Gmail App Password) =====
EMAIL_USER=
EMAIL_PASS=


# ===== Client =====
CLIENT_URL=http://localhost:3001

# ===== External APIs =====
IAPP_API_KEY=
OPENAI_API_KEY=
GEMINI_API_KEY=

# ===== LINE Bot =====
LINE_CHANNEL_ACCESS_TOKEN=
LINE_CHANNEL_SECRET=

# ===== Base URL =====
BASE_URL=http://localhost:3000
API_BASE_URL=http://localhost:3000/api
TIMESHEET_BASE_URL=http://localhost:3000/api
CRON_BEARER=
TZ=Asia/Bangkok
REMINDER_HMAC_SECRET=

TS_AUTH_MODE=
TS_JWT_SECRET=   
TS_JWT_AUD=
TS_JWT_ISS=
TS_JWT_SCOPE=
TS_JWT_ROLE=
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
| Service | Port | URL | HTTP | HTTPS |
|---|---:|---|---|---|
| Backend API | 3000 | http://localhost:3000 | 103.76.181.61:3000 | www.api.ornthai.com |
| Admin | 3001 | http://localhost:3001 | 103.76.181.61:3001 | www.ornthai.com |
| Customer | 3002 | http://localhost:3002 | 103.76.181.61:3002 | www.oaaudit.com |
| Thai Tax & Law | 3003 | http://localhost:3003 | 103.76.181.61:3003 | www.ttlthailaw.com |
| phpMyAdmin | 8080 | http://localhost:8080 | 103.76.181.61:8080 | - |

> In Docker, connect DB via host **`mysql`** (service name), not `localhost`.

### Local (no Docker)
```bash
cd financial-api && cp .env.example .env && npm i && nodemon index.js
cd ../Frontend && cp .env.example .env && npm i && npm start
cd ../FrontendCustomer && cp .env.example .env && npm i && npm start
cd ../FrontendThaiTax-Law && cp .env.example .env && npm i && npm start

```
</details>

---

<details>
<summary><strong>5) Developer Guide & Project Guidelines</strong></summary>

- **Branching:** `main` (release), `dev` (integration), `feature/<scope>`  
- **Backend Layout:** `financial-api/src/{routes,export,services,sql,middlewares,utils,tests}`  
- **Frontend Layout:** `src/{dev,components,report,logobank,setting,sme,tutorailocr,pages/sales.registration}`  
</details>

---

<details>
<summary><strong>5) Api Document </strong></summary>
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
{ "username": "string", "password": "string" }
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
-none
</details>

---

<details>
<summary><strong>10) 💡 Recommendations / Next Steps</strong></summary>

- Add `/healthz` and `/readiness` (probes)  
- Check Storage VPS Server 
- Backup officedatabase Database Everyday  
- Upgrade Function Manual to Automation   
- Monitoring: API latency, DB health, error rate
</details>

---

<p align="center">
  <a href="/docs/INSTALL.md">
    <img alt="Start Project" src="https://img.shields.io/badge/Start%20Project-INSTALL.md-blue?style=for-the-badge">
  </a>
</p>



---

<details>
<summary><strong>12) Ornthai System Map</strong></summary>

**ER (Mermaid)**
```mermaid
%%{init: {
  "theme": "base",
  "flowchart": { "curve": "linear", "htmlLabels": true, "nodeSpacing": 80, "rankSpacing": 110 },
  "themeVariables": {
    "fontSize": "20px",
    "fontFamily": "Inter,Segoe UI,Roboto,Arial,sans-serif",
    "primaryColor": "#ffffff",
    "primaryTextColor": "#111111",
    "primaryBorderColor": "#222222",
    "lineColor": "#333333",
    "clusterBkg": "#fafbfe",
    "clusterBorder": "#333333",
    "titleColor": "#111111",
    "edgeLabelBackground": "#ffffffcc"
  }
}}%%
flowchart LR
  A([Website])

  subgraph G1[Daily Report]
    DR[Daily Report] --> DR1[Userlog]
  end
  A --> DR

  subgraph G2[Timesheet Admin & Dashboard]
    TS1[Assignment]:::k
    TS2[Companies]:::k
    TS3[Categories]:::k
    TS4[Reports]:::k
    TS5[Users]:::k
    TS6[Reminder]:::k
    TS7[Export]:::k
  end
  A --> G2

  subgraph G3[Finance]
    Q[Quotation]:::f
    I[Invoice]:::f
    R[Receipt]:::f
    C[CreditNote]:::f
  end
  A --> G3

  subgraph G4[Accounting]
    T[Taxmonthly]:::a
    RW[RegistrationWork]:::a
    FY[FinanceYear]:::a
  end
  A --> G4

  subgraph G5[OCR]
    OI[OcrInvoice]:::o
    OB[OcrBank]:::o
    OT[OcrTax]:::o
    OD[OcrDoc]:::o
  end
  A --> G5

  subgraph G6[Reconcile]
    RB[Reconcile Bank]:::r
  end
  A --> G6

  subgraph G7[Line]
    S[Sending]:::l
    IN[Inbox]:::l
    LFN[LineflexNotification]:::l
  end
  A --> G7
     
  %% Make everything high-contrast by default
  classDef default fill:#ffffff,stroke:#222222,color:#111111,stroke-width:1.6px;

  %% Category palettes (with dark text)
  classDef k fill:#eef7ff,stroke:#1d68d2,color:#111111,stroke-width:1.4px;
  classDef f fill:#fff4e5,stroke:#cc8a00,color:#111111,stroke-width:1.4px;
  classDef a fill:#f3ffe6,stroke:#5a9e1b,color:#111111,stroke-width:1.4px;
  classDef o fill:#fde9f2,stroke:#b32268,color:#111111,stroke-width:1.4px;
  classDef r fill:#eaf9f5,stroke:#198f8a,color:#111111,stroke-width:1.4px;
  classDef l fill:#f6f6ff,stroke:#3f51d6,color:#111111,stroke-width:1.4px;

```
</details>
<details>
<summary><strong>12) Oaaudit System Map</strong></summary>

**ER (Mermaid)**
```mermaid
%%{init: {
  "theme": "base",
  "flowchart": { "curve": "linear", "htmlLabels": true, "nodeSpacing": 80, "rankSpacing": 110 },
  "themeVariables": {
    "fontSize": "20px",
    "fontFamily": "Inter,Segoe UI,Roboto,Arial,sans-serif",
    "primaryColor": "#ffffff",
    "primaryTextColor": "#111111",
    "primaryBorderColor": "#222222",
    "lineColor": "#333333",
    "clusterBkg": "#fafbfe",
    "clusterBorder": "#333333",
    "titleColor": "#111111",
    "edgeLabelBackground": "#ffffffcc"
  }
}}%%
flowchart LR
  O([oaaudit])

  O --> H[Home]

  subgraph G1[Aboutus]
    A1[History]
  end
  O --> G1

  subgraph G2[Service]
    S1[บริการกฎหมาย]:::svc
    S2[บริการทำบัญชีและเงินเดือน]:::svc
    S3[บริการตรวจสอบบัญชี]:::svc
    S4[บริการตรวจสอบภายใน]:::svc
    S5[บริการออกแบบ พัฒนาเว็บไซต์และไอที]:::svc
  end
  O --> G2

  subgraph G3[Intern]
    I1[IT]:::intern
    I2[บัญชี]:::intern
  end
  O --> G3

  subgraph G4[Contact]
    C1[Address]:::contact
    C2[Tel]:::contact
    C3[Email]:::contact
    C4[Line]:::contact
    C5[Facebook]:::contact
  end
  O --> G4

  %% High-contrast defaults
  classDef default fill:#ffffff,stroke:#222222,color:#111111,stroke-width:1.6px;
  %% Palettes
  classDef svc fill:#fff4e5,stroke:#cc8a00,color:#111111,stroke-width:1.4px;
  classDef intern fill:#eef7ff,stroke:#1d68d2,color:#111111,stroke-width:1.4px;
  classDef contact fill:#eaf9f5,stroke:#198f8a,color:#111111,stroke-width:1.4px;

```
</details>
<details>
<summary><strong>12) TTL System Map</strong></summary>

**ER (Mermaid)**
```mermaid
%%{init: {
  "theme": "base",
  "flowchart": { "curve": "linear", "htmlLabels": true, "nodeSpacing": 80, "rankSpacing": 110 },
  "themeVariables": {
    "fontSize": "20px",
    "fontFamily": "Inter,Segoe UI,Roboto,Arial,sans-serif",
    "primaryColor": "#ffffff",
    "primaryTextColor": "#111111",
    "primaryBorderColor": "#222222",
    "lineColor": "#333333",
    "clusterBkg": "#fafbfe",
    "clusterBorder": "#333333",
    "titleColor": "#111111",
    "edgeLabelBackground": "#ffffffcc"
  }
}}%%
flowchart LR
  T([TTL-Thailaw])

  T --> H[Home]

  %% Service
  subgraph S[Service]
    S1[ทวงหนี้เชิงระบบ]:::svc
    S2[คดีครอบครัว: สมรส/หย่า]:::svc
    S3[ภาษี & บัญชี]:::svc
    S4[กฎหมายธุรกิจ & สัญญา]:::svc
  end
  T --> S

  %% Event
  subgraph E[Event]
    E1[สัมมนา]:::evt
    E2[Workshop]:::evt
    E3[Live Q&A]:::evt
  end
  T --> E

  %% Articles
  subgraph A[Articles]
    A1[ทวงหนี้]:::art
    A2[ครอบครัว]:::art
    A3[ธุรกิจ]:::art
    A4[ภาษี]:::art
    A5[กฎหมายบริษัท]:::art
  end
  T --> A

  %% Contact
  subgraph C[Contact]
    C1[address]:::ct
    C2[tel]:::ct
    C3[gmail]:::ct
    C4[line]:::ct
  end
  T --> C

  %% High-contrast defaults
  classDef default fill:#ffffff,stroke:#222222,color:#111111,stroke-width:1.6px;

  %% Palettes
  classDef svc fill:#fff4e5,stroke:#cc8a00,color:#111111,stroke-width:1.4px;
  classDef evt fill:#eef7ff,stroke:#1d68d2,color:#111111,stroke-width:1.4px;
  classDef art fill:#fde9f2,stroke:#b32268,color:#111111,stroke-width:1.4px;
  classDef ct  fill:#eaf9f5,stroke:#198f8a,color:#111111,stroke-width:1.4px;

```
</details>
<details>
<summary><strong>12) OA Website Flowchart</strong></summary>

**ER (Mermaid)**
```mermaid
%%{init: {
  "theme": "base",
  "flowchart": { "curve": "linear", "htmlLabels": true, "nodeSpacing": 80, "rankSpacing": 110 },
  "themeVariables": {
    "fontSize": "18px",
    "fontFamily": "Inter,Segoe UI,Roboto,Arial,sans-serif",
    "primaryColor": "#ffffff",
    "primaryTextColor": "#111111",
    "primaryBorderColor": "#222222",
    "lineColor": "#333333",
    "clusterBkg": "#fafbfe",
    "clusterBorder": "#333333",
    "titleColor": "#111111",
    "edgeLabelBackground": "#ffffffcc"
  }
}}%%
flowchart LR
  A([OA Website])

  %% Authentication
  subgraph G1[Authentication]
    R1[Register]:::k
    R2[Sign Up]:::k
    R3[Sign In]:::k
  end
  A --> G1

  %% Daily Report
  subgraph G2[Daily Report]
    D1[Set Timer]:::f
    D2[Auto]:::f
    D3[Manual]:::f
  end
  A --> G2

  %% Timesheet Admin & Dashboard
  subgraph G3[Timesheet Admin & Dashboard]
    T1[Assignment]:::k
    T2[Companies]:::k
    T3[Categories]:::k
    T4[Reports]:::k
    T5[Users]:::k
    T6[Reminder]:::k
    T7[Export CSV]:::k
  end
  A --> G3

  %% Finance
  subgraph G4[Finance]
    F1[Quotation]:::f
    F2[Invoice]:::f
    F3[Receipt]:::f
    F4[Credit Note]:::f
  end
  A --> G4

  %% Accounting
  subgraph G5[Accounting]
    dir LR

    %% Registration branch
    ACC_REG[Enter Registration] --> ACC_CO[Choose a Company]
    ACC_CO --> ACC_DBD[Create DBD]:::a
    ACC_CO --> ACC_RD[Create RD]:::a
    ACC_CO --> ACC_SSO[Create SSO]:::a
    ACC_CO --> ACC_VISA[Create Visa+Work]:::a
    ACC_CO --> ACC_PERMIT[Create Permit]:::a

    %% Monthly Dashboard branch
    ACC_MD[Enter Monthly Dashboard] --> ACC_TOT[Check total Tax of all Companies]
    ACC_TOT --> ACC_LIST[Check Monthly Tax list]
    ACC_LIST --> ACC_EMP[Record Employment contract]:::a
    ACC_LIST --> ACC_INV[Create an Invoice]:::a
    ACC_LIST --> ACC_PAY[Receive Payment]:::a

    %% Finance Year branch
    ACC_FY[Enter Finance Year] --> ACC_FD[Check Financial Dashboard]
    ACC_FD --> ACC_ADD[Add information]:::a
  end
  A --> G5
  
  %% OCR
  subgraph G6[OCR]
    O1[Withholding Tax OCR]:::o
    O2[Credit Statement OCR]:::o
    O3[Bank Statement OCR]:::o
    O4[Export Excel or JSON]:::o
  end
  A --> G6

  %% Reconcile
  subgraph G7[Reconcile]
    RQ1[Debt Repayment Report]:::r
    RQ2[Payment Process Report]:::r
    RQ3[Match Invoice and Bank]:::r
  end
  A --> G7

  %% Line Integration
  subgraph G8[Line Integration]
    L1[Send Message]:::l
    L2[Reminders]:::l
    L3[Holiday Notification]:::l
    L4[Announcement and Groups]:::l
  end
  A --> G8

  %% Settings & Users
  subgraph G9[User Settings & Management]
    S1[Team Management]:::k
    S2[Company Management]:::k
    S3[Chart of Accounts]:::k
    S4[Chart of Account Sub]:::k
    S5[Customer and Logs]:::k
    S6[User Profile]:::k
    S7[Language and Mode]:::k
  end
  A --> G9

  %% Style Classes
  classDef default fill:#ffffff,stroke:#222222,color:#111111,stroke-width:1.6px;
  classDef k fill:#eef7ff,stroke:#1d68d2,color:#111111,stroke-width:1.4px;
  classDef f fill:#fff4e5,stroke:#cc8a00,color:#111111,stroke-width:1.4px;
  classDef a fill:#f3ffe6,stroke:#5a9e1b,color:#111111,stroke-width:1.4px;
  classDef o fill:#fde9f2,stroke:#b32268,color:#111111,stroke-width:1.4px;
  classDef r fill:#eaf9f5,stroke:#198f8a,color:#111111,stroke-width:1.4px;
  classDef l fill:#f6f6ff,stroke:#3f51d6,color:#111111,stroke-width:1.4px;

  ```
</details>

