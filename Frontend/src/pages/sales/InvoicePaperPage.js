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

    const handleSendEmail = async () => {
    if (!quotation?.invoice_ref) {
        alert('ไม่สามารถส่งอีเมลได้ เนื่องจากใบแจ้งหนี้ยังไม่ถูกสร้าง');
        return;
    }

    let to = quotation?.contact_email || quotation?.customer_email || '';
    if (!to) {
        to = window.prompt('กรุณากรอกอีเมลผู้รับ (Recipient Email)', '');
        if (!to) return; // User canceled the prompt
    } else {
        // Show a confirmation popup with prefilled email
        to = window.prompt('กรุณาตรวจสอบหรือแก้ไขอีเมลผู้รับ (Recipient Email)', to);
        if (!to) return; // User canceled the prompt
    }

    const amount = Number(quotation?.total || 0).toLocaleString(undefined, { minimumFractionDigits: 2 });
    const subject = `Invoice ${quotation?.invoice_ref || quotation?.quotation_no || ''}`.trim();
    const bodyLines = [
        `สวัสดี ${quotation?.contact_name || quotation?.customer_name || ''}`,
        '',
        'แนบใบแจ้งหนี้ของคุณไว้ให้เรียบร้อยแล้ว.',
        `เลขที่: ${quotation?.invoice_ref || quotation?.quotation_no || '-'}`,
        `ยอดเงิน: ${amount}`,
        `กำหนดชำระ: ${quotation?.due_date || ''}`,
        '',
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
