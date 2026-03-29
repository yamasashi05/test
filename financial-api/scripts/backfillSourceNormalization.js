require("dotenv").config();

const pool = require("../db").promise();
const { normalizeSourceDocument } = require("../services/reporting/sourceNormalizationService");

async function main() {
  const [rows] = await pool.query(
    `SELECT id, source_role, workspace_id
     FROM source_documents
     ORDER BY id ASC`
  );

  let normalized = 0;
  let needsReview = 0;
  let failed = 0;

  for (const row of rows) {
    try {
      const result = await normalizeSourceDocument(row.id, { requestedBy: null });
      if (result.ok) {
        normalized += 1;
      } else {
        needsReview += 1;
      }
      console.log(
        `[normalized] source_document=${row.id} role=${row.source_role} workspace=${row.workspace_id || "null"} state=${result.state} kind=${result.kind}`
      );
    } catch (err) {
      failed += 1;
      console.warn(
        `[failed] source_document=${row.id} role=${row.source_role} reason=${err.message}`
      );
    }
  }

  console.log(
    JSON.stringify(
      {
        total: rows.length,
        normalized,
        needsReview,
        failed,
      },
      null,
      2
    )
  );
}

main()
  .catch((err) => {
    console.error("backfillSourceNormalization failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await pool.end();
    } catch {}
  });
