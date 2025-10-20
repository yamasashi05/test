// Jest mock for mysql2 pool used by routes via ../db
// Provides programmable sequences per test.

let dbQueryQueue = [];
let connQueryQueue = [];

function wrapRows(rows) {
  // Mimic mysql2: queries resolve to [rows]
  return [rows];
}

const connection = {
  async beginTransaction() {},
  async commit() {},
  async rollback() {},
  release() {},
  async query(sql, params) {
    if (connQueryQueue.length) {
      const next = connQueryQueue.shift();
      return wrapRows(next);
    }
    // default empty
    return wrapRows([]);
  },
};

const mockDb = {
  __setDbQuerySequence(seq) { dbQueryQueue = Array.from(seq); },
  __setConnQuerySequence(seq) { connQueryQueue = Array.from(seq); },
  promise() { return this; },
  async query(sql, params) {
    if (dbQueryQueue.length) {
      const next = dbQueryQueue.shift();
      return wrapRows(next);
    }
    return wrapRows([]);
  },
  async getConnection() {
    return connection;
  },
};

module.exports = mockDb;

