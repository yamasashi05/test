# OA Office Company Website

Modern financial dashboard with OCR-assisted bank statement parsing and payment matching.
Includes a Node.js REST API, an internal admin React app, and a customer-facing React app.

## 🧩 Stack
- React Admin Frontend (`Frontend`)
- React Customer Frontend (`FrontendCustomer`)
- Node.js Backend API (`financial-api`)
- MySQL 5.7 + phpMyAdmin
- Docker Compose (development and deployment)

## 📁 Repository Structure
- `financial-api`: Express API, OCR, business logic, DB access
- `Frontend`: Admin dashboard (React + NGINX container)
- `FrontendCustomer`: Customer portal (React + NGINX container)
- `docker-compose.yml`: Orchestrates MySQL, phpMyAdmin, backend, and both frontends

## 🚀 Quick Start (Docker)
1) Create backend env file
   - Copy and adjust variables:
     - Windows PowerShell: `Copy-Item financial-api/.env.example financial-api/.env`
     - bash: `cp financial-api/.env.example financial-api/.env`
   - For Docker, set at minimum in `financial-api/.env`:
     - `DB_HOST=mysql`
     - `DB_USER=admin`
     - `DB_PASSWORD=2314` (matches `docker-compose.yml` defaults)
     - `DB_NAME=officedatabase`
     - `PORT=3000`
     - `JWT_SECRET=<set-a-strong-secret>`

2) Configure frontend API URL (host-accessible)
   - File: `Frontend/.env`
   - Local example: `REACT_APP_API_URL=http://localhost:3000`
   - Production example: `REACT_APP_API_URL=https://api.ornthai.com`

3) Build and run
```bash
docker-compose up -d --build
```

4) Services
- Backend API: `http://localhost:3000`
- Admin Frontend: `http://localhost:3001`
- Customer Frontend: `http://localhost:3002`
- phpMyAdmin: `http://localhost:8080` (host: `mysql`, user: `admin`, password: `2314`)

5) 🛠️ Common Docker commands
- View logs: `docker-compose logs -f backend`
- Stop & remove: `docker-compose down`
- Rebuild only backend: `docker-compose build backend && docker-compose up -d backend`

## 💻 Local Development (without Docker)
Backend (`financial-api`):
- Install deps: `npm install`
- Env (example for local MySQL):
  - `DB_HOST=localhost`, `DB_USER=root`, `DB_PASSWORD=`, `DB_NAME=officedatabase`
  - `PORT=3000`, `JWT_SECRET=<secret>`
- Start dev: `npm run dev`

Admin Frontend (`Frontend`):
- `npm install`
- Set `Frontend/.env`: `REACT_APP_API_URL=http://localhost:3000`
- `npm start` (defaults to port 3000; if conflicting, CRA will prompt to use next port)

Customer Frontend (`FrontendCustomer`):
- `npm install`
- Ensure it points to the same API base if applicable (via env or config)
- `npm start`

## 🔐 Environment Variables (Backend)
The backend supports additional optional variables for email, third-party APIs, etc.
Do not commit secrets. Use `.env` locally and deployment secrets in your platform.
- Core: `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `PORT`, `JWT_SECRET`
- Optional: `EMAIL_USER`, `EMAIL_PASS`, `CLIENT_URL`, external API keys (e.g., OCR/Lang/Chat)

## 📝 Notes
- MySQL data is persisted in the `mysql_data` Docker volume.
- OCR traineddata files are included in `financial-api` (e.g., `eng.traineddata`, `tha.traineddata`).
- If you change frontend `.env`, rebuild that service so the value is baked into the bundle.

## ❗ Troubleshooting
- Frontend can't reach API in Docker: ensure `Frontend/.env` points to `http://localhost:3000` (browser resolves via host port mapping).
- DB connection errors in Docker: verify `DB_HOST=mysql` and credentials match `docker-compose.yml`.
- Port conflicts: stop local MySQL or change published ports in `docker-compose.yml`.

## 🌐 Production URLs (ornthai.com)
- Website: https://ornthai.com
- API: https://api.ornthai.com
