const request = require("supertest");
const express = require("express");

// Mock modules before requiring the router
jest.mock("../db", () => require("../mocks/db"));
jest.mock("../middleware/authenticateToken", () => require("../mocks/authenticateToken"));

const db = require("../db");
const router = require("../routes/registrationChecklists");

let app;
beforeAll(() => {
  app = express();
  app.use(express.json());
  // Attach a fake Socket.IO instance so `req.app.get('io')` works
  app.set("io", { emit: jest.fn() });
  app.use("/", router);
});

beforeEach(() => {
  jest.clearAllMocks();
});

describe("GET /", () => {
  it("should return 400 if month is missing", async () => {
    const res = await request(app).get("/");
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Missing month" });
  });

  it("should return data when month is valid", async () => {
    db.query.mockResolvedValueOnce([
      [{ id: 1, company_id: 2, year: 2025, month: 8 }]
    ]);

    const res = await request(app).get("/").query({ month: "2025-08" });

    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ id: 1, company_id: 2, year: 2025, month: 8 }]);
    expect(db.query).toHaveBeenCalled();
  });
});

describe("POST /", () => {
  it("should return 400 if missing required fields", async () => {
    const res = await request(app).post("/").send({});
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Missing required fields" });
  });

  it("should insert a new header if not exists", async () => {
    // 1st query (check header) returns empty
    db.query.mockResolvedValueOnce([[]]);
    // 2nd query (insert header) returns insertId
    db.query.mockResolvedValueOnce([{ insertId: 2 }]);
    // 3rd query (insert checklist)
    db.query.mockResolvedValueOnce([{}]);

    const res = await request(app).post("/").send({
      company_id: 1,
      month: "2025-08",
      item_type: "invoice",
      prepared_by: "John",
      invoice_by: "Mary",
      remarks: "Test"
    });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true });
    expect(db.query).toHaveBeenCalled();
  });
});

describe("DELETE /", () => {
  it("should return 400 if missing fields", async () => {
    const res = await request(app).delete("/").send({});
    expect(res.status).toBe(400);
  });

  it("should return 404 if header not found", async () => {
    db.query.mockResolvedValueOnce([[null]]);
    const res = await request(app).delete("/").send({
      company_id: 1,
      item_type: "invoice",
      month: "2025-08"
    });
    expect(res.status).toBe(404);
  });

  it("should delete checklist if header found", async () => {
    db.query.mockResolvedValueOnce([[{ id: 5 }]]);
    db.query.mockResolvedValueOnce([{}]);

    const res = await request(app).delete("/").send({
      company_id: 1,
      item_type: "invoice",
      month: "2025-08"
    });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: "Deleted" });
  });
});

describe("POST /start", () => {
  it("should return 400 if missing required fields", async () => {
    const res = await request(app).post("/start").send({});
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Missing required fields" });
  });

  it("should return 404 if header not found", async () => {
    db.query.mockResolvedValueOnce([[null]]); // no header found
    const res = await request(app)
      .post("/start")
      .send({ company_id: 1, item_type: "invoice", prepared_by: "John", month: "2025-08" });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Header not found" });
  });

  it("should start timer successfully", async () => {
    db.query
      .mockResolvedValueOnce([ [ { id: 10 } ] ]) // header found
      .mockResolvedValueOnce([ {} ]); // update checklist

    const res = await request(app)
      .post("/start")
      .send({ company_id: 1, item_type: "invoice", prepared_by: "John", month: "2025-08" });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe("Timer started");
    expect(res.body).toHaveProperty("start_time");
    expect(db.query).toHaveBeenCalledTimes(2);
  });
});

describe("POST /finish", () => {
  it("should return 400 if missing required fields", async () => {
    const res = await request(app).post("/finish").send({});
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Missing required fields" });
  });

  it("should return 404 if header not found", async () => {
    db.query.mockResolvedValueOnce([[null]]);
    const res = await request(app)
      .post("/finish")
      .send({ company_id: 1, item_type: "invoice", month: "2025-08", start_time: "2025-08-15 12:00:00" });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Header not found" });
  });

  it("should return 404 if checklist not found", async () => {
    db.query
      .mockResolvedValueOnce([[{ id: 10 }]]) // header found
      .mockResolvedValueOnce([{}]) // update checklist
      .mockResolvedValueOnce([[null]]); // checklist not found

    const res = await request(app)
      .post("/finish")
      .send({ company_id: 1, item_type: "invoice", month: "2025-08", start_time: "2025-08-15 12:00:00" });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Checklist not found" });
  });

  it("should finish timer successfully", async () => {
    const fakeStart = new Date(Date.now() - 5000).toISOString().slice(0, 19).replace("T", " ");
    const fakeEnd = new Date().toISOString().slice(0, 19).replace("T", " ");

    db.query
      .mockResolvedValueOnce([[{ id: 10 }]]) // header found
      .mockResolvedValueOnce([{}]) // update checklist
      .mockResolvedValueOnce([[{ start_time: fakeStart, end_time: fakeEnd }]]) // updated record
      .mockResolvedValueOnce([{}]); // update time_gap

    const res = await request(app)
      .post("/finish")
      .send({ company_id: 1, item_type: "invoice", month: "2025-08", start_time: fakeStart });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe("Timer stopped");
    expect(res.body).toHaveProperty("time_gap");
    expect(db.query).toHaveBeenCalledTimes(4);
  });
});
