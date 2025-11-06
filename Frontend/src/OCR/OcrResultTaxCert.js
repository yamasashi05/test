import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Modal, Button } from 'react-bootstrap';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';

const MySwal = withReactContent(Swal);


export default function OcrResultTaxCert() {
    const [data, setData] = useState([]);
    const [search, setSearch] = useState('');
    const [selectedPayments, setSelectedPayments] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [editJsonModal, setEditJsonModal] = useState(false);
    const [editJsonContent, setEditJsonContent] = useState('');
    const [editJsonId, setEditJsonId] = useState(null);
    // Track UI language from Sidebar's localStorage("language")
    const [language, setLanguage] = useState(() => localStorage.getItem('language') || 'th');

    // Simple i18n map
    const L = (language === 'th') ? {
        pageTitle: 'รายการใบหักภาษี ณ ที่จ่าย (OCR)',
        searchPlaceholder: '🔍 ค้นหาด้วยชื่อผู้ถูกหัก/ผู้ออก/เลขเอกสาร',
        colDocNo: 'เลขเอกสาร',
        colDeductor: 'ชื่อผู้ออก',
        colTaxpayer: 'ชื่อผู้ถูกหัก',
        colAmount: 'ยอด',
        colTax: 'ภาษี',
        colActions: 'การดำเนินการ',
        colFix: 'ซ่อมไฟล์',
        btnExport: '📥 Export',
        btnViewPayments: '👁️ ดูรายการจ่าย',
        btnEditJson: '📝 Edit JSON',
        paymentsTitle: '📋 รายการจ่ายจาก ocrtaxcert_payment',
        paymentsEmpty: 'ไม่มีข้อมูลรายการจ่าย',
        close: 'ปิด',
        editJsonTitle: '📝 แก้ไข JSONRAW',
        cancel: 'ยกเลิก',
        save: '💾 บันทึก',
        exportFailed: '❌ Export ล้มเหลว',
        fetchFailed: '❌ ดึงข้อมูลล้มเหลว:',
        jsonInvalidOrSaveFailed: '❌ JSON ไม่ถูกต้องหรือบันทึกล้มเหลว',
        currencyTHB: 'บาท',
        taxWord: 'ภาษี',
    } : {
        pageTitle: 'Withholding Tax Certificates (OCR)',
        searchPlaceholder: '🔍 Search by taxpayer/deductor/document number',
        colDocNo: 'Doc No.',
        colDeductor: 'Deductor',
        colTaxpayer: 'Taxpayer',
        colAmount: 'Amount',
        colTax: 'Tax',
        colActions: 'Actions',
        colFix: 'Edit Raw',
        btnExport: '📥 Export',
        btnViewPayments: '👁️ View payments',
        btnEditJson: '📝 Edit JSON',
        paymentsTitle: '📋 Payments from ocrtaxcert_payment',
        paymentsEmpty: 'No payments found',
        close: 'Close',
        editJsonTitle: '📝 Edit JSONRAW',
        cancel: 'Cancel',
        save: '💾 Save',
        exportFailed: '❌ Export failed',
        fetchFailed: '❌ Fetch failed:',
        jsonInvalidOrSaveFailed: '❌ Invalid JSON or save failed',
        currencyTHB: 'THB',
        taxWord: 'Tax',
    };

    useEffect(() => {
        fetchData();
    }, []);

    // Listen to language changes from Sidebar
    useEffect(() => {
        const onLangChanged = (e) => setLanguage(e.detail || localStorage.getItem('language') || 'th');
        const onStorage = (e) => { if (e.key === 'language') setLanguage(e.newValue || 'th'); };
        window.addEventListener('language-changed', onLangChanged);
        window.addEventListener('storage', onStorage);
        return () => {
            window.removeEventListener('language-changed', onLangChanged);
            window.removeEventListener('storage', onStorage);
        };
    }, []);

    const fetchData = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/ocrtaxcert`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            setData(res.data);
        } catch (err) {
            console.error(L.fetchFailed, err);
        }
    };



    const handleExport = async (id) => {
        try {
            const token = localStorage.getItem('token');
            const response = await axios.get(`${process.env.REACT_APP_API_URL}/api/ocrtaxcert/${id}/export`, {
                headers: { Authorization: `Bearer ${token}` },
                responseType: 'blob',
            });

            const blob = new Blob([response.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            const url = window.URL.createObjectURL(blob);

            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `ocr-taxcert-${id}.xlsx`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
        } catch (err) {
            alert(L.exportFailed);
            console.error(err);
        }
    };
    const handleEditJson = (id, rawJson) => {
        setEditJsonContent(JSON.stringify(rawJson, null, 2));
        setEditJsonId(id);
        setEditJsonModal(true);
    };

    const handleSaveJson = async () => {
        try {
            const token = localStorage.getItem('token');
            const parsed = JSON.parse(editJsonContent); // ตรวจสอบว่าเป็น JSON ที่ถูกต้อง
            await axios.put(`${process.env.REACT_APP_API_URL}/api/ocrtaxcert/${editJsonId}/jsonraw`,
                { jsonraw: parsed },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setEditJsonModal(false);
            fetchData();
        } catch (err) {
            alert(L.jsonInvalidOrSaveFailed);
            console.error(err);
        }
    };

    const handleViewPayments = (payments) => {
        setSelectedPayments(payments || []);
        setShowModal(true);
    };

    const filteredData = data.filter(item => {
        return (
            item.taxpayer_name?.includes(search) ||
            item.tax_deductor_name?.includes(search) ||
            item.document_number?.includes(search)
        );
    });




    return (
        <div className="container mt-4">
            <h4 className="mb-3">📄 {L.pageTitle}</h4>

            <input
                type="text"
                className="form-control mb-3"
                placeholder={L.searchPlaceholder}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
            />

            <div className="table-responsive">
                <table className="table table-striped table-bordered">
                    <thead className="table-light">
                        <tr>
                            <th>#</th>
                            <th>{L.colDocNo}</th>
                            <th>{L.colDeductor}</th>
                            <th>{L.colTaxpayer}</th>
                            <th>{L.colAmount}</th>
                            <th>{L.colTax}</th>
                            <th>{L.colActions}</th>
                            <th>{L.colFix}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredData.map((item, idx) => (
                            <tr key={item.id}>
                                <td>{idx + 1}</td>
                                <td>{item.book_number}/{item.document_number}</td>
                                <td>{item.tax_deductor_name}</td>
                                <td>{item.taxpayer_name}</td>
                                <td>{parseFloat(item.total_amount || 0).toLocaleString()}</td>
                                <td>{parseFloat(item.total_tax || 0).toLocaleString()}</td>
                                <td>
                                    <div className="btn-group" role="group">
                                        <button
                                            onClick={() => handleExport(item.id)}
                                            className="btn btn-sm btn-success"
                                        >
                                            {L.btnExport}
                                        </button>
                                        <button
                                            onClick={() => handleViewPayments(item.payments)}
                                            className="btn btn-sm btn-outline-primary"
                                        >
                                            {L.btnViewPayments}
                                        </button>
                                    </div>
                                </td>
                                <td>
                                    <button
                                        onClick={() => handleEditJson(item.id, item.jsonraw)}
                                        className="btn btn-sm btn-warning"
                                    >
                                        {L.btnEditJson}
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <Modal show={showModal} onHide={() => setShowModal(false)} centered size="lg">
                <Modal.Header closeButton>
                    <Modal.Title>{L.paymentsTitle}</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    {selectedPayments.length > 0 ? (
                        <ul className="list-group">
                            {selectedPayments.map((p, i) => (
                                <li key={i} className="list-group-item">
                                    📅 {p.payment_date || '-'} — 💸 {parseFloat(p.amount || 0).toLocaleString()} {L.currencyTHB} — {L.taxWord} {parseFloat(p.withholding_tax || 0).toLocaleString()} {L.currencyTHB}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p>{L.paymentsEmpty}</p>
                    )}
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowModal(false)}>{L.close}</Button>
                </Modal.Footer>
            </Modal>
            <Modal show={editJsonModal} onHide={() => setEditJsonModal(false)} size="lg" centered>
                <Modal.Header closeButton>
                    <Modal.Title>{L.editJsonTitle}</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <textarea
                        className="form-control"
                        rows={15}
                        value={editJsonContent}
                        onChange={(e) => setEditJsonContent(e.target.value)}
                    />
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setEditJsonModal(false)}>{L.cancel}</Button>
                    <Button variant="primary" onClick={handleSaveJson}>{L.save}</Button>
                </Modal.Footer>
            </Modal>

        </div>
    );
}
