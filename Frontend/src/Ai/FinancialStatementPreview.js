import React from 'react';
import './FinancialPreview.css';

const FinancialStatementPreview = ({ data, onClose, onConfirm }) => {
    // --- Helpers ---
    const fmt = (n) => Number(n || 0).toLocaleString('th-TH', { minimumFractionDigits: 2 });

    const getThaiDate = (dateString) => {
        if (!dateString) return "ณ วันที่ -";
        const date = new Date(dateString);
        const day = date.getDate();
        const month = date.toLocaleDateString('th-TH', { month: 'long' });
        const year = date.getFullYear() + 543;
        return `ณ วันที่ ${day} ${month} ${year}`;
    };

    const getYearHeader = (dateString) => {
        return dateString ? new Date(dateString).getFullYear() + 543 : "25xx";
    };

    const companyName = data?.meta?.company_name || "บริษัท ตัวอย่าง จำกัด";
    const reportDate = getThaiDate(data?.meta?.report_date);

    // Helper to format cover page date
    const getCoverDate = (dateString) => {
        if (!dateString) return "31 ธันวาคม 25xx";
        const date = new Date(dateString);
        const day = date.getDate();
        const month = date.toLocaleDateString('th-TH', { month: 'long' });
        const year = date.getFullYear() + 543;
        return `${day} ${month} ${year}`;
    };

    // --- Page 1: หน้าปก (Cover Page) ---
    const CoverPage = () => (
        <div className="paper-a4 cover-page">
            <div className="cover-left-line"></div>
            <div className="cover-content">
                <p className="cover-company-name">{companyName}</p>
                <p className="cover-report-title">รายงานของผู้สอบบัญชีรับอนุญาต และงบการเงิน</p>
                <p className="cover-period">สำหรับปีสิ้นสุดวันที่ {getCoverDate(data?.meta?.report_date)}</p>
            </div>
        </div>
    );

    // --- Page 2: รายงานผู้สอบบัญชี (Auditor Report) ---
    const AuditorReportPage = () => (
        <div className="paper-a4 auditor-text">
            <div className="report-header mb-2">
                <h3 className="font-lg text-bold">รายงานของผู้สอบบัญชีรับอนุญาต</h3>
                <p style={{ textIndent: 0 }}>เสนอ ผู้ถือหุ้นของ {companyName}</p>
            </div>

            <h4 className="text-bold">ความเห็น</h4>
            <p>
                ข้าพเจ้าได้ตรวจสอบงบการเงินของ {companyName} (บริษัท) ซึ่งประกอบด้วยงบแสดงฐานะการเงิน {reportDate}
                งบกำไรขาดทุนและงบการเปลี่ยนแปลงส่วนของผู้ถือหุ้นสำหรับปีสิ้นสุดวันเดียวกัน และหมายเหตุประกอบงบการเงิน
                รวมถึงสรุปนโยบายการบัญชีที่สำคัญ
            </p>
            <p>
                ข้าพเจ้าเห็นว่า งบการเงินข้างต้นนี้แสดงฐานะการเงินของ {companyName} {reportDate}
                และผลการดำเนินงานสำหรับปีสิ้นสุดวันเดียวกันโดยถูกต้องตามที่ควรในสาระสำคัญตามมาตรฐานการรายงานทางการเงิน
                สำหรับกิจการที่ไม่มีส่วนได้เสียสาธารณะ
            </p>

            <h4 className="text-bold">เกณฑ์ในการแสดงความเห็น</h4>
            <p>
                ข้าพเจ้าได้ปฏิบัติงานตรวจสอบตามมาตรฐานการสอบบัญชี ความรับผิดชอบของข้าพเจ้าได้กล่าวไว้ในวรรคความรับผิดชอบ
                ของผู้สอบบัญชีต่อการตรวจสอบงบการเงินในรายงานของข้าพเจ้า ข้าพเจ้ามีความเป็นอิสระจากบริษัทตามประมวลจรรยาบรรณ
                ของผู้ประกอบวิชาชีพบัญชี ข้าพเจ้าเชื่อว่าหลักฐานการสอบบัญชีที่ข้าพเจ้าได้รับเพียงพอและเหมาะสมเพื่อใช้เป็นเกณฑ์
                ในการแสดงความเห็นของข้าพเจ้า
            </p>

            <div className="signature-block">
                <p style={{ textIndent: 0 }}>(นายชื่อจอง กรมสรรพากร)</p>
                <p style={{ textIndent: 0 }}>ผู้สอบบัญชีรับอนุญาต</p>
                <p style={{ textIndent: 0 }}>วันที่ {new Date().toLocaleDateString('th-TH')}</p>
            </div>
        </div>
    );

    // --- Page 3: งบแสดงฐานะการเงิน - สินทรัพย์ (Assets Page) ---
    const BalanceSheetAssetsPage = () => (
        <div className="paper-a4">
            <div className="report-header">
                <h2 className="company-name">{companyName}</h2>
                <h3 className="report-name">งบแสดงฐานะการเงิน</h3>
                <p className="report-date">{reportDate}</p>
            </div>

            <div className="unit-label">(หน่วย: {data.meta?.unit || 'บาท'})</div>

            <table className="financial-table">
                <thead>
                    <tr>
                        <th style={{ textAlign: 'left', width: '60%' }}>รายการ</th>
                        <th style={{ textAlign: 'center', width: '15%' }}>หมายเหตุ</th>
                        <th style={{ textAlign: 'right', width: '25%' }}>{getYearHeader(data.meta?.report_date)}</th>
                    </tr>
                </thead>
                <tbody>
                    {/* ================= สินทรัพย์ (Assets) ================= */}
                    <tr className="section-header"><td colSpan="3" className="text-bold">{data.assets?.title || "สินทรัพย์"}</td></tr>

                    {/* สินทรัพย์หมุนเวียน */}
                    <tr className="sub-section-header"><td colSpan="3" className="indent-1 text-bold">{data.assets?.current?.title}</td></tr>
                    {data.assets?.current?.items?.map((item, idx) => (
                        <tr key={`asset-curr-${idx}`}>
                            <td className="indent-2">{item.name}</td>
                            <td></td>
                            <td className="amount">{fmt(item.amount_current)}</td>
                        </tr>
                    ))}
                    <tr className="row-total">
                        <td className="indent-1 text-bold">{"รวม" + (data.assets?.current?.title || "สินทรัพย์หมุนเวียน")}</td>
                        <td></td>
                        <td className="amount text-bold total-line">{fmt(data.assets?.current?.total_curr)}</td>
                    </tr>

                    <tr className="spacer"><td></td><td></td><td></td></tr>

                    {/* สินทรัพย์ไม่หมุนเวียน */}
                    <tr className="sub-section-header"><td colSpan="3" className="indent-1 text-bold">{data.assets?.non_current?.title}</td></tr>
                    {data.assets?.non_current?.items?.map((item, idx) => (
                        <tr key={`asset-non-curr-${idx}`}>
                            <td className="indent-2">{item.name}</td>
                            <td></td>
                            <td className="amount">{fmt(item.amount_current)}</td>
                        </tr>
                    ))}
                    <tr className="row-total">
                        <td className="indent-1 text-bold">{"รวม" + (data.assets?.non_current?.title || "สินทรัพย์ไม่หมุนเวียน")}</td>
                        <td></td>
                        <td className="amount text-bold total-line">{fmt(data.assets?.non_current?.total_curr)}</td>
                    </tr>

                    <tr className="spacer-lg"><td></td><td></td><td></td></tr>

                    {/* รวมสินทรัพย์ */}
                    <tr className="row-grand-total">
                        <td className="text-bold">{data.assets?.grand_total?.title || "รวมสินทรัพย์"}</td>
                        <td></td>
                        <td className="amount text-bold double-line">{fmt(data.assets?.grand_total?.curr)}</td>
                    </tr>
                </tbody>
            </table>
        </div>
    );

    // --- Page 4: งบแสดงฐานะการเงิน - หนี้สินและส่วนของผู้ถือหุ้น (Liabilities & Equity Page) ---
    const BalanceSheetLiabilitiesPage = () => (
        <div className="paper-a4">
            <div className="report-header">
                <h2 className="company-name">{companyName}</h2>
                <h3 className="report-name">งบแสดงฐานะการเงิน (ต่อ)</h3>
                <p className="report-date">{reportDate}</p>
            </div>

            <div className="unit-label">(หน่วย: {data.meta?.unit || 'บาท'})</div>

            <table className="financial-table">
                <thead>
                    <tr>
                        <th style={{ textAlign: 'left', width: '60%' }}>รายการ</th>
                        <th style={{ textAlign: 'center', width: '15%' }}>หมายเหตุ</th>
                        <th style={{ textAlign: 'right', width: '25%' }}>{getYearHeader(data.meta?.report_date)}</th>
                    </tr>
                </thead>
                <tbody>
                    {/* ================= หนี้สินและส่วนของผู้ถือหุ้น ================= */}
                    <tr className="section-header"><td colSpan="3" className="text-bold">หนี้สินและส่วนของผู้ถือหุ้น</td></tr>

                    {/* --- หนี้สิน (Liabilities) --- */}
                    {/* หนี้สินหมุนเวียน */}
                    <tr className="sub-section-header"><td colSpan="3" className="indent-1 text-bold">{data.liabilities?.current?.title || "หนี้สินหมุนเวียน"}</td></tr>
                    {data.liabilities?.current?.items?.map((item, idx) => (
                        <tr key={`liab-curr-${idx}`}>
                            <td className="indent-2">{item.name}</td>
                            <td></td>
                            <td className="amount">{fmt(item.amount_current)}</td>
                        </tr>
                    ))}
                    <tr className="row-total">
                        <td className="indent-1 text-bold">{"รวม" + (data.liabilities?.current?.title || "หนี้สินหมุนเวียน")}</td>
                        <td></td>
                        <td className="amount text-bold total-line">{fmt(data.liabilities?.current?.total_curr)}</td>
                    </tr>

                    <tr className="spacer"><td></td><td></td><td></td></tr>

                    {/* หนี้สินไม่หมุนเวียน */}
                    <tr className="sub-section-header"><td colSpan="3" className="indent-1 text-bold">{data.liabilities?.non_current?.title || "หนี้สินไม่หมุนเวียน"}</td></tr>
                    {data.liabilities?.non_current?.items?.map((item, idx) => (
                        <tr key={`liab-non-curr-${idx}`}>
                            <td className="indent-2">{item.name}</td>
                            <td></td>
                            <td className="amount">{fmt(item.amount_current)}</td>
                        </tr>
                    ))}
                    <tr className="row-total">
                        <td className="indent-1 text-bold">{"รวม" + (data.liabilities?.non_current?.title || "หนี้สินไม่หมุนเวียน")}</td>
                        <td></td>
                        <td className="amount text-bold total-line">{fmt(data.liabilities?.non_current?.total_curr)}</td>
                    </tr>

                    <tr className="row-total">
                        <td className="indent-1 text-bold">{data.liabilities?.grand_total?.title || "รวมหนี้สิน"}</td>
                        <td></td>
                        <td className="amount text-bold total-line">{fmt(data.liabilities?.grand_total?.curr)}</td>
                    </tr>

                    <tr className="spacer-lg"><td></td><td></td><td></td></tr>

                    {/* --- ส่วนของผู้ถือหุ้น (Equity) --- */}
                    <tr className="sub-section-header"><td colSpan="3" className="indent-1 text-bold">{data.equity?.title || "ส่วนของผู้ถือหุ้น"}</td></tr>
                    {data.equity?.items?.map((item, idx) => (
                        <tr key={`equity-${idx}`}>
                            <td className="indent-2">{item.name}</td>
                            <td></td>
                            <td className="amount">{fmt(item.amount_current)}</td>
                        </tr>
                    ))}
                    <tr className="row-total">
                        <td className="indent-1 text-bold">{data.equity?.total?.title || "รวมส่วนของผู้ถือหุ้น"}</td>
                        <td></td>
                        <td className="amount text-bold total-line">{fmt(data.equity?.total?.curr)}</td>
                    </tr>

                    <tr className="spacer-lg"><td></td><td></td><td></td></tr>

                    {/* รวมหนี้สินและส่วนของผู้ถือหุ้น */}
                    <tr className="row-grand-total">
                        <td className="text-bold">{data.total_liabilities_equity?.title || "รวมหนี้สินและส่วนของผู้ถือหุ้น"}</td>
                        <td></td>
                        <td className="amount text-bold double-line">{fmt(data.total_liabilities_equity?.curr)}</td>
                    </tr>

                </tbody>
            </table>
        </div>
    );

    if (!data) return null;

    return (
        <div className="preview-overlay">
            <div className="preview-window">
                {/* Control Bar */}
                <div className="preview-control-bar">
                    <div className="preview-title">
                        🔍 ตัวอย่างเอกสารฉบับสมบูรณ์ (Preview)
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                        <button className="btn-secondary" onClick={onClose}>กลับไปแก้ไข</button>
                        <button className="btn-primary" onClick={() => onConfirm(data)}>
                            🖨️ ยืนยันและดาวน์โหลด PDF
                        </button>
                    </div>
                </div>

                {/* --- Render Pages --- */}
                <CoverPage />
                <AuditorReportPage />
                <BalanceSheetAssetsPage />
                <BalanceSheetLiabilitiesPage />

                <div className="document-end-marker">
                    --- สิ้นสุดเอกสาร ---
                </div>
            </div>
        </div>
    );
};

export default FinancialStatementPreview;