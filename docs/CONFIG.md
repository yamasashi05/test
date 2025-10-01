# Configuration

## Backend — `financial-api/.env.example`
```env
PORT=3000
NODE_ENV=development
TZ=Asia/Bangkok
CORS_ORIGIN=http://localhost:3001,http://localhost:3002,http://localhost:3003
DB_HOST=mysql
DB_PORT=3306
DB_USER=admin
DB_PASSWORD=2314
DB_NAME=officedatabase
JWT_SECRET=change_me_strong

# Optional
EMAIL_USER=
EMAIL_PASS=
OPENAI_API_KEY=
GEMINI_API_KEY=
IAPP_API_KEY=
LINE_CHANNEL_ACCESS_TOKEN=
LINE_CHANNEL_SECRET=
BASE_URL=http://localhost:3000
API_BASE_URL=http://localhost:3000/api
TIMESHEET_BASE_URL=http://localhost:3000/api
CRON_BEARER=
REMINDER_HMAC_SECRET=
```

## Admin Frontend — `Frontend/.env.example`
```env
REACT_APP_API_URL=http://localhost:3000
REACT_APP_BILLING_BASE_URL=http://localhost:3000
PORT=3001
```

## Customer Frontend — `FrontendCustomer/.env.example`
```env
REACT_APP_API_URL=http://localhost:3000
PORT=3002
```

## Public Website — `FrontendThaiTax-Law/.env.example`
```env
REACT_APP_API_URL=http://localhost:3000
PORT=3003
```

## Docker Compose
- Backend service name connects to DB host `mysql`
- All services set `TZ=Asia/Bangkok`

## Makefile (optional)
```makefile
up:
	docker compose up -d --build
down:
	docker compose down
logs:
	docker compose logs -f backend
migrate:
	docker compose exec backend npm run db:migrate
seed:
	docker compose exec backend npm run db:seed
```
