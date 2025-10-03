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

## ⚙️ Setup Environment files
Before running anything, create the `.env` files for backend and frontend  
   ### Backend(`financial-api/.env`)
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
   ### Frontend(`Frontend/.env`)
   ```bash
   REACT_APP_API_URL=http://192.168.0.128:3000
   ```
   **Replace `192.168.0.128` with your local machine IP so other devices on LAN can access it.**  
   **⚠️ Security Note: Never commit `.env` to GitHub.**  

## 📤 Export `officedatabase.sql` from Remote phpMyAdmin
1. Open browser → go to:
   👉 http://103.76.181.61:8080/
2. Log in with your MySQL credentials (same ones you use for the project).
3. On the left sidebar, click on the database **officedatabase**.
4. Go to the Export tab at the top.
5. Choose Quick export method (or Custom if you want more control).
   - Format: SQL
6. Click Go → This will download a file like:
   ```bash
   officedatabase.sql
   ```

## 📥 Import `officedatabase.sql` into Local Docker MySQL
Once you’ve exported the file, place it in your project (e.g. `WebsiteCompany/officedatabase.sql`).  

## 🐋 Database setup with Docker (mysql & phpmyadmin)
1. Download and install Docker  
   [Docker Desktop: Download here](https://www.docker.com/products/docker-desktop/)  
   Install and start Docker Desktop
   
2. Verify Docker Installation
   ```bash
   docker --version
   ```
3. Build and start services
   ```bash
   docker compose up -d mysql phpmyadmin
   ```
   This will spin up:
   - `mysql-1` → MySQL server
   - `phpmyadmin-1` → phpmyAdmin UI
4. Access phpMyAdmin
   - phpmyAdmin: http://localhost:8080
   - Login:
        - Server: `mysql`
        - User: `root`
        - Password: `2314`
5. Create database (`officedatabase.sql`)  
   Run inside MySQL container:
   ```bash
   docker exec -i mysql-1 mysql -uadmin -p2314 -e "CREATE DATABASE IF NOT EXISTS officedatabase;"
   ```
6. Import schema
   ```bash
   docker exec -i mysql-1 mysql -uadmin -p2314 officedatabase < WebsiteCompany/officedatabase.sql
   ```
   Or use **phpMyAdmin** Import tab to upload `officedatabase.sql` in http://localhost:8080
   
## ▶️ Backend Setup (financial-api)
1. Navigate to backend
   ```bash
   cd financial-api
   ```
2. Install dependencies
   ```bash
   npm install
   ```
3. Start backend
    ```bash
    node index.js
    ```
    **API runs at: http://localhost:3000**
   
## 🖥️ Frontend Setup (Frontend)
1. Navigate to frontend
   ```bash
   cd Frontend
   ```
2. Install dependencies
   ```bash
   npm install
   ```
3. Start frontend
   ```bash
   npm start
   ```
   **Would you like to run the app on another port instead? » (Y/n) `Y`**  
   **Runs at: http://localhost:3001**

## 🖥️ Frontend Customer Setup (FrontendCustomer)
1. Navigate to frontend-customer
   ```bash
   cd FrontendCustomer
   ```
2. Install dependencies
   ```bash
   npm install
   ```
3. Start frontend-customer
   ```bash
   npm start
   ```
   **Would you like to run the app on another port instead? » (Y/n) `Y`**  
   **Runs at: http://localhost:3002**

## 🖥️ Frontend Thai Tax Law Setup (FrontendThaiTax-Law)
1. Navigate to frontend-thai-tax-law
   ```bash
   cd FrontendThaiTax-Law
   ```
2. Install dependencies
   ```bash
   npm install
   ```
3. Start frontend-thai-tax-law
   ```bash
   npm start
   ```
   **Would you like to run the app on another port instead? » (Y/n) `Y`**  
   **Runs at: http://localhost:3003**
