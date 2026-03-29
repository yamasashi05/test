"use strict";

require("dotenv").config();

const {
  claimQueuedJobItem,
  processImportJobItem,
} = require("../services/reporting/fsPipelineService");

const POLL_MS = Number(process.env.FS_PIPELINE_WORKER_POLL_MS || 10000);
const ONCE = process.argv.includes("--once");

async function runOnce() {
  const jobItemId = await claimQueuedJobItem();
  if (!jobItemId) {
    console.log("[fs-pipeline-worker] no queued items");
    return false;
  }

  console.log(`[fs-pipeline-worker] processing job_item_id=${jobItemId}`);
  try {
    const result = await processImportJobItem(jobItemId);
    console.log(`[fs-pipeline-worker] processed job_item_id=${jobItemId}`, result);
    return true;
  } catch (err) {
    console.error(`[fs-pipeline-worker] failed job_item_id=${jobItemId}:`, err.message);
    return true;
  }
}

async function loop() {
  console.log(`[fs-pipeline-worker] started poll=${POLL_MS}ms`);
  while (true) {
    try {
      await runOnce();
    } catch (err) {
      console.error("[fs-pipeline-worker] loop error:", err);
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

if (ONCE) {
  runOnce()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
} else {
  loop().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
