import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import InvoicePaper from './InvoicePaper';
import axios from 'axios';
import { Spinner, Alert, Button, ButtonGroup, Modal } from 'react-bootstrap';
import html2pdf from 'html2pdf.js';
import "./InvoicePaper.css";

export default function InvoicePaperPage() {
    const { id } = useParams();
    const [quotation, setQuotation] = useState(null);
    const [company, setCompany] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const printRef = useRef();
    const token = localStorage.getItem('token');
    const [copyType, setCopyType] = useState('original');
    const [showEmailModal, setShowEmailModal] = useState(false);
    const [emailData, setEmailData] = useState({
        to: '',
        subject: '',
        message: '',
    });

    useEffect(() => {
        setLoading(true);
        setError('');
        axios
            .get(`${process.env.REACT_APP_API_URL}/api/quotations/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            .then((res) => {
                const q = { ...res.data, items: res.data.items || [] };
                setQuotation(q);
                setLoading(false);

                setEmailData({
                    to: q.contact_email || q.customer_email || '',
                    subject: `Invoice ${q.invoice_ref || q.quotation_no || ''}`.trim(),
                    message: '',
                });

                if (q.company_id) {
                    axios.get(`${process.env.REACT_APP_API_URL}/api/sme_company/${q.company_id}`, {
                        headers: { Authorization: `Bearer ${token}` }
                    })
                        .then(res2 => setCompany(res2.data))
                        .catch(() => setCompany(null));
                }
            })
            .catch((err) => {
                if (err.response && err.response.status === 404) {
                    setError('ไม่พบข้อมูลใบเสนอราคา');
                } else if (err.response && err.response.status === 401) {
                    setError('ไม่ได้รับอนุญาต กรุณา login ใหม่');
                } else {
                    setError('เกิดข้อผิดพลาดในการโหลดข้อมูล');
                }
                setLoading(false);
            });
    }, [id, token]);

    const handlePrint = () => {
        window.print();
    };

    const handleDownloadPDF = () => {
        if (!printRef.current) return;
        html2pdf()
            .from(printRef.current)
            .set({
                margin: [0, 0, 0, 0],
                filename: `${quotation?.quotation_no || 'quotation'}.pdf`,
                html2canvas: { scale: 2 },
                jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
            })
            .save();
    };

    const handleShowEmailModal = () => {
        if (!quotation?.invoice_ref) {
            alert('ไม่สามารถส่งอีเมลได้ เนื่องจากใบแจ้งหนี้ยังไม่ถูกสร้าง');
            return;
        }
        setShowEmailModal(true);
    };

    const handleCloseEmailModal = () => {
        setShowEmailModal(false);
    };

    const handleSendEmail = async () => {
        const { to, subject, message } = emailData;
        if (!to) {
            alert('กรุณากรอกอีเมลผู้รับ');
            return;
        }

        const amount = Number(quotation?.total || 0).toLocaleString(undefined, { minimumFractionDigits: 2 });
        const bodyLines = [
            `สวัสดี ${quotation?.contact_name || quotation?.customer_name || ''}`,
            '',
            'แนบใบแจ้งหนี้ของคุณไว้ให้เรียบร้อยแล้ว.',
            `เลขที่: ${quotation?.invoice_ref || quotation?.quotation_no || '-'}`,
            `ยอดเงิน: ${amount}`,
            `กำหนดชำระ: ${quotation?.due_date || ''}`,
            '',
            message || '', // Include user-entered message if any
            'ดู/ดาวน์โหลดเอกสารได้ที่ลิงก์นี้:',
            window.location.href,
            '',
            `${company?.company_name || ''}`,
        ];
        const body = bodyLines.join('\n');
        console.log('Sending email:', { to, subject, invoiceId: quotation?.invoice_ref });
        try {
            await axios.post(
                `${process.env.REACT_APP_API_URL}/api/invoices/56/send-email`,
                { to, subject, body },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            alert('ส่งอีเมลสำเร็จ');
            setShowEmailModal(false);
        } catch (err) {
            console.error('Email error:', err.response?.data || err.message);
            alert(
                err.response?.status === 404
                    ? 'ไม่พบใบแจ้งหนี้หรือบริการส่งอีเมลไม่พร้อมใช้งาน'
                    : err.response?.status === 401
                    ? 'ไม่ได้รับอนุญาต กรุณา login ใหม่'
                    : `เกิดข้อผิดพลาดในการส่งอีเมล: ${err.response?.data?.message || err.message}`
            );
        }
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setEmailData(prev => ({ ...prev, [name]: value }));
    };

    if (loading) {
        return (
            <div className="p-5 text-center">
                <Spinner animation="border" /> <span className="ms-2">กำลังโหลดใบเสนอราคา...</span>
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
            <div className="d-flex justify-content-end mb-3 gap-2 no-print" style={{ background: '#f8f9fa' }}>
                <ButtonGroup>
                    <Button variant="success" onClick={handleDownloadPDF}>
                        <i className="bi bi-file-earmark-arrow-down"></i> ดาวน์โหลด PDF
                    </Button>
                    <Button variant="warning" onClick={handleShowEmailModal} disabled={!quotation?.invoice_ref}>
                        <i className="bi bi-envelope"></i> ส่งอีเมล
                    </Button>
                    <Button variant="primary" onClick={handlePrint}>
                        <i className="bi bi-printer"></i> พิมพ์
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
                <InvoicePaper
                    quotation={quotation || {}}
                    items={quotation?.items || []}
                    company={company || {}}
                    mode="print"
                    copyType={copyType}
                />
            </div>

            {/* Email Modal */}
            <Modal show={showEmailModal} onHide={handleCloseEmailModal}>
                <Modal.Header closeButton>
                    <Modal.Title>Send</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <div>
                        <label>To:</label>
                        <input
                            type="email"
                            name="to"
                            value={emailData.to}
                            onChange={handleInputChange}
                            className="form-control mb-2"
                            placeholder="Set email"
                        />
                    </div>
                    <div>
                        <label>Subject:</label>
                        <input
                            type="text"
                            name="subject"
                            value={emailData.subject}
                            onChange={handleInputChange}
                            className="form-control mb-2"
                            placeholder="Set subject"
                        />
                    </div>
                    <div>
                        <label>Attached files:</label>
                        <div className="mb-2">
                            {quotation?.quotation_no && (
                                <span>{`IN-${quotation.quotation_no}_both.pdf (0.02 MB)`}</span>
                            )}
                        </div>
                    </div>
                    <div>
                        <label>Add message that want to send...</label>
                        <textarea
                            name="message"
                            value={emailData.message}
                            onChange={handleInputChange}
                            className="form-control mb-2"
                            rows="3"
                            placeholder="Add message here..."
                        ></textarea>
                    </div>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={handleCloseEmailModal}>
                        Cancel
                    </Button>
                    <Button variant="primary" onClick={handleSendEmail}>
                        Send
                    </Button>
                </Modal.Footer>
            </Modal>
        </>
    );
}