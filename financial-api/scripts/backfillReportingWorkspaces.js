const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const pool = require("../db").promise();
const {
  bootstrapWorkspaceFromLegacyExcelFile,
  registerLegacyPriorSource,
} = require("../services/reporting/reportingWorkspaceService");

async function main() {
  const limit = Number(process.argv[2] || 50);

  const [excelFiles] = await pool.query(
    `SELECT id, customer_id, financial_year
     FROM excel_files
     WHERE customer_id IS NOT NULL
       AND customer_id <> 0
       AND financial_year IS NOT NULL
       AND financial_year <> 0
     ORDER BY id ASC
     LIMIT ?`,
    [limit]
  );

  for (const file of excelFiles) {
    try {
      const payload = await bootstrapWorkspaceFromLegacyExcelFile({
        legacyExcelFileId: file.id,
        financialYear: file.financial_year,
        createdBy: null,
      });
      console.log("[backfill/current]", {
        fileId: file.id,
        workspaceId: payload.workspace.id,
        companyId: payload.workspace.company_id,
        financialYear: payload.workspace.financial_year,
      });
    } catch (err) {
      console.warn("[backfill/current][skip]", { fileId: file.id, message: err.message, code: err.code || null });
    }
  }

  const [workspaces] = await pool.query(
    `SELECT id, company_id, financial_year
     FROM reporting_workspaces
     ORDER BY id ASC
     LIMIT ?`,
    [limit]
  );

  for (const workspace of workspaces) {
    const [[priorSource]] = await pool.query(
      `SELECT id
       FROM fs_source_files
       WHERE company_id = ?
         AND financial_year = ?
       ORDER BY
         CASE
           WHEN file_role = 'prev_tb_xlsx' THEN 0
           WHEN file_role = 'prev_fs_xlsx' THEN 1
           WHEN file_role = 'prev_fs_pdf' THEN 2
           ELSE 9
         END,
         id ASC
       LIMIT 1`,
      [workspace.company_id, workspace.financial_year - 1]
    );

    if (!priorSource?.id) continue;

    try {
      const payload = await registerLegacyPriorSource({
        workspaceId: workspace.id,
        legacyFsSourceFileId: priorSource.id,
        createdBy: null,
      });
      console.log("[backfill/prior]", {
        workspaceId: payload.workspace.id,
        priorSourceDocumentId: payload.workspace.prior_source_document_id,
      });
    } catch (err) {
      console.warn("[backfill/prior][skip]", {
        workspaceId: workspace.id,
        sourceFileId: priorSource.id,
        message: err.message,
        code: err.code || null,
      });
    }
  }
}

main()
  .then(() => {
    console.log("backfill reporting workspaces completed");
    process.exit(0);
  })
  .catch((err) => {
    console.error("backfill reporting workspaces failed:", err);
    process.exit(1);
  });
