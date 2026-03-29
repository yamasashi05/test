require("dotenv").config();

const pool = require("../db").promise();
const {
  classifySourceFile,
  mergeMetadataWithClassification,
} = require("../services/reporting/sourceDocumentClassifier");

async function main() {
  const [rows] = await pool.query(
    `SELECT id, source_role, source_kind, original_name, storage_path, mime_type, metadata_json
     FROM source_documents
     ORDER BY id ASC`
  );

  let updated = 0;
  let skipped = 0;

  for (const row of rows) {
    if (!row.storage_path) {
      skipped += 1;
      continue;
    }

    try {
      const classification = await classifySourceFile({
        filePath: row.storage_path,
        originalName: row.original_name || null,
        mimeType: row.mime_type || null,
        explicitSourceRole: row.source_role || null,
      });

      const nextMetadata = mergeMetadataWithClassification(row.metadata_json, classification);
      await pool.query(
        `UPDATE source_documents
         SET metadata_json = ?
         WHERE id = ?`,
        [JSON.stringify(nextMetadata), Number(row.id)]
      );
      updated += 1;
      console.log(
        `[updated] source_document=${row.id} role=${row.source_role} canonical=${classification.canonical_role} parser=${classification.recommended_parser_key}`
      );
    } catch (err) {
      skipped += 1;
      console.warn(`[skipped] source_document=${row.id} reason=${err.message}`);
    }
  }

  console.log(JSON.stringify({ total: rows.length, updated, skipped }, null, 2));
  await pool.end();
}

main().catch(async (err) => {
  console.error("backfillSourceDocumentClassification failed:", err);
  try {
    await pool.end();
  } catch {}
  process.exit(1);
});
