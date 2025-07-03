import React from 'react';
import InputFiles from './InputFiles';
import OutputFile from './OutputFile';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';

const MySwal = withReactContent(Swal);
export default function EditModal({
    isOpen, form, editId, onClose, onChange, onSubmit,
    progressFields, progressLabels, statusOptions, onDelete
}) {

    console.log("📦 form (ตอนเปิด EditModal):", form);

    if (!isOpen) return null;

    const invoiceFields = ['customer_code', 'company_name', 'tax_id', 'lead_name', 'AuditInvoice', 'AuditReceipt', 'AccountingInvoice', 'AccountingReceipt'];

    const progressSummary = (() => {
        const total = progressFields.length;
        let done = 0;
        progressFields.forEach(key => {
            if (form[key + '_status'] === 'เสร็จสิ้นแล้ว') done++;
        });
        return { done, total };
    })();

    // ✅ แปลง URL เฉพาะตอนแสดงผล
    const invoiceFileUrl = form?.invoice_file?.startsWith('/uploads')
        ? `${process.env.REACT_APP_API_URL}${form.invoice_file}`
        : form.invoice_file;

    const supportingFileUrl = form?.supporting_file?.startsWith('/uploads')
        ? `${process.env.REACT_APP_API_URL}${form.supporting_file}`
        : form.supporting_file;
    const canMarkPnd50Complete = () => {
        return !!form.rd_pnd50_reference_no?.trim();
    };


    return (
        <div className="position-fixed top-0 start-0 w-100 h-100 bg-dark bg-opacity-50 d-flex justify-content-center align-items-center" style={{ zIndex: 1055, overflowY: 'auto', padding: '12px' }}>
            <div className="bg-white p-3 p-md-4 rounded shadow w-100 animate__animated animate__fadeIn" style={{ maxWidth: '800px', maxHeight: '90vh', overflowY: 'auto' }}>
                <div className="d-flex justify-content-between align-items-center mb-3">
                    <h5 className="modal-title mb-0">{editId ? '✏️ แก้ไขข้อมูล' : '➕ เพิ่มข้อมูล'}</h5>
                    <button type="button" className="btn-close" aria-label="Close" onClick={onClose}></button>
                </div>

                {/* แนบใบเสร็จ */}
                <div className="row mb-4">
                    <div className="col-md-6 mb-3">
                        <div className="card shadow-sm border-0 p-3">
                            <InputFiles
                                label="ค่าทำ"
                                name="invoice_file"
                                fileUrl={invoiceFileUrl}
                                editId={editId}
                                onFileUpload={(field, filePath) => {
                                    onChange({ target: { name: field, value: filePath } });
                                }}
                            />
                            <OutputFile
                                fileUrl={invoiceFileUrl}
                                label="ใบเสร็จแนบไว้:"
                                fileType="invoice_file"
                                companyName={form.company_name}
                            />
                        </div>
                    </div>

                    <div className="col-md-6 mb-3">
                        <div className="card shadow-sm border-0 p-3">
                            <InputFiles
                                label="ค่าสอบ"
                                name="supporting_file"
                                fileUrl={supportingFileUrl}
                                editId={editId}
                                onFileUpload={(field, filePath) => {
                                    onChange({ target: { name: field, value: filePath } });
                                }}
                            />
                            <OutputFile
                                fileUrl={supportingFileUrl}
                                label="เอกสารประกอบแนบไว้:"
                                fileType="supporting_file"
                                companyName={form.company_name}
                            />
                        </div>
                    </div>
                </div>


                {/* ความคืบหน้า */}
                <div className="progress-summary mb-3">
                    ✅ เสร็จสิ้นแล้ว {progressSummary.done} / {progressSummary.total} ขั้นตอน
                </div>

                <div className="modal-sections">
                    <details open={false} className="mb-3">
                        <summary>📄 Company Setting</summary>
                        <div className="row g-2 mt-2">
                            {invoiceFields.map((key) => (
                                <div key={key} className="col-12 col-md-6">
                                    <label className="form-label">{key.replace(/([A-Z])/g, ' $1')}:</label>
                                    <input
                                        name={key}
                                        value={form[key] || ''}
                                        onChange={onChange}
                                        placeholder={key}
                                        className="form-control"
                                    />
                                </div>
                            ))}
                        </div>
                    </details>

                    <details open={false} className="mb-3">
                        <summary>⚙️ ความคืบหน้าการดำเนินงาน</summary>
                        <div className="row g-2 mt-2">
                            {progressFields.map((field) => {
                                const statusKey = `${field}_status`;
                                const dateKey = `${field}_date`;
                                const nameKey = field;

                                return (
                                    <React.Fragment key={field}>
                                        <div className="col-12 col-md-6">
                                            <label className="form-label">ชื่อผู้ดำเนินการ ({progressLabels[field] || field}):</label>
                                            <input
                                                name={nameKey}
                                                value={form[nameKey] || ''}
                                                onChange={onChange}
                                                placeholder={`ชื่อผู้รับผิดชอบ (${progressLabels[field] || field})`}
                                                className="form-control"
                                            />
                                            {field === 'rd_pnd50' && (
                                                <div className="col-12 col-md-6">
                                                    <label className="form-label">เลขที่อ้างอิง ภ.ง.ด.50:</label>
                                                    <input
                                                        name="rd_pnd50_reference_no"
                                                        value={form.rd_pnd50_reference_no || ''}
                                                        onChange={onChange}
                                                        placeholder="เช่น 0123456789012"
                                                        className="form-control"
                                                    />
                                                </div>
                                            )}
                                        </div>

                                        <div className="col-12 col-md-6">
                                            <label className="form-label">สถานะ ({progressLabels[field] || field}):</label>
                                            <div className="d-flex align-items-center gap-2 flex-wrap">
                                                <div className="btn-group mb-1" role="group">
                                                    {statusOptions.map(option => (
                                                        <button
                                                            key={option}
                                                            type="button"
                                                            className={`btn btn-sm ${form[statusKey] === option
                                                                ? option === 'เสร็จสิ้นแล้ว'
                                                                    ? 'btn-success'
                                                                    : option === 'กำลังดำเนินการ'
                                                                        ? 'btn-warning text-dark'
                                                                        : 'btn-secondary'
                                                                : 'btn-outline-secondary'
                                                                }`}
                                                            onClick={() => {
                                                                if (field === 'rd_pnd50' && option === 'เสร็จสิ้นแล้ว' && !canMarkPnd50Complete()) {
                                                                    MySwal.fire('กรุณากรอกเลขที่อ้างอิง ภ.ง.ด.50 ก่อน', '', 'warning');
                                                                    return;
                                                                }
                                                                onChange({ target: { name: statusKey, value: option } });
                                                            }}
                                                        >
                                                            {option === 'เสร็จสิ้นแล้ว' ? '✅' : option === 'กำลังดำเนินการ' ? '⏳' : '❌'}{' '}
                                                            {option}
                                                        </button>
                                                    ))}
                                                </div>
                                                <input
                                                    type="date"
                                                    name={dateKey}
                                                    value={form[dateKey] || ''}
                                                    onChange={onChange}
                                                    className="form-control form-control-sm"
                                                    style={{ maxWidth: '140px' }}
                                                    title="วันที่ส่ง"
                                                />
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-outline-danger"
                                                    title="ลบวันที่"
                                                    onClick={() => onChange({ target: { name: dateKey, value: null } })}
                                                >
                                                    เคลียวันที่❌
                                                </button>

                                            </div>
                                        </div>

                                    </React.Fragment>
                                );
                            })}

                        </div>
                    </details>

                    <div className="form-group mb-3">
                        <label className="form-label">📝 หมายเหตุ / Comment:</label>
                        <textarea
                            name="note"
                            value={form.note || ''}
                            onChange={onChange}
                            rows={3}
                            className="form-control"
                            placeholder="ระบุหมายเหตุ เช่น รอตรวจสอบงบ ฯลฯ"
                        />
                    </div>
                </div>

                <div className="position-sticky bottom-0 bg-white py-3 mt-4 d-flex flex-wrap gap-2 justify-content-end border-top">
                    <button onClick={onSubmit} className="btn btn-primary px-4">💾 บันทึก</button>
                    <button onClick={onClose} className="btn btn-outline-secondary px-4">❌ ยกเลิก</button>
                    <button
                        onClick={() => {
                            // if (window.confirm('ยืนยันการลบข้อมูลนี้หรือไม่?')) {
                            onDelete(editId);
                            onClose();
                            // }
                        }}
                        className="btn btn-outline-danger px-4"
                    >
                        🗑️ ลบข้อมูลทั้งหมด
                    </button>
                </div>
            </div>
        </div>
    );
}
