const db = require('../db');

/**
 * Generate document sequence numbers per company, team, and month
 * This ensures proper separation of numbering between companies and teams
 */

/**
 * Build document prefix based on type and date
 * @param {string} docType - Document type (QT, IV, RE, RI, TAX, CN)
 * @param {Date} date - Date for the prefix
 * @returns {Object} - { prefix, yymm }
 */
function buildDocPrefix(docType, date = new Date()) {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return { 
    prefix: `${docType}${yy}${mm}`, 
    yymm: `${yy}${mm}` 
  };
}

/**
 * Get next sequence number for company-team-month combination
 * @param {Object} connection - Database connection
 * @param {string} docType - Document type
 * @param {number} companyId - Company ID
 * @param {number} teamId - Team ID
 * @param {string} yymm - Year-Month in YYMM format
 * @returns {Promise<number>} - Next sequence number
 */
async function nextCompanyTeamMonthlySeq(connection, docType, companyId, teamId, yymm) {
  await connection.beginTransaction();
  try {
    // Ensure row exists
    await connection.query(
      `INSERT INTO seq_company_team_month (doc_type, company_id, team_id, yymm, current)
       VALUES (?, ?, ?, ?, 0)
       ON DUPLICATE KEY UPDATE current = current`,
      [docType, companyId, teamId, yymm]
    );

    // Atomic increment
    await connection.query(
      `UPDATE seq_company_team_month
         SET current = LAST_INSERT_ID(current + 1)
       WHERE doc_type = ? AND company_id = ? AND team_id = ? AND yymm = ?`,
      [docType, companyId, teamId, yymm]
    );

    const [[row]] = await connection.query(`SELECT LAST_INSERT_ID() AS seq`);
    await connection.commit();
    return row.seq;
  } catch (e) {
    await connection.rollback();
    throw e;
  }
}

/**
 * Get next sequence number for company-month combination (for receipts)
 * @param {Object} connection - Database connection
 * @param {string} docType - Document type
 * @param {number} companyId - Company ID
 * @param {string} yymm - Year-Month in YYMM format
 * @returns {Promise<number>} - Next sequence number
 */
async function nextCompanyMonthlySeq(connection, docType, companyId, yymm) {
  await connection.beginTransaction();
  try {
    // Ensure row exists
    await connection.query(
      `INSERT INTO seq_company_month (doc_type, company_id, yymm, current)
       VALUES (?, ?, ?, 0)
       ON DUPLICATE KEY UPDATE current = current`,
      [docType, companyId, yymm]
    );

    // Atomic increment
    await connection.query(
      `UPDATE seq_company_month
         SET current = LAST_INSERT_ID(current + 1)
       WHERE doc_type = ? AND company_id = ? AND yymm = ?`,
      [docType, companyId, yymm]
    );

    const [[row]] = await connection.query(`SELECT LAST_INSERT_ID() AS seq`);
    await connection.commit();
    return row.seq;
  } catch (e) {
    await connection.rollback();
    throw e;
  }
}

/**
 * Generate quotation number per company and team
 * @param {Object} connection - Database connection
 * @param {number} companyId - Company ID
 * @param {number} teamId - Team ID
 * @returns {Promise<string>} - Generated quotation number
 */
async function generateQuotationNoPerCompanyTeam(connection, companyId, teamId) {
  const { prefix, yymm } = buildDocPrefix('QT');
  const seq = await nextCompanyTeamMonthlySeq(connection, 'QT', companyId, teamId, yymm);
  return `${prefix}${String(seq).padStart(3, '0')}`;
}

/**
 * Generate invoice number per company and team
 * @param {Object} connection - Database connection
 * @param {number} companyId - Company ID
 * @param {number} teamId - Team ID
 * @returns {Promise<string>} - Generated invoice number
 */
async function generateInvoiceNoPerCompanyTeam(connection, companyId, teamId) {
  const { prefix, yymm } = buildDocPrefix('IV');
  const seq = await nextCompanyTeamMonthlySeq(connection, 'IV', companyId, teamId, yymm);
  return `${prefix}${String(seq).padStart(3, '0')}`;
}

