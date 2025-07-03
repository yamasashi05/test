import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Modal, Button } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';

const MySwal = withReactContent(Swal);


export default function OcrResultTaxCert() {
    const [data, setData] = useState([]);
    const [search, setSearch] = useState('');
    const [selectedPayments, setSelectedPayments] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const navigate = useNavigate();
    const [editJsonModal, setEditJsonModal] = useState(false);
    const [editJsonContent, setEditJsonContent] = useState('');
    const [editJsonId, setEditJsonId] = useState(null);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/ocrtaxcert`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            setData(res.data);
        } catch (err) {
            console.error('❌ ดึงข้อมูลล้มเหลว:', err);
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
            alert('❌ Export ล้มเหลว');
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
            alert('❌ JSON ไม่ถูกต้องหรือบันทึกล้มเหลว');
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
            <h4 className="mb-3">📄 รายการใบหักภาษี ณ ที่จ่าย (OCR)<p>
                <button className="btn btn-outline-dark" onClick={() => navigate('/')}>🏠 กลับหน้า Dashboard</button>
            </p>
            </h4>

            <input
                type="text"
                className="form-control mb-3"
                placeholder="🔍 ค้นหาด้วยชื่อผู้ถูกหัก/ผู้ออก/เลขเอกสาร"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
            />

            <div className="table-responsive">
                <table className="table table-striped table-bordered">
                    <thead className="table-light">
                        <tr>
                            <th>#</th>
                            <th>เลขเอกสาร</th>
                            <th>ชื่อผู้ออก</th>
                            <th>ชื่อผู้ถูกหัก</th>
                            <th>ยอด</th>
                            <th>ภาษี</th>
                            <th>การดำเนินการ</th>
                            <th>ซ่อมไฟล์</th>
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
                                            📥 Export
                                        </button>
                                        <button
                                            onClick={() => handleViewPayments(item.payments)}
                                            className="btn btn-sm btn-outline-primary"
                                        >
                                            👁️ ดูรายการจ่าย
                                        </button>
                                    </div>
                                </td>
                                <td>
                                    <button
                                        onClick={() => handleEditJson(item.id, item.jsonraw)}
                                        className="btn btn-sm btn-warning"
                                    >
                                        📝 Edit JSON
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <Modal show={showModal} onHide={() => setShowModal(false)} centered size="lg">
                <Modal.Header closeButton>
                    <Modal.Title>📋 รายการจ่ายจาก ocrtaxcert_payment</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    {selectedPayments.length > 0 ? (
                        <ul className="list-group">
                            {selectedPayments.map((p, i) => (
                                <li key={i} className="list-group-item">
                                    📅 {p.payment_date || '-'} — 💸 {parseFloat(p.amount || 0).toLocaleString()} บาท — ภาษี {parseFloat(p.withholding_tax || 0).toLocaleString()} บาท
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p>ไม่มีข้อมูลรายการจ่าย</p>
                    )}
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowModal(false)}>ปิด</Button>
                </Modal.Footer>
            </Modal>
            <Modal show={editJsonModal} onHide={() => setEditJsonModal(false)} size="lg" centered>
                <Modal.Header closeButton>
                    <Modal.Title>📝 แก้ไข JSONRAW</Modal.Title>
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
                    <Button variant="secondary" onClick={() => setEditJsonModal(false)}>ยกเลิก</Button>
                    <Button variant="primary" onClick={handleSaveJson}>💾 บันทึก</Button>
                </Modal.Footer>
            </Modal>

        </div>
    );
}
