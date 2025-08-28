import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { Container, Row, Col, Form, Button, Accordion, ListGroup, Modal } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import MergeModal from './MergeModal';

export default function ComparePage() {
    const [fileA, setFileA] = useState(null);
    const [fileB, setFileB] = useState(null);
    const [columnsA, setColumnsA] = useState([]);
    const [columnsB, setColumnsB] = useState([]);
    const [selectedColA, setSelectedColA] = useState('');
    const [selectedColB, setSelectedColB] = useState('');
    const [result, setResult] = useState(null);
    const [showGuide, setShowGuide] = useState(false);
    const [headerRowA, setHeaderRowA] = useState('');
    const [headerRowB, setHeaderRowB] = useState('');
    const navigate = useNavigate();

    const readHeaders = (file, setColumns, headerRow = 1) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const data = new Uint8Array(e.target.result);
            const wb = XLSX.read(data, { type: 'array' });
            const sheet = wb.Sheets[wb.SheetNames[0]];
            const json = XLSX.utils.sheet_to_json(sheet, { header: 1 });
            const rowIdx = parseInt(headerRow) - 1;
            if (json[rowIdx]) {
                setColumns(json[rowIdx]);
            } else {
                alert('ไม่พบข้อมูลในแถวดังกล่าว');
                setColumns([]);
            }
        };
        reader.readAsArrayBuffer(file);
    };

    const handleFileA = (e) => {
        const f = e.target.files[0];
        setFileA(f);
        setColumnsA([]);
        if (headerRowA) readHeaders(f, setColumnsA, headerRowA);
    };

    const handleFileB = (e) => {
        const f = e.target.files[0];
        setFileB(f);
        setColumnsB([]);
        if (headerRowB) readHeaders(f, setColumnsB, headerRowB);
    };

    const handleCompare = async () => {
        if (!fileA || !fileB || !selectedColA || !selectedColB) {
            alert('กรุณาเลือกไฟล์และคอลัมน์ให้ครบ');
            return;
        }

        const formData = new FormData();
        formData.append('fileA', fileA);
        formData.append('fileB', fileB);
        formData.append('colA', selectedColA);
        formData.append('colB', selectedColB);

        try {
            const res = await fetch(`${process.env.REACT_APP_API_URL}/api/compare/json`, {
                method: 'POST',
                body: formData,
            });

            const data = await res.json();
            setResult(data);
        } catch (err) {
            console.error(err);
            alert('เกิดข้อผิดพลาดขณะเปรียบเทียบ');
        }
    };

    const handleDownload = async () => {
        const formData = new FormData();
        formData.append('fileA', fileA);
        formData.append('fileB', fileB);
        formData.append('colA', selectedColA);
        formData.append('colB', selectedColB);

        const response = await fetch(`${process.env.REACT_APP_API_URL}/api/compare`, {
            method: 'POST',
            body: formData,
        });

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', 'ผลการเปรียบเทียบ.xlsx');
        document.body.appendChild(link);
        link.click();
        link.remove();
    };

    return (
        <Container className="py-4">
            <h2 className="mb-4">📊 เปรียบเทียบข้อมูล Excel</h2>
            <div className="d-flex gap-2 mb-3">
                <Button variant="outline-dark" onClick={() => navigate('/dashboard/:year')}>🏠 กลับหน้า Dashboard</Button>
                <Button variant="info" onClick={() => setShowGuide(true)}>❓ คู่มือการใช้งาน</Button>
                <MergeModal />
            </div>

            <Row className="mb-3">
                <Col md={6}>
                    <Form.Group controlId="fileA">
                        <Form.Label>📁 ไฟล์ A</Form.Label>
                        <Form.Control type="file" onChange={handleFileA} />
                    </Form.Group>
                    <Form.Group controlId="headerRowA" className="mt-2">
                        <Form.Label>🔢 แถว Header ของไฟล์ A</Form.Label>
                        <Form.Control type="number" value={headerRowA} min={1} onChange={(e) => {
                            const val = e.target.value;
                            setHeaderRowA(val);
                            if (fileA && val) readHeaders(fileA, setColumnsA, val);
                        }} />
                    </Form.Group>
                    <Form.Select onChange={(e) => setSelectedColA(e.target.value)} className="mt-2" disabled={!columnsA.length}>
                        <option value="">เลือกคอลัมน์ใน A</option>
                        {columnsA.map((col, idx) => <option key={idx} value={col}>{col}</option>)}
                    </Form.Select>
                </Col>
                <Col md={6}>
                    <Form.Group controlId="fileB">
                        <Form.Label>📁 ไฟล์ B</Form.Label>
                        <Form.Control type="file" onChange={handleFileB} />
                    </Form.Group>
                    <Form.Group controlId="headerRowB" className="mt-2">
                        <Form.Label>🔢 แถว Header ของไฟล์ B</Form.Label>
                        <Form.Control type="number" value={headerRowB} min={1} onChange={(e) => {
                            const val = e.target.value;
                            setHeaderRowB(val);
                            if (fileB && val) readHeaders(fileB, setColumnsB, val);
                        }} />
                    </Form.Group>
                    <Form.Select onChange={(e) => setSelectedColB(e.target.value)} className="mt-2" disabled={!columnsB.length}>
                        <option value="">เลือกคอลัมน์ใน B</option>
                        {columnsB.map((col, idx) => <option key={idx} value={col}>{col}</option>)}
                    </Form.Select>
                </Col>
            </Row>

            <div className="d-flex gap-3 mb-3">
                <Button variant="primary" onClick={handleCompare}>🔍 เปรียบเทียบและแสดงผล</Button>
                <Button variant="success" onClick={handleDownload}>⬇️ ดาวน์โหลด Excel</Button>
            </div>

            {result && (
                <Accordion defaultActiveKey="0" className="mt-4">
                    <Accordion.Item eventKey="0">
                        <Accordion.Header>✅ ตรงกัน ({result.match.length})</Accordion.Header>
                        <Accordion.Body style={{ maxHeight: '250px', overflowY: 'auto' }}>
                            <ListGroup>
                                {result.match.map((v, i) => <ListGroup.Item key={i}>{v}</ListGroup.Item>)}
                            </ListGroup>
                        </Accordion.Body>
                    </Accordion.Item>
                    <Accordion.Item eventKey="1">
                        <Accordion.Header>❌ เฉพาะใน A ({result.onlyInA.length})</Accordion.Header>
                        <Accordion.Body style={{ maxHeight: '250px', overflowY: 'auto' }}>
                            <ListGroup variant="flush">
                                {result.onlyInA.map((v, i) => <ListGroup.Item key={i}>{v}</ListGroup.Item>)}
                            </ListGroup>
                        </Accordion.Body>
                    </Accordion.Item>
                    <Accordion.Item eventKey="2">
                        <Accordion.Header>❌ เฉพาะใน B ({result.onlyInB.length})</Accordion.Header>
                        <Accordion.Body style={{ maxHeight: '250px', overflowY: 'auto' }}>
                            <ListGroup variant="flush">
                                {result.onlyInB.map((v, i) => <ListGroup.Item key={i}>{v}</ListGroup.Item>)}
                            </ListGroup>
                        </Accordion.Body>
                    </Accordion.Item>
                </Accordion>
            )}

            <Modal show={showGuide} onHide={() => setShowGuide(false)}>
                <Modal.Header closeButton>
                    <Modal.Title>📘 คู่มือการใช้งาน</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <ol>
                        <li>📁 เลือกไฟล์ Excel 2 ไฟล์ที่ต้องการเปรียบเทียบ</li>
                        <li>🔢 กำหนดแถว Header ในแต่ละไฟล์</li>
                        <li>📌 เลือกคอลัมน์ที่ใช้ในการเปรียบเทียบ เช่น "เลขที่เอกสาร"</li>
                        <li>🔍 กดปุ่ม "เปรียบเทียบและแสดงผล"</li>
                        <li>⬇️ สามารถดาวน์โหลดผลลัพธ์เป็นไฟล์ Excel ได้</li>
                    </ol>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowGuide(false)}>ปิดหน้าต่าง</Button>
                </Modal.Footer>
            </Modal>
        </Container>
    );
}