/**
 * Generate receipt number per company (RE, RI, TAX)
 * @param {Object} connection - Database connection
 * @param {number} companyId - Company ID
 * @param {string} receiptType - Receipt type (RE, RI, TAX)
 * @returns {Promise<string>} - Generated receipt number
 */
async function generateReceiptNoPerCompany(connection, companyId, teamId, receiptType = 'RE') {
  const { prefix, yymm } = buildDocPrefix(receiptType);
  const seq = await nextCompanyTeamMonthlySeq(connection, receiptType, companyId, teamId, yymm);
  return `${prefix}${String(seq).padStart(3, '0')}`;
}

/**
 * Generate credit note number per company and team
 * @param {Object} connection - Database connection
 * @param {number} companyId - Company ID
 * @param {number} teamId - Team ID
 * @returns {Promise<string>} - Generated credit note number
 */
async function generateCreditNoteNoPerCompanyTeam(connection, companyId, teamId) {
  const { prefix, yymm } = buildDocPrefix('CN');
  const seq = await nextCompanyTeamMonthlySeq(connection, 'CN', companyId, teamId, yymm);
  return `${prefix}${String(seq).padStart(3, '0')}`;
}

/**
 * Wrapper function for quotation number generation with connection management
 * @param {number} companyId - Company ID
 * @param {number} teamId - Team ID
 * @returns {Promise<string>} - Generated quotation number
 */
async function generateQuotationNo(companyId, teamId) {
  if (!companyId || !teamId) {
    throw new Error('company_id and team_id are required for quotation numbering');
  }

  const pool = db.promise();
  const connection = await pool.getConnection();
  try {
    return await generateQuotationNoPerCompanyTeam(connection, companyId, teamId);
  } finally {
    connection.release();
  }
}

/**
 * Wrapper function for invoice number generation with connection management
 * @param {number} companyId - Company ID
 * @param {number} teamId - Team ID
 * @returns {Promise<string>} - Generated invoice number
 */
async function generateInvoiceNo(companyId, teamId) {
  if (!companyId || !teamId) {
    throw new Error('company_id and team_id are required for invoice numbering');
  }

  const pool = db.promise();
  const connection = await pool.getConnection();
  try {
    return await generateInvoiceNoPerCompanyTeam(connection, companyId, teamId);
  } finally {
    connection.release();
  }
}

/**
 * Wrapper function for receipt number generation with connection management
 * @param {number} companyId - Company ID
 * @param {string} receiptType - Receipt type (RE, RI, TAX)
 * @returns {Promise<string>} - Generated receipt number
 */
async function generateReceiptNo(companyId, teamId, receiptType = 'RE') {
  if (!companyId || !teamId) {
    throw new Error('company_id and team_id are required for receipt numbering');
  }

  const pool = db.promise();
  const connection = await pool.getConnection();
  try {
    return await generateReceiptNoPerCompany(connection, companyId, teamId, receiptType);
  } finally {
    connection.release();
  }
}

/**
 * Wrapper function for credit note number generation with connection management
 * @param {number} companyId - Company ID
 * @param {number} teamId - Team ID
 * @returns {Promise<string>} - Generated credit note number
 */
async function generateCreditNoteNo(companyId, teamId) {
  if (!companyId || !teamId) {
    throw new Error('company_id and team_id are required for credit note numbering');
  }

  const pool = db.promise();
  const connection = await pool.getConnection();
  try {
    return await generateCreditNoteNoPerCompanyTeam(connection, companyId, teamId);
  } finally {
    connection.release();
  }
}

module.exports = {
  buildDocPrefix,
  nextCompanyTeamMonthlySeq,
  nextCompanyMonthlySeq,
  generateQuotationNoPerCompanyTeam,
  generateInvoiceNoPerCompanyTeam,
  generateReceiptNoPerCompany,
  generateCreditNoteNoPerCompanyTeam,
  generateQuotationNo,
  generateInvoiceNo,
  generateReceiptNo,
  generateCreditNoteNo
};
