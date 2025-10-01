# OA Office Company Website

Modern financial dashboard with OCR-assisted document parsing and payment matching.  
Includes a Node.js REST API, an admin React app, a customer React app, and a public Thai Tax & Law site.  
**Mobile-first · Minimal · Fast · Secure**

> ⚠️ Never commit real secrets. Use `.env.example` → `.env` per app and rotate keys regularly.

---

## Overview
A full‑stack portal centralizing accounting/tax workflows: OCR uploads, monthly tax checklists, sales docs (Quotation → Invoice → Receipt), LINE OA chat, and exports.

## Quick Start (Docker)
```bash
# Copy env templates
cp financial-api/.env.example financial-api/.env
cp Frontend/.env.example Frontend/.env
cp FrontendCustomer/.env.example FrontendCustomer/.env
cp FrontendThaiTax-Law/.env.example FrontendThaiTax-Law/.env

# Run
docker compose up -d --build
```

**Services**
| Service | Port | URL |
|---|---:|---|
| Backend API | 3000 | http://localhost:3000 |
| Admin Frontend | 3001 | http://localhost:3001 |
| Customer Frontend | 3002 | http://localhost:3002 |
| Thai Tax & Law | 3003 | http://localhost:3003 |
| phpMyAdmin | 8080 | http://localhost:8080 |

> In Docker, backend connects to DB host **`mysql`** (service name), not `localhost`.

---

## Environment (Short)
- **Backend** (`financial-api/.env.example`)
```env
PORT=3000
NODE_ENV=development
TZ=Asia/Bangkok
CORS_ORIGIN=http://localhost:3001,http://localhost:3002,http://localhost:3003
DB_HOST=mysql
DB_PORT=3306
DB_USER=admin
DB_PASSWORD=2314
DB_NAME=officedatabase
JWT_SECRET=change_me_strong
```
- **Admin Frontend** (`Frontend/.env.example`)
```env
REACT_APP_API_URL=http://localhost:3000
PORT=3001
```

---

## Docs
- ▶️ **Install & Deploy** — [`docs/INSTALL.md`](docs/INSTALL.md)  
- ⚙️ **Config (.env / Compose / Makefile)** — [`docs/CONFIG.md`](docs/CONFIG.md)  
- 👩‍💻 **Dev Guide** — [`docs/DEV_GUIDE.md`](docs/DEV_GUIDE.md)  
- 🔌 **API (Outline + Examples)** — [`docs/API.md`](docs/API.md)  
- 🗂️ **ER Diagram** — [`docs/ERD.mmd`](docs/ERD.mmd)  
- 🔐 **Security** — [`docs/SECURITY.md`](docs/SECURITY.md)  
- 🧭 **Roadmap** — [`docs/ROADMAP.md`](docs/ROADMAP.md)  
- 🛠️ **Ops & Troubleshooting** — [`docs/OPS.md`](docs/OPS.md)

<details>
<summary><strong>📘 Thai (ฉบับย่อ)</strong></summary>

- ใช้ Docker เป็นหลัก: คัดลอก `.env.example` → `.env` แล้วรัน `docker compose up -d --build`  
- พอร์ตที่ใช้: 3000 (API), 3001 (Admin), 3002 (Customer), 3003 (Thai Tax & Law), 8080 (phpMyAdmin)  
- เอกสารละเอียดอ่านที่โฟลเดอร์ `docs/`  
- ห้าม commit คีย์จริง และจำกัด CORS ตามโดเมนจริง
</details>
