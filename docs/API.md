# API (Outline)

> Put full details in this file as the API grows.

## Auth
- `POST /api/auth/login` — { email, password } → { token, user }
- `POST /api/auth/register` — (admin)

## OCR
- `POST /api/ocr-results/upload` — multipart (file) → parsed result
- `GET /api/ocr-results` — list parsed docs

## Sales
- `POST /api/quotations` / `POST /api/invoices` / `POST /api/receipts`
- `GET /api/quotations/:id`
- `GET /api/invoices/:id/print`

## Timesheet/SME/Etc.
- See route groups in backend code (`financial-api/routes/*`).
