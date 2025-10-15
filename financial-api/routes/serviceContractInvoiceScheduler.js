const cron = require('node-cron');
const moment = require('moment-timezone');
const db = require('../db');

const invoicesRoute = require('./invoicesUpdate');
const lineNotifier = require('../utils/lineNotifier');

const { createInvoiceFromMonthlyTax } = invoicesRoute;

const TZ = 'Asia/Bangkok';
const DEFAULT_CRON = process.env.SERVICE_CONTRACT_INVOICE_CRON || '0 7 5 * *';
const JOB_FLAG_ENV = 'DISABLE_SERVICE_CONTRACT_INVOICE_CRON';

const parseNumericEnv = (value) => {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : null;
};

async function findPrevHeader(companyId, year, month) {
  const [rows] = await db.promise().query(
    `SELECT *
       FROM monthly_tax_headers
      WHERE company_id = ?
        AND (year < ? OR (year = ? AND month < ?))
      ORDER BY year DESC, month DESC
      LIMIT 1`,
    [companyId, year, year, month]
  );
  return rows[0] || null;
}

async function ensureMonthlyTaxHeader(companyId, year, month, { userId, invoiceBy }) {
  const [[existing]] = await db.promise().query(
    'SELECT * FROM monthly_tax_headers WHERE company_id = ? AND year = ? AND month = ? LIMIT 1',
    [companyId, year, month]
  );

  let headerId;

  if (!existing) {
    let smeToUse = null;
    let invoiceByToUse = invoiceBy || '';

    const prev = await findPrevHeader(companyId, year, month);
    if (prev?.sme_company_id != null) smeToUse = prev.sme_company_id;
    if (!invoiceByToUse && prev?.invoice_by) invoiceByToUse = prev.invoice_by;

    const [ins] = await db.promise().query(
      `INSERT INTO monthly_tax_headers
         (company_id, year, month, invoice_by, sme_company_id, created_by, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [companyId, year, month, invoiceByToUse || '', smeToUse, userId || null, userId || null]
    );
    headerId = ins.insertId;
  } else {
    headerId = existing.id;
    const updates = [];
    const params = [];

    if (existing.sme_company_id == null) {
      const prev = await findPrevHeader(companyId, year, month);
      if (prev?.sme_company_id != null) {
        updates.push('sme_company_id = ?');
        params.push(prev.sme_company_id);
      }
      if (!existing.invoice_by && (invoiceBy || prev?.invoice_by)) {
        updates.push('invoice_by = ?');
        params.push(invoiceBy || prev?.invoice_by || '');
      }
    } else if (!existing.invoice_by && invoiceBy) {
      updates.push('invoice_by = ?');
      params.push(invoiceBy);
    }

    if (updates.length) {
      updates.push('updated_by = ?');
      params.push(userId || null);
      await db.promise().query(
        `UPDATE monthly_tax_headers SET ${updates.join(', ')} WHERE id = ?`,
        [...params, headerId]
      );
    }
  }

  const [[header]] = await db.promise().query(
    `SELECT id AS header_id, company_id, year, month, invoice_by, sme_company_id,
            invoice_id, invoice_ref, invoice_date, due_date
       FROM monthly_tax_headers
      WHERE id = ?`,
    [headerId]
  );

  return header || null;
}

async function fetchActiveContractCompanyIds(companyFilter = []) {
  if (Array.isArray(companyFilter) && companyFilter.length) {
    return companyFilter;
  }
  const [rows] = await db.promise().query(
    `SELECT DISTINCT company_id
       FROM company_contract_items
      WHERE is_active = 1
        AND amount > 0
      ORDER BY company_id`
  );
  return rows.map(row => Number(row.company_id)).filter(id => Number.isFinite(id) && id > 0);
}

async function resolveAutomationContext() {
  const userId = parseNumericEnv(process.env.SERVICE_CONTRACT_AUTOMATION_USER_ID);
  if (!userId) {
    console.warn('[serviceContractInvoices] Skipped: SERVICE_CONTRACT_AUTOMATION_USER_ID is not configured.');
    return null;
  }

  let teamId = parseNumericEnv(process.env.SERVICE_CONTRACT_AUTOMATION_TEAM_ID);
  const skipTeamCheck = process.env.SERVICE_CONTRACT_SKIP_TEAM_CHECK === '1';

  if (!teamId) {
    const [rows] = await db.promise().query(
      'SELECT team_id FROM teams_users WHERE user_id = ?',
      [userId]
    );
    const teams = rows.map(row => row.team_id);
    if (teams.length === 1) {
      teamId = teams[0];
    } else if (teams.length === 0) {
      if (!skipTeamCheck) {
        console.warn(`[serviceContractInvoices] Automation user ${userId} is not assigned to any team. Configure SERVICE_CONTRACT_AUTOMATION_TEAM_ID or enable SERVICE_CONTRACT_SKIP_TEAM_CHECK.`);
        return null;
      }
    } else {
      console.warn(`[serviceContractInvoices] Automation user ${userId} belongs to multiple teams. Configure SERVICE_CONTRACT_AUTOMATION_TEAM_ID.`);
      return null;
    }
  }

  if (!teamId && !skipTeamCheck) {
    return null;
  }

  if (skipTeamCheck && !teamId) {
    console.warn('[serviceContractInvoices] SERVICE_CONTRACT_SKIP_TEAM_CHECK=1 requires SERVICE_CONTRACT_AUTOMATION_TEAM_ID to be set.');
    return null;
  }

  const invoiceBy = process.env.SERVICE_CONTRACT_AUTOMATION_INVOICE_BY || '';
  const companyEnv = process.env.SERVICE_CONTRACT_COMPANY_IDS || '';
  const companyFilter = companyEnv
    .split(',')
    .map(token => Number(token.trim()))
    .filter(id => Number.isFinite(id) && id > 0);

  return {
    userId,
    teamId,
    invoiceBy,
    skipTeamCheck,
    companyFilter,
  };
}

async function notifyInvoiceToCustomer({ invoiceId, header, companyId, invoiceRef }) {
  if (!invoiceId) {
    return { attempted: false, ok: false, reason: 'no_invoice' };
  }

  const connection = await db.promise().getConnection();
  try {
    const [[invoice]] = await connection.query(
      'SELECT * FROM quotations WHERE id = ? AND is_invoice = 1',
      [invoiceId]
    );
    if (!invoice) {
      return { attempted: false, ok: false, reason: 'invoice_not_found' };
    }

    const targetCustomerId = invoice.customer_id || header?.company_id || companyId || null;
    let customerRow = null;
    if (targetCustomerId) {
      const [[customer]] = await connection.query(
        'SELECT id, name, tax_id FROM customers WHERE id = ? LIMIT 1',
        [targetCustomerId]
      );
      if (customer) {
        customerRow = customer;
      }
    }

    const [[companyRow]] = await connection.query(
      'SELECT id, company_name, tax_id FROM sme_company WHERE id = ? LIMIT 1',
      [invoice.company_id]
    );
    if (!companyRow) {
      return { attempted: false, ok: false, reason: 'company_not_found' };
    }

    return await lineNotifier.sendInvoiceNotification({
      connection,
      invoice,
      customer: customerRow,
      company: { ...companyRow, id: invoice.company_id },
      invoiceRef: invoiceRef || invoice.invoice_ref || null,
    });
  } catch (error) {
    error.invoiceId = invoiceId;
    error.invoiceRef = invoiceRef || null;
    throw error;
  } finally {
    connection.release();
  }
}

async function runServiceContractInvoiceJob({ io = null, now = null } = {}) {
  const context = await resolveAutomationContext();
  if (!context) return;

  const tzNow = now
    ? moment.tz(now, TZ)
    : moment.tz(TZ);

  const year = tzNow.year();
  const month = tzNow.month() + 1;
  const ymLabel = `${year}-${String(month).padStart(2, '0')}`;
  const invoiceDate = tzNow.clone().endOf('month').format('YYYY-MM-DD');

  const companyIds = await fetchActiveContractCompanyIds(context.companyFilter);
  if (!companyIds.length) {
    console.log(`[serviceContractInvoices] No active contract companies for ${ymLabel}.`);
    return;
  }

  console.log(`[serviceContractInvoices] Starting auto invoice run for ${ymLabel} (${companyIds.length} companies).`);

  let success = 0;
  let skipped = 0;
  let errors = 0;
  let notified = 0;
  let notifySkipped = 0;
  let notifyErrors = 0;

  const lineNotifyEnabled = typeof lineNotifier.isEnabled === 'function' ? lineNotifier.isEnabled() : false;
  if (!lineNotifyEnabled) {
    console.log('[serviceContractInvoices] LINE notifications disabled or not configured.');
  }

  for (const companyId of companyIds) {
    try {
      const header = await ensureMonthlyTaxHeader(companyId, year, month, {
        userId: context.userId,
        invoiceBy: context.invoiceBy,
      });

      if (!header) {
        console.warn(`[serviceContractInvoices] Company ${companyId}: no header could be ensured.`);
        skipped += 1;
        continue;
      }

      if (header.sme_company_id == null) {
        console.warn(`[serviceContractInvoices] Company ${companyId}: missing SME link, skipped.`);
        skipped += 1;
        continue;
      }

      const result = await createInvoiceFromMonthlyTax({
        headerId: header.header_id,
        teamId: context.teamId,
        invoiceDate,
        dueDate: invoiceDate,
        includeContracts: true,
        createdBy: context.userId,
        io,
        skipTeamCheck: context.skipTeamCheck,
      });

      if (result.already_exists) {
        skipped += 1;
        console.log(`[serviceContractInvoices] Company ${companyId}: invoice already exists (${result.invoice_ref || 'N/A'}).`);
      } else {
        success += 1;
        console.log(`[serviceContractInvoices] Company ${companyId}: created invoice ${result.invoice_ref || 'N/A'}.`);
      }

      const invoiceIdForNotification = result?.id || header?.invoice_id || null;

      if (lineNotifyEnabled && invoiceIdForNotification) {
        try {
          const notifyOutcome = await notifyInvoiceToCustomer({
            invoiceId: invoiceIdForNotification,
            header,
            companyId,
            invoiceRef: result.invoice_ref || null,
          });

          if (!notifyOutcome) {
            notifySkipped += 1;
            console.log(`[serviceContractInvoices] Company ${companyId}: notification skipped (no outcome).`);
          } else if (!notifyOutcome.attempted && notifyOutcome.reason) {
            notifySkipped += 1;
            console.log(`[serviceContractInvoices] Company ${companyId}: notification skipped (${notifyOutcome.reason}).`);
          } else if (notifyOutcome.attempted && notifyOutcome.ok) {
            notified += 1;
            console.log(`[serviceContractInvoices] Company ${companyId}: LINE notification sent (${result.invoice_ref || 'N/A'}).`);
          } else if (notifyOutcome.attempted) {
            notifyErrors += 1;
            console.error(`[serviceContractInvoices] Company ${companyId}: LINE notification failed (${result.invoice_ref || 'N/A'}).`, notifyOutcome);
          } else {
            notifySkipped += 1;
            console.log(`[serviceContractInvoices] Company ${companyId}: notification skipped.`);
          }
        } catch (notifyErr) {
          notifyErrors += 1;
          console.error(`[serviceContractInvoices] Company ${companyId}: LINE notification error (${result.invoice_ref || 'N/A'}).`, notifyErr);
        }
      } else if (lineNotifyEnabled && !invoiceIdForNotification) {
        notifySkipped += 1;
        console.log(`[serviceContractInvoices] Company ${companyId}: notification skipped (missing invoice id).`);
      } else if (!lineNotifyEnabled) {
        notifySkipped += 1;
      }
    } catch (error) {
      if (error?.status === 400 && /ไม่มีรายการ/.test(error.message || '')) {
        skipped += 1;
        console.log(`[serviceContractInvoices] Company ${companyId}: skipped (no payable items).`);
        continue;
      }
      errors += 1;
      console.error(`[serviceContractInvoices] Company ${companyId} failed:`, error);
    }
  }

  console.log(
    `[serviceContractInvoices] Completed run for ${ymLabel}: ${success} created, ${skipped} skipped, ${errors} errors. ` +
    `LINE notify => ${notified} sent, ${notifySkipped} skipped, ${notifyErrors} errors.`
  );
}

function startServiceContractInvoiceCron({ io = null } = {}) {
  if (process.env[JOB_FLAG_ENV] === '1') {
    console.log('[serviceContractInvoices] Cron disabled via environment flag.');
    return;
  }

  cron.schedule(
    DEFAULT_CRON,
    () => {
      runServiceContractInvoiceJob({ io }).catch((err) => {
        console.error('[serviceContractInvoices] Scheduled job error:', err);
      });
    },
    { timezone: TZ }
  );

  console.log(`[serviceContractInvoices] Cron scheduled (${DEFAULT_CRON} ${TZ}).`);
}

module.exports = {
  startServiceContractInvoiceCron,
  runServiceContractInvoiceJob,
};

