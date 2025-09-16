const express = require('express');
const request = require('supertest');

// Mock auth to inject a user
jest.mock('../middleware/authenticateToken', () => (req, res, next) => {
  req.user = { id: 1, role: 'admin', username: 'tester' };
  next();
});

// Mock DB pool with programmable sequences
jest.mock('../db', () => require('./mocks/dbMock'));
const db = require('../db');

// Mount router under test
// Mock number generators
jest.mock('../utils/sequenceGenerator', () => ({
  generateQuotationNoPerCompanyTeam: jest.fn(async () => 'Q-TEST-0001'),
  generateInvoiceNo: jest.fn(async () => 'INV-TEST-0001'),
  generateInvoiceNoPerCompanyTeam: jest.fn(async () => 'INV-TEST-0001'),
}));

const quotationsRouter = require('../routes/quotationsUpdate');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.set('io', { emit: jest.fn() });
  app.use('/api/quotations', quotationsRouter);
  return app;
}

describe('Quotations routes', () => {
  test('GET /api/quotations lists quotations for team', async () => {
    const app = buildApp();

    // Sequence of DB queries for this endpoint
    // 1) team membership check
    // 2) listing rows
    // 3) count total
    db.__setDbQuerySequence([
      // teams_users membership
      [{ one: 1 }],
      // rows result
      [{ id: 101, company_id: 1, team_id: 2, quotation_no: 'Q-0001', subtotal: 100, vat: 7, total: 107 }],
      // count result
      [{ total: 1 }],
    ]);

    const res = await request(app)
      .get('/api/quotations')
      .set('Authorization', 'Bearer token')
      .query({ company_id: 1, team_id: 2, page: 1, limit: 10 });

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.total).toBe(1);
    expect(res.body.data[0].quotation_no).toBe('Q-0001');
  });

  test('PUT /api/quotations/:id/status cancel', async () => {
    const app = buildApp();

    // ensureQuotationAccess queries (db)
    // 1) SELECT team_id FROM quotations WHERE id = ?
    // 2) SELECT 1 FROM teams_users WHERE user_id = ? AND team_id = ?
    // status route reads row
    db.__setDbQuerySequence([
      [{ team_id: 2 }],
      [{ one: 1 }],
      [{ id: 77, company_id: 1, team_id: 2, is_invoice: 0, invoice_status: null, invoice_ref: null, quotation_status: 'sent' }],
    ]);

    // Archive connection queries
    // 1) SELECT * FROM quotations WHERE id = ?
    // 2) INSERT cancelled_quotations
    // 3) SELECT * FROM quotation_items WHERE quotation_id = ?
    db.__setConnQuerySequence([
      [{ id: 77, company_id: 1, team_id: 2, quotation_no: 'Q-0001', subtotal: 100, vat: 7, total: 107 }],
      [{ insertId: 1 }],
      [],
    ]);

    const res = await request(app)
      .put('/api/quotations/77/status')
      .set('Authorization', 'Bearer token')
      .send({ status: 'cancelled' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.is_invoice).toBeDefined();
  });

  test('POST /api/quotations creates quotation with items', async () => {
    const app = buildApp();

    // Connection sequence:
    // 1) INSERT quotation (returns insertId)
    // 2..n) INSERT items (ignored result)
    // last) SELECT new quotation
    db.__setConnQuerySequence([
      [{ insertId: 200 }],
      [{}], [{}], // two items
      [{ id: 200, quotation_no: 'Q-TEST-0001', company_id: 1, team_id: 2 }],
    ]);

    const payload = {
      company_id: 1,
      team_id: 2,
      quotation_date: '2025-08-01',
      customer_name: 'ACME',
      items: [
        { description: 'A', quantity: 1, unit_price: 100, item_vat_percent: 7 },
        { description: 'B', quantity: 2, unit_price: 50, item_vat_percent: 7 },
      ],
    };

    const res = await request(app)
      .post('/api/quotations')
      .set('Authorization', 'Bearer token')
      .send(payload);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.quotation_no).toBe('Q-TEST-0001');
  });

  test('GET /api/quotations/:id returns quotation with items', async () => {
    const app = buildApp();
    db.__setDbQuerySequence([
      // get quotation
      [{ id: 5, company_id: 1, team_id: 2, quotation_no: 'Q-TEST-0002' }],
      // get items
      [
        { id: 1, quotation_id: 5, description: 'A' },
        { id: 2, quotation_id: 5, description: 'B' },
      ],
    ]);

    const res = await request(buildApp())
      .get('/api/quotations/5')
      .set('Authorization', 'Bearer token');
    expect(res.status).toBe(200);
    expect(res.body.items?.length).toBe(2);
  });

  test('PUT /api/quotations/:id updates quotation and items', async () => {
    const app = buildApp();
    db.__setConnQuerySequence([
      // UPDATE quotation
      [{}],
      // DELETE old items
      [{}],
      // INSERT items (2)
      [{}], [{}],
      // SELECT updated
      [{ id: 9, quotation_no: 'Q-TEST-0009' }],
    ]);

    const res = await request(app)
      .put('/api/quotations/9')
      .set('Authorization', 'Bearer token')
      .send({
        quotation_date: '2025-08-02',
        customer_name: 'ACME',
        items: [
          { description: 'X', quantity: 1, unit_price: 10, item_vat_percent: 7 },
          { description: 'Y', quantity: 2, unit_price: 5, item_vat_percent: 7 },
        ],
      });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  test('DELETE /api/quotations/:id cancels quotation', async () => {
    const app = buildApp();
    db.__setConnQuerySequence([
      // chk row
      [{ quotation_status: 'sent', is_invoice: 0, invoice_status: null, rc: 0 }],
      // select for archive
      [{ id: 77, company_id: 1, team_id: 2 }],
      // insert archive header
      [{ insertId: 1 }],
      // select items
      [],
      // update status
      [{}],
    ]);

    const res = await request(app)
      .delete('/api/quotations/77')
      .set('Authorization', 'Bearer token');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  test('GET /api/quotations/summary returns aggregates', async () => {
    const app = buildApp();
    db.__setDbQuerySequence([
      [{ total_quotations: 2, total_amount: 100, total_discount: 0, total_vat: 7, total_wht: 0 }],
      [{ this_month_total: 50 }],
      [{ status: 'draft', count: 1 }],
    ]);
    const res = await request(app)
      .get('/api/quotations/summary')
      .set('Authorization', 'Bearer token')
      .query({ team_id: 2, company_id: 1 });
    expect(res.status).toBe(200);
    expect(res.body.this_month_total).toBeDefined();
  });

  test('POST /api/quotations/export-details returns rows', async () => {
    const app = buildApp();
    db.__setDbQuerySequence([
      [
        { quotation_id: 1, item_id: 10, description: 'item' },
      ],
    ]);
    const res = await request(app)
      .post('/api/quotations/export-details')
      .set('Authorization', 'Bearer token')
      .send({ ids: [1] });
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});
