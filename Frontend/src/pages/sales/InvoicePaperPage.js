import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import InvoicePaper from './InvoicePaper';
import axios from 'axios';
import { Spinner, Alert, Button, ButtonGroup } from 'react-bootstrap';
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
    const [copyType, setCopyType] = useState('original'); // 'original' หรือ 'sao-nao'
    const [showEmailModal, setShowEmailModal] = useState(false);
    const [emailTo, setEmailTo] = useState('');
    const [emailSubject, setEmailSubject] = useState('');
    const [emailBody, setEmailBody] = useState('');
    const [attachment, setAttachment] = useState(null);

    // 1. โหลด Quotation ก่อน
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

                // Pre-fill email fields
                setEmailTo(q.contact_email || q.customer_email || '');
                setEmailSubject(`Invoice ${q.invoice_ref || q.quotation_no || ''}`.trim());
                const amount = Number(q?.total || 0).toLocaleString(undefined, { minimumFractionDigits: 2 });
                const bodyLines = [
                    `สวัสดี ${q?.contact_name || q?.customer_name || ''}`,
                    '',
                    'แนบใบแจ้งหนี้ของคุณไว้ให้เรียบร้อยแล้ว.',
                    `เลขที่: ${q?.invoice_ref || q?.quotation_no || '-'}`,
                    `ยอดเงิน: ${amount}`,
                    `กำหนดชำระ: ${q?.due_date || ''}`,
                    '',
                    'ดู/ดาวน์โหลดเอกสารได้ที่ลิงก์นี้:',
                    window.location.href,
                    '',
                    `${company?.company_name || ''}`,
                ];
                setEmailBody(bodyLines.join('\n'));

                // 2. ถ้ามี company_id ให้โหลด company ต่อ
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

    const handleSendEmail = () => {
        if (!quotation?.invoice_ref) {
            alert('ไม่สามารถส่งอีเมลได้ เนื่องจากใบแจ้งหนี้ยังไม่ถูกสร้าง');
            return;
        }
        setShowEmailModal(true);
    };

    const handleEmailSubmit = async () => {
        const formData = new FormData();
        formData.append('to', emailTo);
        formData.append('subject', emailSubject);
        formData.append('body', emailBody);
        if (attachment) {
            formData.append('attachment', attachment);
        }

        try {
            await axios.post(
                `${process.env.REACT_APP_API_URL}/api/invoices/56/send-email`,
                formData,
                { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' } }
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

    const handleFileChange = (e) => {
        setAttachment(e.target.files[0]);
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
                    <Button variant="warning" onClick={handleSendEmail} disabled={!quotation?.invoice_ref}>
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
        </>
    );
}
