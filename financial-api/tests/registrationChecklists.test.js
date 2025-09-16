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

const router = require('../routes/registrationChecklists');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.set('io', { emit: jest.fn() });
  app.use('/', router);
  return app;
}

describe('registrationChecklists routes', () => {
  test('GET / returns 400 when month missing', async () => {
    const app = buildApp();
    const res = await request(app).get('/');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Missing month' });
  });

  test('GET / returns enriched rows when month provided', async () => {
    const app = buildApp();
    // One DB query returning a couple of rows with time_gap
    db.__setDbQuerySequence([
      [
        { company_id: 1, header_id: 10, time_gap: '0h 10m 0s' },
        { company_id: 1, header_id: 10, time_gap: '0h 05m 0s' },
        { company_id: 2, header_id: 11, time_gap: '0h 01m 0s' },
      ],
    ]);

    const res = await request(app).get('/').query({ month: '2025-08' });
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    // total_time aggregated per company_id (1 => 15m 0s, 2 => 1m 0s)
    const row1 = res.body.find(r => r.company_id === 1);
    const row2 = res.body.find(r => r.company_id === 2);
    expect(row1).toBeTruthy();
    expect(row1.total_time).toMatch(/15m 0s/);
    expect(row2.total_time).toMatch(/1m 0s/);
  });

  test('POST / missing required fields -> 400', async () => {
    const app = buildApp();
    const res = await request(app).post('/').send({});
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Missing required fields' });
  });

  test('POST / creates header if not exists and upserts checklist', async () => {
    const app = buildApp();
    // Query sequence:
    // 1) header check => []
    // 2) insert header => insertId
    // 3) select existing checklist row => []
    // 4) upsert checklist => {}
    db.__setDbQuerySequence([
      [],
      [{ insertId: 99 }],
      [],
      [{}],
    ]);

    const payload = {
      company_id: 123,
      item_type: 'DBD',
      month: '2025-08',
      invoice_by: '',
      prepared_by: '',
      reviewed_by: '',
      remarks: 'note',
      invoice_fee: 0,
      invoice_service: 0,
    };

    const res = await request(app).post('/').send(payload);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true });
  });

  test('POST /delete 404 when header missing', async () => {
    const app = buildApp();
    // header lookup returns null
    db.__setDbQuerySequence([[null]]);
    const res = await request(app)
      .post('/delete')
      .send({ company_id: 1, item_type: 'DBD', month: '2025-08' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Header not found' });
  });

  test('POST /delete removes checklist when header found', async () => {
    const app = buildApp();
    // header found, then delete
    db.__setDbQuerySequence([[{ id: 10 }], [{}]]);
    const res = await request(app)
      .post('/delete')
      .send({ company_id: 1, item_type: 'DBD', month: '2025-08' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: 'Deleted' });
  });

  test('POST /start returns start_time', async () => {
    const app = buildApp();
    const res = await request(app).post('/start').send({});
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.start_time).toBe('string');
  });

  test('POST /finish requires start_time and returns duration', async () => {
    const app = buildApp();
    const resBad = await request(app).post('/finish').send({});
    expect(resBad.status).toBe(400);
    expect(resBad.body).toEqual({ error: 'Missing start_time' });

    // Valid start_time ~ 5 seconds ago
    const now = new Date();
    now.setSeconds(now.getSeconds() - 5);
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    const start = `${hh}:${mm}:${ss}`;

    const resOk = await request(app).post('/finish').send({ start_time: start });
    expect(resOk.status).toBe(200);
    expect(resOk.body.success).toBe(true);
    expect(resOk.body).toHaveProperty('time_gap');
  });
});

