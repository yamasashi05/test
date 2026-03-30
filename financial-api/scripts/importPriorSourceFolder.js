const { importPriorSourceFolder } = require("../services/reporting/reportingWorkspaceService");

function hasFlag(flag) {
  return process.argv.includes(flag);
}

async function main() {
  const folderPath = process.argv[2];

  if (!folderPath) {
    console.error("Usage: node scripts/importPriorSourceFolder.js <folder_path> [--dry-run] [--no-attach] [--no-source-documents] [--no-skip-existing]");
    process.exit(1);
  }

  const result = await importPriorSourceFolder({
    folderPath,
    dryRun: hasFlag("--dry-run"),
    attachToWorkspaces: !hasFlag("--no-attach"),
    createUnattachedSourceDocuments: !hasFlag("--no-source-documents"),
    skipExisting: !hasFlag("--no-skip-existing"),
  });

  if (hasFlag("--summary-only")) {
    console.log(
      JSON.stringify(
        {
          folder_path: result.folder_path,
          dry_run: result.dry_run,
          summary: result.summary,
          samples: result.results.filter((item) => item.action !== "skipped").slice(0, 10),
          unmatched: result.results
            .filter((item) => item.reason === "company_not_matched")
            .slice(0, 10)
            .map((item) => ({
              original_name: item.original_name,
              inferred_company_name: item.inferred_company_name,
              financial_year: item.financial_year,
              file_role: item.file_role,
            })),
        },
        null,
        2
      )
    );
    process.exit(0);
  }

  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
