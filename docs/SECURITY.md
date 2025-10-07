# Security

- Never commit real secrets; use environment variables and secret stores.
- Rotate API keys/passwords after sharing or incident.
- Enforce HTTPS, strict CORS, rate limits on `/api/auth/*`.
- Add `/healthz` and `/readiness` for probes; avoid sensitive info in responses.
- Review logs for PII; store only necessary data.
