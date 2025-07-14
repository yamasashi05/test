import React, { useRef } from 'react';
import './QuotationPaper.css';
import logo from './favicon.jpg';
import 'bootstrap/dist/css/bootstrap.min.css';
import thaiBahtText from 'thai-baht-text';
import html2pdf from 'html2pdf.js';

function QuotationPaper({ quotation, items }) {
    const formatCurrency = (num) => parseFloat(num || 0).toFixed(2);
    const total = parseFloat(quotation.total || 0);
    const pdfRef = useRef();

    const paginateItems = (items, perPage = 8) => {
        const pages = [];
        for (let i = 0; i < items.length; i += perPage) {
            pages.push(items.slice(i, i + perPage));
        }
        return pages;
    };

    const itemPages = paginateItems(items);

    const handleDownloadPDF = () => {
        const element = pdfRef.current;
        const opt = {
            margin: 0,
            filename: `quotation_${quotation.quotation_no || 'untitled'}.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 1.5 },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        };

        html2pdf().set(opt).from(element).toPdf().get('pdf').then(function (pdf) {
            const totalPages = pdf.internal.getNumberOfPages();
            for (let i = 1; i <= totalPages; i++) {
                pdf.setPage(i);
                pdf.setFontSize(10);
                pdf.text(`Page ${i} of ${totalPages}`, 200, 10, { align: 'right' });
            }
        }).save();
    };
    const handlePreviewPDF = () => {
        const element = pdfRef.current;
        const opt = {
            margin: 0,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 1.5 },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        };

        html2pdf()
            .set(opt)
            .from(element)
            .outputPdf('blob')
            .then((blob) => {
                const blobUrl = URL.createObjectURL(blob);
                window.open(blobUrl, '_blank'); // เปิด preview ในแท็บใหม่
            });
    };

    return (
        <>
            <div className="no-print text-end mb-3">
                <button className="btn btn-primary me-2" onClick={() => window.print()}>🖨️ พิมพ์ / Print</button>
                <button className="btn btn-success" onClick={handleDownloadPDF}>📥 ส่งออก PDF</button>
                <button className="btn btn-info" onClick={handlePreviewPDF}>👁️ ดูตัวอย่าง PDF</button>
            </div>

            <div ref={pdfRef}>
                {itemPages.map((pageItems, pageIndex) => (
                    <div
                        key={pageIndex}
                        className="quotation-paper a4-paper p-5 border bg-white mx-auto"
                        style={{
                            pageBreakAfter:
                                pageIndex < itemPages.length - 1 ? 'always' : 'avoid',
                        }}                    >
                        {/* <p></p> */}
                        {/* Header */}
                        <div className="d-flex justify-content-between align-items-start mb-3">
                            <div className="d-flex">
                                <img src={logo} alt="Logo" style={{ height: '100px', marginRight: '20px' }} />
                                <div>
                                    <h4 className="fw-bold mb-1">สำนักงานอรอนงค์การบัญชีและสอบบัญชี</h4>
                                    <div>677/5 ซอย ลาดพร้าว 48 แขวงสามเสนนอก เขตห้วยขวาง กรุงเทพมหานคร 10310</div>
                                    <div>เลขผู้เสียภาษี: 0105538002364</div>
                                    <div className="text-muted small">Tax ID: 0105538002364</div>
                                </div>
                            </div>
                            <div className="text-end">
                                <h5 className="fw-bold mb-0">ใบเสนอราคา<div className="text-muted small">Quotation</div></h5>
                                <div>ต้นฉบับ<div className="text-muted small">Original</div></div>
                                <div>เลขที่: {quotation.quotation_no}<div className="text-muted small">Quotation No.</div></div>
                            </div>
                        </div>

                        {/* Customer Info แสดงหน้าแรกเท่านั้น */}
                        {/* {pageIndex === 0 && ( */}
                        <div className="border rounded p-3 mb-3">
                            <div className="row">
                                <div className="col-md-6">
                                    <p className="mb-1">ชื่อลูกค้า: {quotation.customer_name}<div className="text-muted small">Customer Name</div></p>
                                    <p className="mb-1">ที่อยู่: {quotation.customer_address}<div className="text-muted small">Address</div></p>
                                    <p className="mb-1">เลขผู้เสียภาษี: {quotation.customer_tax_id}<div className="text-muted small">Customer Tax ID</div></p>
                                </div>
                                <div className="col-md-6">
                                    <p className="mb-1">วันที่: {quotation.quotation_date}<div className="text-muted small">Date</div></p>
                                    <p className="mb-1">ผู้ออกใบเสนอราคา: {quotation.created_by_username || 'ไม่ทราบ'}<div className="text-muted small">Issued By</div></p>
                                    <p className="mb-1">ชื่อโปรเจค: {quotation.project_name}<div className="text-muted small">Project Name</div></p>
                                </div>
                            </div>
                        </div>
                        {/* // )} */}

                        {/* Items Table */}
                        <table className="table table-bordered mb-4">
                            <thead className="table-light text-center align-middle">
                                <tr>
                                    <th>#</th>
                                    <th>รายการ<br /><span className="text-muted small">Description</span></th>
                                    <th>รหัสสินค้า<br /><span className="text-muted small">Code</span></th>
                                    <th>จำนวน<br /><span className="text-muted small">Qty</span></th>
                                    <th>ราคาต่อหน่วย<br /><span className="text-muted small">Unit Price</span></th>
                                    <th>รวม<br /><span className="text-muted small">Amount</span></th>
                                </tr>
                            </thead>
                            <tbody>
                                {pageItems.map((item, idx) => (
                                    <tr key={idx}>
                                        <td className="text-center">{pageIndex * 8 + idx + 1}</td>
                                        <td>
                                            {item.description}
                                            {item.details && (
                                                <span className="text-muted small"> &nbsp;→ {item.details}</span>
                                            )}
                                        </td>
                                        <td className="text-center">{item.product_code || '-'}</td>
                                        <td className="text-center">{item.quantity}</td>
                                        <td className="text-end">{formatCurrency(item.unit_price)}</td>
                                        <td className="text-end">{formatCurrency(item.quantity * item.unit_price)}</td>
                                    </tr>
                                ))}

                                {/* 🔻 เติมแถวเปล่าให้ครบ 8 แถว */}
                                {Array.from({ length: 8 - pageItems.length }).map((_, i) => (
                                    <tr key={`empty-${i}`}>
                                        <td>&nbsp;</td> {/* ❌ ไม่ใส่เลขลำดับ */}
                                        <td colSpan={5}>&nbsp;</td>
                                    </tr>
                                ))}
                            </tbody>

                        </table>

                        {/* Footer only on last page */}
                        {pageIndex === itemPages.length - 1 && (
                            <>
                                <div className="row justify-content-end">
                                    <div className="col-md-6">
                                        <ul className="list-group small">
                                            <li className="list-group-item d-flex justify-content-between">
                                                <span>รวมก่อน VAT / Subtotal</span>
                                                <span>{formatCurrency(quotation.subtotal)} บาท</span>
                                            </li>

                                            {quotation.discount > 0 && (
                                                <li className="list-group-item d-flex justify-content-between text-danger">
                                                    <span>ส่วนลด / Discount</span>
                                                    <span>-{formatCurrency(quotation.discount)} บาท</span>
                                                </li>
                                            )}

                                            {/* ✅ เพิ่ม VAT */}
                                            {quotation.vat > 0 && (
                                                <li className="list-group-item d-flex justify-content-between text-success">
                                                    <span>ภาษีมูลค่าเพิ่ม (VAT)</span>
                                                    <span>+{formatCurrency(quotation.vat)} บาท</span>
                                                </li>
                                            )}

                                            {quotation.withholding_amount > 0 && (
                                                <li className="list-group-item d-flex justify-content-between text-warning">
                                                    <span>หัก ณ ที่จ่าย / Withholding Tax</span>
                                                    <span>-{formatCurrency(quotation.withholding_amount)} บาท</span>
                                                </li>
                                            )}

                                            <li className="list-group-item d-flex justify-content-between bg-light fw-bold">
                                                <span>ยอดสุทธิ / Total</span>
                                                <span>{formatCurrency(quotation.total)} บาท</span>
                                            </li>
                                        </ul>

                                        <div className="mt-2 fst-italic text-muted small">
                                            ({thaiBahtText(total)})
                                        </div>
                                    </div>
                                </div>

                                <div className="row mt-4">
                                    <div className="col-md-6 text-center">
                                        <div style={{ borderBottom: '1px solid #000', width: '80%', margin: '0 auto', height: '2rem' }}></div>
                                        <div className="mt-1">ผู้อนุมัติสั่งซื้อ / Customer Signature</div>
                                        <div className="mt-1 small">วันที่ / Date ..................................................</div>
                                    </div>
                                    <div className="col-md-6 text-center">
                                        <div style={{ borderBottom: '1px solid #000', width: '80%', margin: '0 auto', height: '2rem' }}></div>
                                        <div className="mt-1">ผู้มีอำนาจลงนาม / Authorized Signature</div>
                                        <div className="mt-1 small">วันที่ / Date ..................................................</div>
                                    </div>
                                </div>

                            </>
                        )}
                        <div className="quotation-footer mt-4">
                            <hr />
                            <div className="text-center">สำนักงานอรอนงค์การบัญชีและสอบบัญชี</div>
                        </div>
                    </div>
                ))}
            </div>
        </>
    );
}

export default QuotationPaper;