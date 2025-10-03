# Developer Guide

## Repos & Branches
- `main` (release), `dev` (integration), `feature/<scope>`

## Code Quality
- ESLint + Prettier (format on save)
- Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`)
- PR checklist: build/lint/tests pass; screenshots for UI changes; docs updated

## Project Layout
- `financial-api/src/{routes,controllers,services,models,middlewares,utils}`
- React apps: `src/{pages,components,services,store,hooks}`

## Testing
- Unit/Integration: jest/vitest
- E2E (optional): Playwright
