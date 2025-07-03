# Financial Dashboard - OCR & Payment Matching System

## 🧰 Stack
- React Frontend (`/ReactDashboardOa`)
- Node.js Backend (`/financial-api`)
- MySQL + phpMyAdmin
- Docker Compose (Dev + Deploy)

## 🚀 Quick Start (Dev or VPS)
```bash
git clone git@github.com:yourname/yourrepo.git
cd yourrepo

# คัดลอก env ตัวอย่าง
cp financial-api/.env.example financial-api/.env
cp ReactDashboardOa/.env.example ReactDashboardOa/.env

# แก้ค่าใน .env ให้เหมาะกับ production (DB, JWT, API URL)

# เริ่มระบบทั้งหมด
docker-compose up -d --build
