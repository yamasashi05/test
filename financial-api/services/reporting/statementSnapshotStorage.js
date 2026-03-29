"use strict";

const pool = require("../../db").promise();

let cachedMetadataField;

async function getStatementSnapshotMetadataField() {
  if (cachedMetadataField !== undefined) return cachedMetadataField;

  try {
    const [diagnosticsColumns] = await pool.query(
      `SHOW COLUMNS FROM statement_snapshots LIKE 'diagnostics_json'`
    );
    if (diagnosticsColumns.length > 0) {
      cachedMetadataField = "diagnostics_json";
      return cachedMetadataField;
    }

    const [noteColumns] = await pool.query(
      `SHOW COLUMNS FROM statement_snapshots LIKE 'note'`
    );
    if (noteColumns.length > 0) {
      cachedMetadataField = "note";
      return cachedMetadataField;
    }
  } catch (_err) {
    cachedMetadataField = null;
    return cachedMetadataField;
  }

  cachedMetadataField = null;
  return cachedMetadataField;
}

function serializeStatementSnapshotMetadata(value) {
  if (value == null) return null;
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

module.exports = {
  getStatementSnapshotMetadataField,
  serializeStatementSnapshotMetadata,
};
