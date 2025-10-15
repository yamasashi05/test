## Purpose
Route AI agents to the curated written docs (`README.md` + `docs/`) so they can answer most questions without spelunking through code. Treat those files as the source of truth; only fall back to source inspection when the docs are silent or inconsistent.

## Quick plan for an agent
- Start with the root `README.md` (sections **1–5**) for product context, tech stack, configuration requirements, and day-to-day workflows.
- Use the `docs/` folder for deep dives: skim the table below to pick the right file before opening random source files.
- When working in a specific frontend, check its local README (`Frontend/README.md` if present, `FrontendCustomer/README.md`, `FrontendThaiTax-Law/README.md`) for runtime commands and CRA expectations.
- After consulting README + docs, only open implementation files (e.g., `financial-api/index.js`, `docker-compose.yml`) to confirm details or resolve discrepancies.

## Documentation map
- `README.md`
  - **2) Tech Stack** — overview of backend, admin frontend, customer sites, and shared libraries.
  - **3) Configuration Files** — links to every `.env.example`, docker-compose wiring, and service ports.
  - **4) Installation & Deployment** — canonical local/Docker workflows; defer to this before running ad-hoc commands.
  - **5) Developer Guide & Api Document** — route organization, JWT & Socket.IO conventions, domain flows.
  - **7–10** — shipped features, backlog, known issues, and recommended next steps to guide prioritization.
  - **12) System Maps & Flowcharts** — architecture diagrams for OA/Oaaudit/TTL; use for data-flow questions.
- `docs/CONFIG.md` — canonical env variables, per-service `.env` templates, docker make targets.
- `docs/INSTALL.md` — step-by-step setup, DB import/export guidance, per-service start scripts.
- `docs/API.md` — high-level endpoints and expected request/response contracts.
- `docs/DEV_GUIDE.md` — coding standards, folder structure, commit conventions.
- `docs/OPS.md` — operational tasks (backups, log inspection, cron checks) and when to escalate.
- `docs/ROADMAP.md` — near-term feature priorities; aligns with README backlog.
- `docs/SECURITY.md` — handling of secrets, auth policies, incident response contacts.
- `docs/ERD.mmd` — Mermaid ERD for the primary database; render when schema questions arise.

## Service-level notes
- React apps (`Frontend`, `FrontendCustomer`, `FrontendThaiTax-Law`) are Create React App projects; their READMEs list the available `npm` scripts (`start`, `test`, `build`, `eject`). Follow those unless `README.md` or `docs/INSTALL.md` says otherwise.
- The backend relies on MySQL + Socket.IO auth; configuration expectations are already captured in `docs/CONFIG.md` and `README.md`. Update those first if you introduce new env vars or ports.

## Troubleshooting workflow
- Environment or runtime issues: check `README.md` → **9) Known Issues** and `docs/OPS.md` before altering code.
- API behavior questions: confirm against `docs/API.md`; only inspect `financial-api/routes/*` if the documented contract is outdated.
- Database/schema questions: read `docs/ERD.mmd` (render via Mermaid) and any notes in `docs/CONFIG.md`.

## When to ask humans
- Credentials missing from `.env` templates.
- Infra changes not reflected in `README.md`/`docs/OPS.md`.
- Business logic decisions not captured in `docs/ROADMAP.md` or the README backlog.

## Keeping docs authoritative
- Every new workflow, dependency, or env var must land in the appropriate doc (README section or file under `docs/`) before merging code.
- If you find mismatches between docs and reality, fix the docs first or in the same change set, then leave a short note in your PR/commit.
