import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { Container, Button, Table, Form, Spinner, Modal } from 'react-bootstrap';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import ReconcileComponent from './ReconcileComponent';
import LedgerUploader from './LedgerUploader';
import PaymentUploader from './PaymentUploader';

const MySwal = withReactContent(Swal);

export default function UploadPreviewExcel() {
    const [file, setFile] = useState(null);
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [visibleRows, setVisibleRows] = useState(50);
    const [showHelp, setShowHelp] = useState(false);
    const [language, setLanguage] = useState(() => localStorage.getItem('language') || 'th');
    const scrollRef = useRef(null);
    const isDragging = useRef(false);
    const startX = useRef(0);
    const scrollLeft = useRef(0);
    const scrollTop = useRef(0);
    const startY = useRef(0);

    const handleChange = (rowIndex, colIndex, value) => {
        setData(prev => {
            const newRow = [...prev[rowIndex]];
            newRow[colIndex] = value;
            const newData = [...prev];
            newData[rowIndex] = newRow;
            return newData;
        });
    };

    const maxCols = Math.max(...data.map(row => row.length));
    const rowsToDisplay = data.slice(0, visibleRows);

    const scrollBy = (directionX, directionY = 0) => {
        if (scrollRef.current) {
            scrollRef.current.scrollBy({ left: directionX * 200, top: directionY * 100, behavior: 'smooth' });
        }
    };

    const handleMouseDown = (e) => {
        isDragging.current = true;
        startX.current = e.pageX - scrollRef.current.offsetLeft;
        startY.current = e.pageY - scrollRef.current.offsetTop;
        scrollLeft.current = scrollRef.current.scrollLeft;
        scrollTop.current = scrollRef.current.scrollTop;
    };

    const handleMouseLeave = () => { isDragging.current = false; };
    const handleMouseUp = () => { isDragging.current = false; };

    const handleMouseMove = (e) => {
        if (!isDragging.current) return;
        e.preventDefault();
        const x = e.pageX - scrollRef.current.offsetLeft;
        const y = e.pageY - scrollRef.current.offsetTop;
        const walkX = (x - startX.current) * 1;
        const walkY = (y - startY.current) * 1;
        scrollRef.current.scrollLeft = scrollLeft.current - walkX;
        scrollRef.current.scrollTop = scrollTop.current - walkY;
    };

    const handleLoadMore = () => {
        setVisibleRows(prev => Math.min(prev + 50, data.length));
    };

    // Sync language with Sidebar
    useEffect(() => {
        const onLang = (e) => setLanguage(e.detail || localStorage.getItem('language') || 'th');
        const onStorage = (e) => { if (e.key === 'language') setLanguage(e.newValue || 'th'); };
        window.addEventListener('language-changed', onLang);
        window.addEventListener('storage', onStorage);
        return () => {
            window.removeEventListener('language-changed', onLang);
            window.removeEventListener('storage', onStorage);
        };
    }, []);

    const lang = {
        th: {
            helpTitle: 'คู่มือการใช้งาน',
            helpSteps: [
                'เลือกไฟล์ Excel ที่ต้องการอัปโหลด (.xlsx เท่านั้น)',
                'คลิก "อัปโหลดและดูพรีวิว" ระบบจะแสดงข้อมูลให้ตรวจสอบและแก้ไขได้',
                'สามารถแก้ไขข้อมูลได้จากตารางโดยตรง',
                'เมื่อเสร็จแล้วคลิก "ดาวน์โหลดไฟล์ที่ประมวลผล" เพื่อบันทึกกลับเป็น Excel',
            ],
            close: 'ปิด',
            scrollLeft: '◀ เลื่อนไปซ้าย',
            scrollRight: 'เลื่อนไปขวา ▶',
            scrollUp: '▲ เลื่อนขึ้น',
            scrollDown: '▼ เลื่อนลง',
            column: 'คอลัมน์',
            loadMore: 'โหลดเพิ่มอีก 50 แถว',
        },
        en: {
            helpTitle: 'User Guide',
            helpSteps: [
                'Select an Excel file to upload (.xlsx only)',
                'Click "Upload & Preview" to review and edit data',
                'Edit cells directly in the table',
                'Click "Download Processed File" to save back to Excel',
            ],
            close: 'Close',
            scrollLeft: '◀ Scroll Left',
            scrollRight: 'Scroll Right ▶',
            scrollUp: '▲ Scroll Up',
            scrollDown: '▼ Scroll Down',
            column: 'Column',
            loadMore: 'Load 50 more rows',
        },
    };

    return (
        <Container fluid className="mt-4">
            <LedgerUploader
                data={data}
                setData={setData}
                file={file}
                setFile={setFile}
                loading={loading}
                setLoading={setLoading}
                setShowHelp={setShowHelp}
            />

            <PaymentUploader
                data={data}
                setData={setData}
                file={file}
                setFile={setFile}
                loading={loading}
                setLoading={setLoading}
            />

            <Modal show={showHelp} onHide={() => setShowHelp(false)}>
                <Modal.Header closeButton>
                    <Modal.Title>{lang[language].helpTitle}</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <ol>
                        {lang[language].helpSteps.map((s, i) => (
                            <li key={i}>{s}</li>
                        ))}
                    </ol>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowHelp(false)}>{lang[language].close}</Button>
                </Modal.Footer>
            </Modal>

            {data.length > 0 && (
                <>
                    <div className="d-flex justify-content-center gap-2 mb-2 sticky-bottom bg-white py-2 border-top" style={{ zIndex: 999 }}>
                        <Button size="sm" variant="outline-secondary" onClick={() => scrollBy(-1)}>{lang[language].scrollLeft}</Button>
                        <Button size="sm" variant="outline-secondary" onClick={() => scrollBy(1)}>{lang[language].scrollRight}</Button>
                        <Button size="sm" variant="outline-secondary" onClick={() => scrollBy(0, -1)}>{lang[language].scrollUp}</Button>
                        <Button size="sm" variant="outline-secondary" onClick={() => scrollBy(0, 1)}>{lang[language].scrollDown}</Button>
                    </div>

                    <div
                        ref={scrollRef}
                        style={{ overflow: 'auto', maxWidth: '100vw', maxHeight: '75vh', cursor: isDragging.current ? 'grabbing' : 'grab' }}
                        onMouseDown={handleMouseDown}
                        onMouseLeave={handleMouseLeave}
                        onMouseUp={handleMouseUp}
                        onMouseMove={handleMouseMove}
                    >
                        <Table bordered size="sm" className="table-sm">
                            <thead className="bg-light">
                                <tr>
                                    <th style={{ position: 'sticky', top: 0, left: 0, background: '#f8f9fa', zIndex: 2 }}>#</th>
                                    {[...Array(maxCols)].map((_, colIndex) => (
                                        <th
                                            key={colIndex}
                                            style={{
                                                position: 'sticky',
                                                top: 0,
                                                background: '#f8f9fa',
                                                zIndex: 1,
                                                minWidth: 120
                                            }}
                                        >
                                            {lang[language].column} {colIndex + 1}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {rowsToDisplay.map((row, rowIndex) => (
                                    <tr key={rowIndex}>
                                        <td style={{ position: 'sticky', left: 0, background: '#fff', zIndex: 1 }}>{rowIndex + 1}</td>
                                        {[...Array(maxCols)].map((_, colIndex) => (
                                            <td key={colIndex} style={{ minWidth: 120, padding: 2 }}>
                                                <Form.Control
                                                    type="text"
                                                    value={row[colIndex] ?? ''}
                                                    onChange={e => handleChange(rowIndex, colIndex, e.target.value)}
                                                    size="sm"
                                                    style={{ minWidth: 100 }}
                                                    onFocus={e => e.stopPropagation()}
                                                />
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </Table>
                    </div>

                    {visibleRows < data.length && (
                        <div className="text-center my-3">
                            <Button variant="secondary" onClick={handleLoadMore}>{lang[language].loadMore}</Button>
                        </div>
                    )}
                </>
            )}
        </Container>
    );
}
