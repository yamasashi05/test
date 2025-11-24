'use strict';

// Helper to select a company's core info together with its first bank account (if any)
const COMPANY_WITH_BANK_SQL = `
  SELECT sc.id,
         sc.company_name,
         sc.prefix,
         sc.tax_id,
         sc.name_en,
         sc.address,
         sc.branch,
         sc.tel,
         sc.email,
         sc.website,
         sc.vat,
         sc.wht,
         sb.bank,
         sb.account_name,
         sb.account_id,
         sb.qr_code
    FROM sme_company sc
    LEFT JOIN sme_banks sb
      ON sb.sme_company_id = sc.id
     AND sb.id = (
       SELECT MIN(id) FROM sme_banks WHERE sme_company_id = sc.id
     )
   WHERE sc.id = ?
   LIMIT 1
`;

async function getCompanyWithDefaultBank(connection, companyId) {
  if (!connection || typeof connection.query !== 'function' || !companyId) {
    return null;
  }

  const [rows] = await connection.query(COMPANY_WITH_BANK_SQL, [companyId]);
  return rows && rows[0] ? rows[0] : null;
}

module.exports = {
  COMPANY_WITH_BANK_SQL,
  getCompanyWithDefaultBank,
};
