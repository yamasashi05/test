const express = require('express');
const request = require('supertest');

jest.mock('../middleware/authenticateToken', () => (req, res, next) => {
  req.user = { id: 1, role: 'admin', username: 'tester' };
  next();
});

jest.mock('../db', () => require('./mocks/dbMock'));
const db = require('../db');

jest.mock('../utils/sequenceGenerator', () => ({
  generateInvoiceNoPerCompanyTeam: jest.fn(async () => 'INV-TEST-0100'),
}));

const invoicesRouter = require('../routes/invoicesUpdate');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.set('io', { emit: jest.fn() });
  app.use('/api/invoices', invoicesRouter);
  return app;
}

describe('Invoices routes', () => {
  test('POST /api/invoices creates invoice with items', async () => {
    const app = buildApp();

    // teams_users check
    db.__setDbQuerySequence([[{ one: 1 }]]);

    // Connection sequence: insert invoice, insert 2 items, select invoice
    db.__setConnQuerySequence([
      [{ insertId: 501 }],
      [{}], [{}],
      [{ id: 501, invoice_ref: 'INV-TEST-0100' }],
    ]);

    const res = await request(app)
      .post('/api/invoices')
      .set('Authorization', 'Bearer token')
      .send({
        company_id: 1,
        team_id: 2,
        invoice_date: '2025-08-01',
        due_date: '2025-08-15',
        customer_name: 'ACME',
        items: [
          { description: 'X', quantity: 1, unit_price: 10, item_vat_percent: 7 },
          { description: 'Y', quantity: 2, unit_price: 5, item_vat_percent: 7 },
        ],
      });
    expect(res.status).toBe(200);
    expect(res.body.invoice_ref).toBe('INV-TEST-0100');
  });

  test('GET /api/invoices lists invoices', async () => {
    const app = buildApp();
    db.__setDbQuerySequence([
      // rows
      [{ id: 1, invoice_ref: 'INV-1' }],
      // count
      [{ total: 1 }],
    ]);
    const res = await request(app)
      .get('/api/invoices')
      .set('Authorization', 'Bearer token')
      .query({ company_id: 1, team_id: 2, page: 1, limit: 10 });
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
  });

  test('GET /api/invoices/:id returns invoice with items', async () => {
    const app = buildApp();
    db.__setDbQuerySequence([
      // ensure access
      [{ team_id: 2 }],
      [{ one: 1 }],
      // invoice row
      [{ id: 9, is_invoice: 1 }],
      // items
      [{ id: 101, quotation_id: 9 }],
    ]);
    const res = await request(app)
      .get('/api/invoices/9')
      .set('Authorization', 'Bearer token');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.items)).toBe(true);
  });

  test('DELETE /api/invoices/:id cancels invoice when no receipts', async () => {
    const app = buildApp();

    // ensureInvoiceAccess: team and membership
    db.__setDbQuerySequence([
      [{ team_id: 2 }],
      [{ one: 1 }],
    ]);

    // Connection sequence:
    // 1) SELECT rc
    // 2) SELECT invoice row
    // 3) INSERT cancelled_invoices
    // 4) SELECT quotation_items
    // 5) UPDATE invoice_status
    db.__setConnQuerySequence([
      [{ rc: 0 }],
      [{ id: 55, company_id: 1, team_id: 2, is_invoice: 1, invoice_ref: 'INV-0001', subtotal: 100, vat: 7, total: 107 }],
      [{ insertId: 10 }],
      [],
      [],
    ]);

    const res = await request(app)
      .delete('/api/invoices/55')
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  test('PUT /api/invoices/:id updates invoice and items', async () => {
    const app = buildApp();
    db.__setDbQuerySequence([
      // ensure access queries
      [{ team_id: 2 }],
      [{ one: 1 }],
    ]);
    db.__setConnQuerySequence([
      // UPDATE invoice
      [{}],
      // DELETE items
      [{}],
      // INSERT items (2)
      [{}], [{}],
    ]);
    const res = await request(app)
      .put('/api/invoices/9')
      .set('Authorization', 'Bearer token')
      .send({
        invoice_date: '2025-08-02',
        customer_name: 'ACME',
        items: [
          { description: 'A', quantity: 1, unit_price: 1 },
          { description: 'B', quantity: 2, unit_price: 2 },
        ],
      });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  test('DELETE /api/invoices/:id/items/:itemId deletes item', async () => {
    const app = buildApp();
    db.__setDbQuerySequence([
      // ensure access queries
      [{ team_id: 2 }],
      [{ one: 1 }],
      // delete
      [{ affectedRows: 1 }],
    ]);
    const res = await request(app)
      .delete('/api/invoices/9/items/3')
      .set('Authorization', 'Bearer token');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});
