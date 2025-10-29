import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import CreditNotePaper from './CreditNotePaper';
import axios from 'axios';
import { Spinner, Alert, Button, ButtonGroup } from 'react-bootstrap';
import html2pdf from 'html2pdf.js';
import "./CreditNotePaper.css";

export default function CreditNotePaperPage() {
    const { id } = useParams();
    const [creditNote, setCreditNote] = useState(null);
    const [quotation, setQuotation] = useState(null);
    const [company, setCompany] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const printRef = useRef();
    const token = localStorage.getItem('token');
    const [copyType, setCopyType] = useState('original');

    useEffect(() => {
        setLoading(true);
        setError('');
        axios
            .get(`${process.env.REACT_APP_API_URL}/api/credit-notes/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            .then((res) => {
                setCreditNote(res.data);
                // โหลด Quotation โดยใช้ quotation_id
                return axios.get(`${process.env.REACT_APP_API_URL}/api/quotations/${res.data.quotation_id}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
            })
            .then(res2 => {
                setQuotation(res2.data);
                // โหลด company ถ้ามี
                if (res2.data.company_id) {
                    return axios.get(`${process.env.REACT_APP_API_URL}/api/sme_company/${res2.data.company_id}`, {
                        headers: { Authorization: `Bearer ${token}` }
                    }).then(res3 => setCompany(res3.data));
                }
            })
            .catch((err) => {
                setError('ไม่พบข้อมูลใบลดหนี้หรือใบแจ้งหนี้');
            })
            .finally(() => setLoading(false));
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
                filename: `${creditNote?.credit_note_no || 'credit_note'}.pdf`,
                html2canvas: { scale: 2 },
                jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
            })
            .save();
    };

    if (loading) {
        return (
            <div className="p-5 text-center">
                <Spinner animation="border" /> <span className="ms-2">กำลังโหลดใบลดหนี้...</span>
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
            <div ref={printRef} >
                <CreditNotePaper
                    creditNote={creditNote || {}}
                    quotation={quotation || {}}
                    items={creditNote?.items || []}
                    company={company || {}}
                    copyType={copyType}
                />
            </div>
        </>
    );
}
