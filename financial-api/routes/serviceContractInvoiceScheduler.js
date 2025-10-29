'use strict';

const cron = require('node-cron');

const TZ = process.env.SERVICE_CONTRACT_TZ || 'Asia/Bangkok';
const DEFAULT_CRON = process.env.SERVICE_CONTRACT_INVOICE_CRON || '0 7 5 * *';
const JOB_FLAG_ENV = 'DISABLE_SERVICE_CONTRACT_INVOICE_CRON';

function startServiceContractInvoiceCron({ io = null, runJob } = {}) {
  if (process.env[JOB_FLAG_ENV] === '1') {
    console.log('[serviceContractInvoices] Cron disabled via environment flag.');
    return;
  }

  if (typeof runJob !== 'function') {
    console.warn('[serviceContractInvoices] No runJob handler provided; cron not scheduled.');
    return;
  }

  cron.schedule(
    DEFAULT_CRON,
    () => {
      try {
        const result = runJob({ io });
        if (result && typeof result.catch === 'function') {
          result.catch((err) => {
            console.error('[serviceContractInvoices] Scheduled job error:', err);
          });
        }
      } catch (err) {
        console.error('[serviceContractInvoices] Scheduled job threw synchronously:', err);
      }
    },
    { timezone: TZ }
  );

  console.log(`[serviceContractInvoices] Cron scheduled (${DEFAULT_CRON} ${TZ}).`);
}

module.exports = {
  startServiceContractInvoiceCron,
};
