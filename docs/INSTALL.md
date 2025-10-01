# Install & Deploy

## Development (Docker)
1. Copy env templates → `.env` in each app
2. `docker compose up -d --build`
3. (Optional) DB scripts:
```bash
docker compose exec backend npm run db:migrate
docker compose exec backend npm run db:seed
```

## Local (no Docker)
```bash
# Backend
cd financial-api && cp .env.example .env && npm i && npm run dev

# Admin Frontend
cd ../Frontend && cp .env.example .env && npm i && npm start
```

## Staging
1. Set domains & secrets (Secret Manager/host env)  
2. CI builds & pushes images (tagged)  
3. On server:
```bash
docker compose pull && docker compose up -d
docker compose exec backend npm run db:migrate
```
4. Verify `/healthz` and UIs

## Production
- Use versioned tags (e.g., `oaoffice/backend:vX.Y.Z`)  
- Pull, run, migrate, verify health  
- Daily DB backups + retention; tested restore  
- Rollback: keep previous compose + migration rollback
