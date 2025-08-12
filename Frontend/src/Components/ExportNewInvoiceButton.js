import React from 'react';
import ExcelJS from 'exceljs';

export default function ExportNewInvoiceButton({ selectedIds, invoices, items }) {
  const handleExport = async () => {
    if (!selectedIds || selectedIds.length === 0) {
      alert('Please select at least one invoice.');
      return;
    }

    const selectedInvoices = invoices.filter(inv => selectedIds.includes(inv.id));
    if (selectedInvoices.length === 0) {
      alert('No invoice data found.');
      return;
    }

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('New Invoice');

    const columns = [
      { header: 'invoice_id', key: 'invoice_id' },
      { header: 'invoice_date', key: 'invoice_date' },
      { header: 'customer_name', key: 'customer_name' },
      { header: 'customer_address', key: 'customer_address' },
      { header: 'customer_tax_id', key: 'customer_tax_id' },
      { header: 'item_name', key: 'item_name' },
      { header: 'item_unit', key: 'item_unit' },
      { header: 'total_cost', key: 'total_cost' },
      { header: 'check_vat', key: 'check_vat' },
      { header: 'vat', key: 'vat' }
    ];

    worksheet.columns = columns.map(col => ({
      ...col,
      width: col.header.length + 5
    }));

    const headerRow = worksheet.getRow(1);
    columns.forEach((col, index) => {
      const cell = headerRow.getCell(index + 1);
      cell.value = col.header;
      cell.font = { bold: true };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: {
          argb: col.key === 'check_vat' || col.key === 'vat' ? 'FFFFF2CC' : 'FFCCE5FF'
        }
      };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });
    headerRow.height = 20;
    headerRow.commit();

    let currentRow = 2;

    selectedInvoices.forEach(inv => {
      const invoiceItems = items[inv.id] || [];

      const baseRow = {
        invoice_id: inv.invoice_id || '',
        invoice_date: inv.invoice_date || '',
        customer_name: inv.customer_name || '',
        customer_address: inv.customer_address || '',
        customer_tax_id: inv.customer_tax_id || '',
        total_cost: inv.total_cost || 0,
        check_vat: inv.vat && inv.vat > 0 ? 'รวมภาษี' : 'ไม่มีภาษี',
        vat: inv.vat || 0
      };

      const rowsToAdd = invoiceItems.length > 0 ? invoiceItems : [{ item_name: '', item_unit: 1 }];

      rowsToAdd.forEach(it => {
        const row = worksheet.getRow(currentRow++);
        columns.forEach((col, index) => {
          const value = col.key === 'item_name' ? it.item_name || '' :
                        col.key === 'item_unit' ? it.item_unit || 1 :
                        baseRow[col.key] ?? '';
          const cell = row.getCell(index + 1);
          cell.value = value;

          const currentWidth = worksheet.columns[index].width;
          const newWidth = String(value).length + 5;
          if (newWidth > currentWidth) {
            worksheet.columns[index].width = newWidth;
          }

          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: {
              argb: col.key === 'check_vat' || col.key === 'vat' ? 'FFFFF2CC' : 'FFEFEFEF'
            }
          };
          cell.border = {
            top: { style: 'thin' },
            left: { style: 'thin' },
            bottom: { style: 'thin' },
            right: { style: 'thin' }
          };
          cell.alignment = { vertical: 'middle', horizontal: 'left' };
        });
        row.height = 18;
        row.commit();
      });

      // Insert 5 blank rows for manual entry (styled like data rows)
      for (let i = 0; i < 5; i++) {
        const blankRow = worksheet.getRow(currentRow++);
        columns.forEach((col, index) => {
          const cell = blankRow.getCell(index + 1);
          cell.value = '';
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFEFEFEF' } // Light gray
          };
          cell.border = {
            top: { style: 'thin' },
            left: { style: 'thin' },
            bottom: { style: 'thin' },
            right: { style: 'thin' }
          };
          cell.alignment = { vertical: 'middle', horizontal: 'left' };
        });
        blankRow.height = 18;
        blankRow.commit();
      }
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });

    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'NewInvoiceExport.xlsx';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <button
      className="btn btn-success w-100"
      onClick={handleExport}
    >
      📄 Export New Invoice
    </button>
  );
}
