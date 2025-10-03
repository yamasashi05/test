# 📦 Installation Guide
This document explains how to set up the WebsiteCompany project locally.
The system includes:
- Backend (financial-api) – Node.js + Express + MySQL for invoices, OCR, bank statements, registration checklists, etc.
- Frontend (Frontend) – React for UI (invoices, quotations, checklists, dashboards).
- Database – MySQL/MariaDB schema (officedatabase).
- Optional AI/OCR Integrations – GPT-4o, Gemini, IAPP OCR, LINE bot.

## 🔧 Prerequisites 
- Node.js (v18+ recommended)
- npm or yarn
- MySQL / MariaDB (v10.5+ recommended)
- Git
- Docker & Docker Compose (optional)

## 📥 Clone the repository
1. Clone the project repository
```bash
git clone https://github.com/OrAnongAccount/WebsiteCompany.git
```
2. Navigate to project folder
```bash
cd WebsiteCompany
```

## 🐋 Docker Setup (mysql & phpmyadmin)
1. Build services
```bash
docker compose build
```

## ⚙️ Backend Setup (financial-api)
1. Navigate to backend
   ```bash
   cd financial-api
   ```
2. Install dependencies
   ```bash
   npm install
   ```
3. Create `.env` in `financial-api/`
   ```bash
   DB_HOST=localhost
   DB_USER=admin
   DB_PASSWORD=2314
   DB_NAME=officedatabase
   PORT=3000
   JWT_SECRET=
   EMAIL_USER=
   EMAIL_PASS=
   CLIENT_URL=
   IAPP_API_KEY=
   LINE_CHANNEL_ACCESS_TOKEN=
   BASE_URL=
   OPENAI_API_KEY=
   GEMINI_API_KEY=
   GEMINI_API_KEY2=
   ```
   #### ⚠️ Security Note: Never commit .env to GitHub.
4. Start backend
    ```bash
    node index.js
    ```
    #### API runs at: http://localhost:3000

## 🖥️ Frontend Setup (Frontend)
1. Navigate to frontend
   ```bash
   cd Frontend
   ```
2. Install dependencies
   ```bash
   npm install
   ```
3. Create `.env` in `Frontend/`
   ```bash
   REACT_APP_API_URL=http://192.168.0.128:3000
   ```
   #### Replace 192.168.0.128 with your local machine IP so other devices on LAN can access it.
4. Start frontend
   ```bash
   npm start
   ```
   #### Would you like to run the app on another port instead? » (Y/n) `Y`
   #### Runs at: http://localhost:3001
