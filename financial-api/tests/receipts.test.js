const express = require('express');
const request = require('supertest');

jest.mock('../middleware/authenticateToken', () => (req, res, next) => {
  req.user = { id: 1, role: 'admin', username: 'tester' };
  next();
});

jest.mock('../db', () => require('./mocks/dbMock'));
const db = require('../db');

jest.mock('../utils/sequenceGenerator', () => ({
  generateReceiptNo: jest.fn(async (companyId, teamId, type) => `${type}-TEST-0001`),
}));

const receiptsRouter = require('../routes/receiptsUpdate');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/receipts', receiptsRouter);
  return app;
}

describe('Receipts routes', () => {
  test('GET /api/receipts?invoice_id returns rows', async () => {
    const app = buildApp();

    db.__setDbQuerySequence([
      [{ id: 1, invoice_id: 77, receipt_ref: 'RI-0001', receipt_type: 'RI' }],
    ]);

    const res = await request(app)
      .get('/api/receipts')
      .set('Authorization', 'Bearer token')
      .query({ invoice_id: 77 });

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body[0].receipt_ref).toBe('RI-0001');
  });

  test('POST /api/receipts auto-creates based on VAT flags', async () => {
    const app = buildApp();
    // Invoice lookup (company_id, team_id, vat, vat_percent)
    db.__setDbQuerySequence([
      [{ id: 77, company_id: 1, team_id: 2, vat: 7, vat_percent: 7 }],
      // mixRows count (not mixed)
      [{ cnt_all: 1, cnt_vat: 1, cnt_no_vat: 0 }],
      // existing receipts
      [],
    ]);
    // Connection inserts for types ('RI','TAX') => two inserts
    db.__setConnQuerySequence([
      [{ insertId: 1 }],
      [{ insertId: 2 }],
    ]);

    const res = await request(app)
      .post('/api/receipts')
      .set('Authorization', 'Bearer token')
      .field('invoice_id', '77')
      .field('receipt_date', '2025-08-01')
      .field('payment_method', 'cash')
      .field('amount', '100');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.created?.length).toBe(2);
  });

  test('GET /api/receipts/table returns joined table', async () => {
    const app = buildApp();
    db.__setDbQuerySequence([
      [{ id: 1, receipt_ref: 'RI-1', customer_name: 'ACME' }],
    ]);
    const res = await request(app)
      .get('/api/receipts/table')
      .set('Authorization', 'Bearer token')
      .query({ team_id: 2, company_id: 1, limit: 50 });
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  test('GET /api/receipts/:id returns a receipt', async () => {
    const app = buildApp();
    db.__setDbQuerySequence([
      [{ id: 1, receipt_ref: 'RI-1' }],
    ]);
    const res = await request(app)
      .get('/api/receipts/1')
      .set('Authorization', 'Bearer token');
    expect(res.status).toBe(200);
    expect(res.body.receipt_ref).toBe('RI-1');
  });

  test('GET /api/receipts/invoice/:invoiceId returns receipts for invoice', async () => {
    const app = buildApp();
    db.__setDbQuerySequence([
      [
        { id: 1, invoice_id: 77, receipt_date: '2025-08-01', payment_date: '2025-08-01' },
      ],
    ]);
    const res = await request(app)
      .get('/api/receipts/invoice/77')
      .set('Authorization', 'Bearer token');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('PUT /api/receipts/:id updates a receipt', async () => {
    const app = buildApp();
    db.__setConnQuerySequence([
      [{ id: 5, company_id: 1, team_id: 1, receipt_type: 'RI', receipt_ref: 'RI-OLD' }],
      [{}],
      [{ id: 5, company_id: 1, team_id: 1, receipt_type: 'RE', receipt_ref: 'RE-NEW' }],
    ]);
    const res = await request(app)
      .put('/api/receipts/5')
      .set('Authorization', 'Bearer token')
      .send({ receipt_date: '2025-08-02', amount: 90, receipt_type: 'RE' });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.receipt?.receipt_type).toBe('RE');
  });

  test('DELETE /api/receipts/:id deletes a receipt', async () => {
    const app = buildApp();
    db.__setDbQuerySequence([
      [{}],
    ]);
    const res = await request(app)
      .delete('/api/receipts/5')
      .set('Authorization', 'Bearer token');
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('deleted');
  });

  test('GET /api/receipts/by-invoice/:id returns latest receipt and quotation fields', async () => {
    const app = buildApp();
    db.__setDbQuerySequence([
      [{ id: 9, invoice_id: 77, receipt_ref: 'RI-9' }],
    ]);
    const res = await request(app)
      .get('/api/receipts/by-invoice/77');
    expect(res.status).toBe(200);
    expect(res.body.receipt?.receipt_ref).toBe('RI-9');
  });
});
