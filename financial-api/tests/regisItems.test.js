const request = require("supertest");
const app = require("../app");
const db = require("./mocks/db");

jest.mock("../db");

beforeEach(() => {
  db.promise.mockReturnValue({
    query: jest.fn()
  });
});

describe("Regis Items API Tests", () => {

  // GET /
  test("GET /api/regis-items -> should return items list", async () => {
    db.promise().query.mockResolvedValue([[{ id: 1, regis_id: 10 }]]);

    const res = await request(app)
      .get("/api/regis-items")
      .set("Authorization", "Bearer mocktoken");

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBe(1);
  });

  // GET /:id
  test("GET /api/regis-items/1 -> return item by id", async () => {
    db.promise().query.mockResolvedValue([[{ id: 1, regis_id: 10 }]]);

    const res = await request(app)
      .get("/api/regis-items/1")
      .set("Authorization", "Bearer mocktoken");

    expect(res.statusCode).toBe(200);
    expect(res.body.data.id).toBe(1);
  });

  test("GET /api/regis-items/999 -> not found", async () => {
    db.promise().query.mockResolvedValue([[]]);

    const res = await request(app)
      .get("/api/regis-items/999")
      .set("Authorization", "Bearer mocktoken");

    expect(res.statusCode).toBe(404);
    expect(res.body.success).toBe(false);
  });

  // POST /
  test("POST /api/regis-items -> create new item", async () => {
    db.promise().query.mockResolvedValue([{ insertId: 50 }]);

    const res = await request(app)
      .post("/api/regis-items")
      .set("Authorization", "Bearer mocktoken")
      .send({
        regis_id: 10,
        product_code: "P-001",
        quantity: 2,
        amount: 100,
        description: "test"
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.id).toBe(50);
  });

  // PUT /
  test("PUT /api/regis-items/1 -> update item", async () => {
    db.promise().query.mockResolvedValue([{ affectedRows: 1 }]);

    const res = await request(app)
      .put("/api/regis-items/1")
      .set("Authorization", "Bearer mocktoken")
      .send({
        regis_id: 10,
        product_code: "P-002",
        quantity: 1,
        amount: 300,
        description: "updated"
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.message).toBe("แก้ไขข้อมูลสำเร็จ");
  });

  test("PUT /api/regis-items/999 -> update not found", async () => {
    db.promise().query.mockResolvedValue([{ affectedRows: 0 }]);

    const res = await request(app)
      .put("/api/regis-items/999")
      .set("Authorization", "Bearer mocktoken")
      .send({
        regis_id: 10,
        product_code: "P-002",
        quantity: 1,
        amount: 300
      });

    expect(res.statusCode).toBe(404);
  });

  // DELETE
  test("DELETE /api/regis-items/1 -> delete success", async () => {
    db.promise().query.mockResolvedValue([{ affectedRows: 1 }]);

    const res = await request(app)
      .delete("/api/regis-items/1")
      .set("Authorization", "Bearer mocktoken");

    expect(res.statusCode).toBe(200);
    expect(res.body.data.id).toBe("1");
  });

  test("DELETE /api/regis-items/999 -> delete failed", async () => {
    db.promise().query.mockResolvedValue([{ affectedRows: 0 }]);

    const res = await request(app)
      .delete("/api/regis-items/999")
      .set("Authorization", "Bearer mocktoken");

    expect(res.statusCode).toBe(404);
  });
});
