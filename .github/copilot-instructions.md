## Purpose
Short, actionable guidance for AI coding agents working on this repository so they can get productive quickly.

## Quick plan for an agent
- Read `docker-compose.yml`, `financial-api/index.js`, and `financial-api/db.js` first for runtime wiring.
- Look at `/routes` (backend) and `Frontend`/`FrontendCustomer` (clients) for contract surface (/api/*).
- Inspect `.env.example` files in each service before changing secrets.

## Architecture (big picture)
- Components: `financial-api` (Node.js + Express + Socket.IO), `Frontend` and `FrontendCustomer` (React apps), `mysql` + `phpmyadmin` via Docker Compose.
- Dataflow: frontends call REST endpoints under `/api/*` and subscribe to Socket.IO events (server at port 3000). Backed by MySQL. OCR and export jobs handled by backend using tesseract/puppeteer/pdf libs.
- Why this layout: single backend service exposes many domain routes (accounting, OCR, LINE integration) to keep realtime (Socket.IO) and cron jobs co-located with DB access.

## Key developer workflows & commands
- Local, fastest: copy `.env.example` -> `.env` in `financial-api` and frontends, then use Docker Compose. Example (repo root):

  docker-compose up -d --build

- Service-only: in `financial-api` run `npm install` then `npm run dev` (nodemon). Frontends use `npm start` (react-scripts).
- DB visibility: phpMyAdmin exposed on port 8080 when using Docker Compose.

## Project-specific conventions and patterns
- JWT: backend decodes JWT in a global middleware and sets `req.user` (see `financial-api/index.js`). Invalid tokens => `req.user = { role: 'guest' }`.
- Route protection: index.js applies a role gate allowing public paths (e.g. `/api/auth/login`, `/api/webhook`) and requiring roles ['admin','manager','head','member','employee'] for other APIs.
- Socket.IO auth: token must be sent either as `socket.handshake.auth.token` or as `Authorization: Bearer <token>` header. Successful connect => server joins `user:<username>`; team rooms use `team:<teamId>`.
- Static uploads: server serves `uploads` under both `/uploads` (legacy) and `/media` (current). Check `financial-api/uploads` and `uploads` creation logic in `index.js`.
- Timezone: MySQL pool sets session timezone to `+07:00` (see `financial-api/db.js`) and server logs use Thai locale.

## Integration points & external deps to be aware of
- OCR: traineddata files `financial-api/eng.traineddata` and `financial-api/tha.traineddata` (Tesseract).
- Puppeteer, pdf-parse, pdf-poppler, pdf2pic, sharp used for PDF/image processing in backend.
- LINE webhooks and push: public webhook at `/api/webhook` and several `/api/line*` routes.
- Socket.IO is central for realtime notifications (check `app.set('io', io)` and event names like `checklistUpdated`, `join-team`).

## Files and folders to inspect first (examples)
- `docker-compose.yml` — service ports, volumes, db passwords and default env; maps backend -> 3000, frontend -> 3001, userfrontend -> 3002, phpmyadmin -> 8080.
- `financial-api/index.js` — app bootstrap, middleware ordering (JWT decode, role gate), Socket.IO auth and room naming.
- `financial-api/db.js` — MySQL pool configuration and timezone SQL.
- `financial-api/routes/*` — domain routes; many feature-focused files (ocrKbank_*, ocrBBLbank_*, payment-process, reconcile, etc.).
- `financial-api/.env.example` (if present) — required env vars: JWT_SECRET, DB_HOST/USER/PASSWORD/NAME, FRONTEND_ORIGIN, PORT.
- `financial-api/eng.traineddata` & `financial-api/tha.traineddata` — OCR models; keep with service.
- `exports/` — generated Excel/CSV artifacts and naming patterns (helps infer parser output expectations).

## Debugging tips
- Confirm DB connectivity: `financial-api` logs a successful connection message from `db.js` at startup.
- Socket issues: verify token format and that `FRONTEND_ORIGIN` contains the client origin or `*` for dev in `.env`.
- If uploads aren't visible, check that `uploads` folder exists and permissions (index.js creates it at start if missing).

## Tests & CI
- There are devDependencies for Jest/Mocha but no top-level test harness discovered; search the `routes` folder for unit tests before adding tests.

## Minimal examples for agents
- Socket connect (concept): pass token in auth payload `socket = io(url, { auth: { token: '...JWT...' } })` or set `Authorization: 'Bearer ...'` header.
- To run local full stack: ensure `.env` files, then `docker-compose up -d --build` and watch backend logs for `MySQL connection successful` and the banner from `index.js`.

## When to ask the humans
- Missing env vars or `.env.example` files for a service.
- Clarification about expected production Build vs. Docker Compose behavior.

## Where to add further agent instructions
- If you introduce new services, add required env var examples to `financial-api/.env.example` and mention them here.

---
If anything above is unclear or you want extra examples (socket test script, minimal CURL auth samples, or an examples/ folder), tell me which section to expand.
