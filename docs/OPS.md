# Ops & Troubleshooting

## Security
- Rotate secrets regularly (email, OpenAI/Gemini, LINE)
- Restrict CORS origins to real domains
- Lock down phpMyAdmin (IP allowlist/private network)
- Least-privilege DB users (separate from root)

## Operational Notes
- Frontend `.env` changes require rebuild
- In Docker, use DB host `mysql`, not `localhost`
- Public webhooks open; other `/api/*` behind role gate

## Troubleshooting
- Frontend → API fails: check `REACT_APP_API_URL`
- DB connect error (Docker): `DB_HOST=mysql`, credentials match compose
- CORS blocked: add origins to `CORS_ORIGIN`
- Port conflicts: adjust compose ports or stop local services
