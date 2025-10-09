import React, { useEffect, useState } from 'react';
import axios from 'axios';
import * as XLSX from 'xlsx';
import { Table, Button, Container, Spinner } from 'react-bootstrap';
import Sidebar from '../Components/Sidebar';
export default function OcrCreditDocsPage() {
    const [docs, setDocs] = useState([]);
    const [loading, setLoading] = useState(false);
    const token = localStorage.getItem('token');

    const fetchDocs = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/ocrcredit`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            setDocs(res.data);
        } catch (error) {
            console.error('Failed to fetch credit docs:', error);
        } finally {
            setLoading(false);
        }
    };
    const exportTransactionsToExcel = (jsonRaw, filename = 'transactions') => {
        try {
            const json = typeof jsonRaw === 'string' ? JSON.parse(jsonRaw) : jsonRaw;

            const transactions = json?.processed?.transactions;
            if (!Array.isArray(transactions) || transactions.length === 0) {
                alert('❌ ไม่พบข้อมูล transactions ใน jsonraw');
                return;
            }

            const worksheet = XLSX.utils.json_to_sheet(transactions);
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, 'Transactions');

            XLSX.writeFile(workbook, `${filename}_transactions.xlsx`);
        } catch (err) {
            console.error('❌ Failed to export transactions:', err);
            alert('Export ผิดพลาด: โปรดตรวจสอบข้อมูล jsonraw');
        }
    };

    const exportJsonRawToExcel = (doc) => {
        try {
            const json = typeof doc.jsonraw === 'string' ? JSON.parse(doc.jsonraw) : doc.jsonraw;
            let sheetData;

            if (Array.isArray(json.transactions)) {
                sheetData = json.transactions;
            } else if (typeof json === 'object') {
                sheetData = [json]; // แปลงเป็นแถวเดียว
            } else {
                alert('jsonraw ไม่อยู่ในรูปแบบที่สามารถ export ได้');
                return;
            }

            const worksheet = XLSX.utils.json_to_sheet(sheetData);
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, 'OCR JSONRaw');

            const filename = doc.filename.replace(/\.[^/.]+$/, '');
            XLSX.writeFile(workbook, `${filename}_jsonraw.xlsx`);
        } catch (err) {
            console.error('Export failed:', err);
            alert('Export ผิดพลาด: jsonraw อาจมีปัญหา');
        }
    };

    useEffect(() => {
        fetchDocs();
    }, []);

    return (
        <Container className="py-4">
            <Sidebar />
            <h3 className="mb-4">💳 รายการใบแจ้งยอดบัตรเครดิต (OCR)</h3>
            <div className="d-flex justify-content-between mb-3">
                <Button variant="outline-primary" onClick={fetchDocs}>🔄 โหลดข้อมูลใหม่</Button>
            </div>
            {loading ? (
                <div className="text-center"><Spinner animation="border" variant="primary" /></div>
            ) : (
                <Table striped bordered hover responsive>
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>ชื่อไฟล์</th>
                            <th>วันที่</th>
                            <th>Export JSONRaw</th>
                        </tr>
                    </thead>
                    <tbody>
                        {docs.map((doc, idx) => (
                            <tr key={doc.id}>
                                <td>{idx + 1}</td>
                                <td>{doc.filename}</td>
                                <td>{new Date(doc.created_at).toLocaleString()}</td>
                                <td>
                                    <Button variant="success" size="sm" onClick={() => exportJsonRawToExcel(doc)}>
                                        📤 Export JSONRaw
                                    </Button>
                                    <Button
                                        variant="outline-success"
                                        size="sm"
                                        onClick={() => exportTransactionsToExcel(doc.jsonraw, doc.filename)}
                                    >
                                        📤 Export Transactions
                                    </Button>

                                </td>
                            </tr>
                        ))}
                    </tbody>
                </Table>
            )}
        </Container>
    );
}
