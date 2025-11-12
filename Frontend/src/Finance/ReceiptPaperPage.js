import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import ReceiptPaper from './ReceiptPaper';
import axios from 'axios';
import { Spinner, Alert, Button, ButtonGroup, Modal } from 'react-bootstrap';
import html2pdf from 'html2pdf.js';
import "./ReceiptPaper.css";
import useSignatureImage from '../hooks/useSignatureImage';

export default function ReceiptPrintPage() {
    const { id } = useParams(); // <-- id ของ receipt (เช่น 21)
    const [receipt, setReceipt] = useState(null);
    const [quotation, setQuotation] = useState(null);
    const [company, setCompany] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const printRef = useRef();
    const token = localStorage.getItem('token');
    const [copyType, setCopyType] = useState('original'); // 'original' หรือ 'sao-nao'
    const [showEmailModal, setShowEmailModal] = useState(false);
    const [emailData, setEmailData] = useState({
        to: '',
        cc: '',
        bcc: '',
        subject: '',
        message: '',
    });
    const [attachedFiles, setAttachedFiles] = useState([]);
    const [sending, setSending] = useState(false);
    const [modalLoading, setModalLoading] = useState(false);
    const signatureImage = useSignatureImage();

    useEffect(() => {
        setLoading(true);
        setError('');
        axios
            .get(`${process.env.REACT_APP_API_URL}/api/receipts/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            .then((res) => {
                setReceipt(res.data);
                // Initialize email fields with defaults based on receipt_ref
                const initialEmailData = {
                    to: '',
                    cc: '',
                    bcc: '',
                    subject: `Receipt ${res.data.receipt_ref || 'Unknown'}`.trim(),
                    message: '',
                };
                setEmailData(initialEmailData);
                return axios.get(`${process.env.REACT_APP_API_URL}/api/quotations/${res.data.invoice_id}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
            })
            .then(res2 => {
                setQuotation(res2.data);
                if (res2.data.customer_id) {
                    axios
                        .get(`${process.env.REACT_APP_API_URL}/api/customers/id/${res2.data.customer_id}`, {
                            headers: { Authorization: `Bearer ${token}` }
                        })
                        .then((customerRes) => {
                            let customerEmail = '';
                            if (customerRes.data.primary_email) {
                                customerEmail = customerRes.data.primary_email;
                            } else if (Array.isArray(customerRes.data.emails)) {
                                const primary = customerRes.data.emails.find(e => e.is_primary === 1 && e.is_active === 1);
                                const firstActive = customerRes.data.emails.find(e => e.is_active === 1);
                                customerEmail = (primary && primary.email) || (firstActive && firstActive.email) || '';
                            } else if (customerRes.data.email) {
                                customerEmail = customerRes.data.email;
                            }
                            setEmailData((prev) => ({
                                ...prev,
                                to: customerEmail,
                            }));
                        })
                        .catch((err) => {
                            console.error('Customer fetch error:', err.response?.data || err.message);
                        });
                }
                if (res2.data.company_id) {
                    return axios.get(`${process.env.REACT_APP_API_URL}/api/sme_company/${res2.data.company_id}`, {
                        headers: { Authorization: `Bearer ${token}` }
                    }).then(res3 => setCompany(res3.data));
                }
            })
            .catch((err) => {
                setError('ไม่พบข้อมูลใบเสร็จหรือใบเสนอราคา');
            })
            .finally(() => setLoading(false));
    }, [id, token]);

    const handlePrint = () => {
        window.print();
    };

    const handleDownloadPDF = () => {
        const node = printRef.current;
        if (!node) return;
        html2pdf()
            .from(node)
            .set({
                margin: [0, 0, 0, 0],
                filename: `${receipt?.receipt_ref || 'receipt'}.pdf`,
                html2canvas: {
                    scale: 2,
                    useCORS: true,
                    backgroundColor: '#ffffff',
                    letterRendering: true,
                },
                jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
                pagebreak: { mode: ['css', 'legacy'] },
            })
            .save();
    };

    const handleShowEmailModal = async () => {
        if (!receipt?.receipt_ref) {
            alert('ไม่สามารถส่งอีเมลได้ เนื่องจากใบเสร็จยังไม่ถูกสร้าง');
            return;
        }
        setModalLoading(true);
        try {
            const response = await axios.post(
                `${process.env.REACT_APP_API_URL}/api/receipts/${id}/email-preview`,
                {
                    receipt: {
                        receipt_ref: receipt.receipt_ref,
                        customer_name: quotation?.customer_name || quotation?.contact_name || '',
                        total: quotation?.total,
                        due_date: quotation?.due_date,
                    },
                    company: company || {},
                },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setEmailData((prev) => ({
                ...prev,
                message: response.data.body || '',
            }));
            setShowEmailModal(true);
        } catch (err) {
            console.error('Email preview error:', err.response?.data || err.message);
            setEmailData((prev) => ({ ...prev, message: '' }));
        }
        setModalLoading(false);
    };

    const handleCloseEmailModal = () => {
        setShowEmailModal(false);
        setAttachedFiles([]);
    };

    const handleSendEmail = async () => {
        const { to, subject, message } = emailData;
        if (!to) {
            alert('Please enter recipient email');
            return;
        }
        setSending(true);
        const formData = new FormData();
        formData.append('to', to);
        formData.append('cc', emailData.cc);
        formData.append('bcc', emailData.bcc);
        formData.append('subject', subject);
        formData.append('body', message);

        if (printRef.current) {
            try {
                const pdfBlob = await html2pdf()
                    .from(printRef.current)
                    .set({
                        margin: [0, 0, 0, 0],
                        filename: `${receipt?.receipt_ref || 'receipt'}.pdf`,
                        html2canvas: { scale: 2 },
                        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
                    })
                    .output('blob');
                const pdfFile = new File([pdfBlob], `${subject || 'receipt'}.pdf`, { type: 'application/pdf' });
                formData.append('attachments', pdfFile);
            } catch (err) {
                console.error('PDF generation error:', err);
                alert('เกิดข้อผิดพลาดในการสร้าง PDF');
                setSending(false);
                return;
            }
        }

        attachedFiles.forEach((file) => {
            formData.append('attachments', file);
        });

        try {
            await axios.post(
                `${process.env.REACT_APP_API_URL}/api/receipts/${id}/send-email`,
                formData,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'multipart/form-data',
                    },
                }
            );
            alert('Email sent successfully');
            setShowEmailModal(false);
        } catch (err) {
            console.error('Email error:', err.response?.data || err.message);
            alert(
                err.response?.status === 404
                    ? 'ไม่พบใบเสร็จหรือบริการส่งอีเมลไม่พร้อมใช้งาน'
                    : err.response?.status === 401
                    ? 'ไม่ได้รับอนุญาต กรุณา login ใหม่'
                    : `เกิดข้อผิดพลาดในการส่งอีเมล: ${err.response?.data?.message || err.message}`
            );
        } finally {
            setSending(false);
        }
    };

    const handleFileChange = (e) => {
        setAttachedFiles([...e.target.files]);
    };

    if (loading) {
        return (
            <div className="p-5 text-center">
                <Spinner animation="border" /> <span className="ms-2">กำลังโหลดใบเสร็จ...</span>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-5 text-center">
                <Alert variant="danger">{error}</Alert>
            </div>
        );
    }

    return (
        <>
            {modalLoading && (
                <Alert variant="info" className="text-center" style={{ fontWeight: 'bold' }}>
                    <Spinner animation="border" size="sm" /> Loading send email...
                </Alert>
            )}
            <div className="d-flex justify-content-end mb-3 gap-2 no-print" style={{ background: '#f8f9fa' }}>
                <ButtonGroup>
                    <Button variant="success" onClick={handleDownloadPDF}>
                        <i className="bi bi-file-earmark-arrow-down"></i> ดาวน์โหลด PDF
                    </Button>
                    <Button variant="primary" onClick={handlePrint}>
                        <i className="bi bi-printer"></i> พิมพ์
                    </Button>
                    <Button variant="warning" onClick={handleShowEmailModal} disabled={!receipt?.receipt_ref || modalLoading}>
                        <i className="bi bi-envelope"></i> ส่งอีเมล
                    </Button>
                </ButtonGroup>
            </div>
            <div className="d-flex justify-content-end mb-2 no-print">
                <ButtonGroup>
                    <Button
                        variant={copyType === 'original' ? "primary" : "outline-primary"}
                        onClick={() => setCopyType('original')}
                    >
                        ต้นฉบับ
                    </Button>
                    <Button
                        variant={copyType === 'sao-nao' ? "secondary" : "outline-secondary"}
                        onClick={() => setCopyType('sao-nao')}
                    >
                        สำเนา
                    </Button>
                </ButtonGroup>
            </div>

            <div ref={printRef} className="quotation-a4-paper">
                <ReceiptPaper
                    receipt={receipt || {}}
                    quotation={quotation || {}}
                    items={quotation?.items || []}
                    company={company || {}}
                    copyType={copyType}
                    mode="print"
                    signatureImage={signatureImage}
                />

            <Modal show={showEmailModal} onHide={handleCloseEmailModal}>
                <Modal.Header closeButton>
                    <Modal.Title>ส่งใบเสร็จ</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    {sending && (
                        <Alert variant="info" className="mb-3">
                            <Spinner animation="border" size="sm" /> กำลังส่งอีเมล...
                        </Alert>
                    )}
                    <div>
                        <label>ถึง:</label>
                        <input
                            type="email"
                            name="to"
                            value={emailData.to}
                            onChange={(e) =>
                                setEmailData((prev) => ({ ...prev, to: e.target.value }))
                            }
                            className="form-control mb-2"
                            placeholder="ระบุอีเมลผู้รับ"
                        />
                    </div>
                    <div>
                        <label>สำเนา (Cc):</label>
                        <input
                            type="email"
                            name="cc"
                            value={emailData.cc}
                            onChange={(e) =>
                                setEmailData((prev) => ({ ...prev, cc: e.target.value }))
                            }
                            className="form-control mb-2"
                            placeholder="ใส่อีเมล Cc (คั่นด้วย , หากหลายคน)"
                        />
                    </div>
                    <div>
                        <label>ซ่อนสำเนา (Bcc):</label>
                        <input
                            type="email"
                            name="bcc"
                            value={emailData.bcc}
                            onChange={(e) =>
                                setEmailData((prev) => ({ ...prev, bcc: e.target.value }))
                            }
                            className="form-control mb-2"
                            placeholder="ใส่อีเมล Bcc (คั่นด้วย , หากหลายคน)"
                        />
                    </div>
                    <div>
                        <label>หัวข้อ:</label>
                        <input
                            type="text"
                            name="subject"
                            value={emailData.subject}
                            onChange={(e) =>
                                setEmailData((prev) => ({ ...prev, subject: e.target.value }))
                            }
                            className="form-control mb-2"
                            placeholder="ระบุหัวข้อ"
                        />
                    </div>
                    <div>
                        <label>ไฟล์แนบ:</label>
                        <div className="mb-2">
                            {receipt?.receipt_ref && (
                                <span style={{ color: '#007bff' }}>{`${receipt.receipt_ref}.pdf`}</span>
                            )}
                        </div>
                        <div>
                            <span>แนบไฟล์เพิ่มเติม</span>
                            <input
                                type="file"
                                multiple
                                onChange={handleFileChange}
                                className="form-control mb-2"
                            />
                        </div>
                        {attachedFiles.length > 0 && (
                            <ul>
                                {Array.from(attachedFiles).map((file, index) => (
                                    <li key={index}>{file.name}</li>
                                ))}
                            </ul>
                        )}
                    </div>
                    <div>
                        <label>ข้อความ:</label>
                        <textarea
                            name="message"
                            value={emailData.message}
                            onChange={(e) =>
                                setEmailData((prev) => ({ ...prev, message: e.target.value }))
                            }
                            className="form-control mb-2"
                            placeholder="ระบุข้อความ"
                            rows="5"
                        />
                    </div>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={handleCloseEmailModal}>
                        ยกเลิก
                    </Button>
                    <Button variant="primary" onClick={handleSendEmail}>
                        ส่ง
                    </Button>
                </Modal.Footer>
            </Modal>
            </div>
        </>
    );
}
