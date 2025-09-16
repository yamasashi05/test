-- Add split status columns for quotations/invoices
ALTER TABLE quotations
  ADD COLUMN IF NOT EXISTS quotation_status ENUM('draft','sent','approved','cancelled') NOT NULL DEFAULT 'draft' AFTER status,
  ADD COLUMN IF NOT EXISTS invoice_status ENUM('issued','cancelled') NULL AFTER is_invoice;

-- Backfill quotation_status from legacy status
UPDATE quotations
  SET quotation_status = COALESCE(status, 'draft')
  WHERE quotation_status IS NULL OR quotation_status = '' OR quotation_status = 'draft';

-- Backfill invoice_status for existing invoices
UPDATE quotations
  SET invoice_status = 'issued'
  WHERE is_invoice = 1 AND (invoice_status IS NULL OR invoice_status = '');

-- Optional: ensure cancelled invoices keep their ref for audit
-- No change needed here; application logic handles visibility.

