// 📁 components/LedgerSteps.js
import React, { useState, useCallback } from 'react';
import { Card, Button, Row, Col, Spinner, Collapse } from 'react-bootstrap';
import { useDropzone } from 'react-dropzone';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import axios from 'axios';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';

const MySwal = withReactContent(Swal);

export default function LedgerSteps() {
    const [fileStep1, setFileStep1] = useState(null);
    const [file1, setFile1] = useState(null); // สำหรับ output_named.xlsx
    const [file2, setFile2] = useState(null); // สำหรับ UOB.xlsx
    const [loading, setLoading] = useState(false);
    const [openStep1, setOpenStep1] = useState(false);
    const [openStep2, setOpenStep2] = useState(false);
    const token = localStorage.getItem('token');

    // STEP 1
    const step1Dropzone = useDropzone({
        onDrop: useCallback(files => {
            if (files.length > 0) setFileStep1(files[0]);
        }, []),
        accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] },
        multiple: false
    });

    const handleUploadStep1 = async () => {
        if (!fileStep1) {
            return MySwal.fire({ icon: 'warning', title: 'กรุณาเลือกไฟล์', toast: true, position: 'top-end', timer: 2000, showConfirmButton: false });
        }

        try {
            setLoading(true);
            const formData = new FormData();
            formData.append('file', fileStep1);

            const res = await axios.post(`${process.env.REACT_APP_API_URL}/api/ledger-process/upload`, formData, { 
                responseType: 'blob',
            headers : {Authorization : `Bearer ${token}`}
            }, );

            const blob = new Blob([res.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', 'output_named.xlsx');
            document.body.appendChild(link);
            link.click();
            link.remove();

            MySwal.fire({ icon: 'success', title: 'ดาวน์โหลดไฟล์เรียบร้อย', toast: true, position: 'top-end', timer: 2000, showConfirmButton: false });
        } catch (err) {
            console.error(err);
            MySwal.fire({ icon: 'error', title: 'เกิดข้อผิดพลาด', toast: true, position: 'top-end', timer: 2000, showConfirmButton: false });
        } finally {
            setLoading(false);
        }
    };

    // STEP 2
    const step2Dropzone1 = useDropzone({
        onDrop: useCallback(files => {
            if (files.length > 0) setFile1(files[0]);
        }, []),
        accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] },
        multiple: false
    });

    const step2Dropzone2 = useDropzone({
        onDrop: useCallback(files => {
            if (files.length > 0) setFile2(files[0]);
        }, []),
        accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] },
        multiple: false
    });

    const handleStep2Upload = async () => {
        if (!file1 || !file2) {
            return MySwal.fire({
                icon: 'warning',
                title: 'กรุณาเลือกไฟล์ทั้ง 2 ฝั่ง',
                toast: true,
                position: 'top-end',
                timer: 3000,
                showConfirmButton: false
            });
        }

        // 🧾 แสดง popup แจ้งข้อมูลเบื้องต้น
        const result = await MySwal.fire({
            icon: 'info',
            title: 'คุณต้องการดำเนินการจับคู่ข้อมูลกับธนาคารหรือไม่?',
            html: `
            <p>📄 ไฟล์ Ledger: <b>${file1.name}</b></p>
            <p>🏦 ไฟล์ธนาคาร: <b>${file2.name}</b></p>
            <p>ระบบจะประมวลผลและแสดงผลลัพธ์ที่สามารถดาวน์โหลดได้</p>
        `,
            showCancelButton: true,
            confirmButtonText: '📥 ดำเนินการ',
            cancelButtonText: '❌ ยกเลิก',
            reverseButtons: true
        });

        if (!result.isConfirmed) return;

        try {
            setLoading(true);

            const formData = new FormData();
            formData.append('receivematch', file1);
            formData.append('bank', file2);

            const res = await axios.post(`${process.env.REACT_APP_API_URL}/api/reconcile/match-bank`, formData, {
                responseType: 'blob',
                headers: { Authorization: `Bearer ${token}` }
            },);

            MySwal.close(); // ✅ ปิด popup loading ก่อนดาวน์โหลด

            const blob = new Blob([res.data], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            });

            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', 'UOB_matched_colored.xlsx');
            document.body.appendChild(link);
            link.click();
            link.remove();

            MySwal.fire({
                icon: 'success',
                title: 'ดาวน์โหลดผลลัพธ์เรียบร้อย',
                toast: true,
                position: 'top-end',
                timer: 2000,
                showConfirmButton: false
            });
        } catch (err) {
            console.error(err);
            MySwal.close(); // ✅ ปิด loading ถ้า error
            MySwal.fire({
                icon: 'error',
                title: 'เกิดข้อผิดพลาดในการประมวลผล',
                toast: true,
                position: 'top-end',
                timer: 3000,
                showConfirmButton: false
            });
        } finally {
            setLoading(false);
        }
    };




    return (
        <Card className="shadow border-0 rounded">

            <Card.Body>
                <h5 className="fw-bold mb-4"><i className="bi bi-gear-fill me-2 text-primary"></i>รายงานรับชำระหนี้ บริษัท ปทุมเฟล็กซ์ แพ็คเกจจิ้ง จำกัด (สำนักงานใหญ่)</h5>

                {/* STEP 1 */}
                <Button onClick={() => setOpenStep1(!openStep1)} variant="primary" className="mb-3">
                    <i className="bi bi-1-circle me-2"></i>อัปโหลดไฟล์ รายงานรับชำระหนี้
                </Button>
                <Collapse in={openStep1}>
                    <div className="p-3 bg-light rounded border mb-4">
                        <div {...step1Dropzone.getRootProps({ className: 'dropzone p-4 text-center border border-primary bg-white rounded' })}>
                            <input {...step1Dropzone.getInputProps()} />
                            <p>📁 ลากไฟล์  รายงานรับชำระหนี้ บริษัท ปทุมเฟล็กซ์ แพ็คเกจจิ้ง จำกัด (สำนักงานใหญ่).xlsx หรือคลิกเพื่อเลือก</p>
                            {fileStep1 && <p className="text-success mt-2">✅ <strong>{fileStep1.name}</strong></p>}
                        </div>
                        <div className="text-center mt-3">
                            <Button onClick={handleUploadStep1} disabled={loading} variant="success">
                                {loading ? <Spinner animation="border" size="sm" /> : '📤 ประมวลผลและดาวน์โหลด'}
                            </Button>
                        </div>
                    </div>
                </Collapse>

                {/* STEP 2 */}
                <Button onClick={() => setOpenStep2(!openStep2)} variant="warning" className="mb-3">
                    <i className="bi bi-2-circle me-2"></i>ตรวจสอบกับธนาคาร (Bank)
                </Button>
                <Collapse in={openStep2}>
                    <div className="mb-4 border p-3 rounded bg-light">
                        <Row>
                            <Col md={6}>
                                <h6 className="mb-2 text-primary">📄 Output จาก Step 1</h6>
                                <div {...step2Dropzone1.getRootProps({ className: 'dropzone p-4 border border-primary rounded text-center bg-white mb-3' })}>
                                    <input {...step2Dropzone1.getInputProps()} />
                                    <p>📁 ลากไฟล์ output_named.xlsx หรือคลิกเพื่อเลือก</p>
                                </div>
                                {file1 && <div className="alert alert-success p-2">✅ <strong>{file1.name}</strong></div>}
                            </Col>
                            <Col md={6}>
                                <h6 className="mb-2 text-warning">🏦 ไฟล์ธนาคาร Bank</h6>
                                <div {...step2Dropzone2.getRootProps({ className: 'dropzone p-4 border border-warning rounded text-center bg-white mb-3' })}>
                                    <input {...step2Dropzone2.getInputProps()} />
                                    <p>📁 ลากไฟล์ธนาคาร Bank.xlsx หรือคลิกเพื่อเลือก</p>
                                </div>
                                {file2 && <div className="alert alert-success p-2">✅ <strong>{file2.name}</strong></div>}
                            </Col>
                        </Row>

                        <Row className="text-center mt-3">
                            <Col>
                                <Button
                                    variant="warning"
                                    onClick={handleStep2Upload}
                                    disabled={loading || !file1 || !file2}
                                >
                                    {loading ? <Spinner animation="border" size="sm" /> : '🏁 จับคู่และดาวน์โหลดผลลัพธ์ธนาคาร'}
                                </Button>
                            </Col>
                        </Row>
                    </div>
                </Collapse>
            </Card.Body>
        </Card>
    );
}
