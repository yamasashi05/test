// 📁 components/LedgerSteps.js
import React, { useState, useCallback, useEffect } from 'react';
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
    const [language, setLanguage] = useState(() => localStorage.getItem('language') || 'th');
    const token = localStorage.getItem('token');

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
            needFile: 'กรุณาเลือกไฟล์',
            downloaded: 'ดาวน์โหลดไฟล์เรียบร้อย',
            error: 'เกิดข้อผิดพลาด',
            needBoth: 'กรุณาเลือกไฟล์ทั้ง 2 ฝั่ง',
            confirmTitle: 'คุณต้องการดำเนินการจับคู่ข้อมูลกับธนาคารหรือไม่?',
            confirmHtml: (f1, f2) => `
            <p>📄 ไฟล์ Ledger: <b>${f1}</b></p>
            <p>🏦 ไฟล์ธนาคาร: <b>${f2}</b></p>
            <p>ระบบจะประมวลผลและแสดงผลลัพธ์ที่สามารถดาวน์โหลดได้</p>
            `,
            confirmBtn: '📥 ดำเนินการ',
            cancelBtn: '❌ ยกเลิก',
            resultDownloaded: 'ดาวน์โหลดผลลัพธ์เรียบร้อย',
            processError: 'เกิดข้อผิดพลาดในการประมวลผล',
            header: 'รายงานรับชำระหนี้ บริษัท ปทุมเฟล็กซ์ แพ็คเกจจิ้ง จำกัด (สำนักงานใหญ่)',
            step1Btn: 'อัปโหลดไฟล์ รายงานรับชำระหนี้',
            step1Drop: '📁 ลากไฟล์  รายงานรับชำระหนี้ บริษัท ปทุมเฟล็กซ์ แพ็คเกจจิ้ง จำกัด (สำนักงานใหญ่).xlsx หรือคลิกเพื่อเลือก',
            step1Action: '📤 ประมวลผลและดาวน์โหลด',
            step2Btn: 'ตรวจสอบกับธนาคาร (Bank)',
            outputStep1: '📄 Output จาก Step 1',
            dropOutputNamed: '📁 ลากไฟล์ output_named.xlsx หรือคลิกเพื่อเลือก',
            bankFile: '🏦 ไฟล์ธนาคาร Bank',
            dropBank: '📁 ลากไฟล์ธนาคาร Bank.xlsx หรือคลิกเพื่อเลือก',
            step2Action: '🏁 จับคู่และดาวน์โหลดผลลัพธ์ธนาคาร',
        },
        en: {
            needFile: 'Please select a file',
            downloaded: 'File downloaded',
            error: 'An error occurred',
            needBoth: 'Please select both files',
            confirmTitle: 'Proceed to match with bank?',
            confirmHtml: (f1, f2) => `
            <p>📄 Ledger file: <b>${f1}</b></p>
            <p>🏦 Bank file: <b>${f2}</b></p>
            <p>The system will process and provide a downloadable result.</p>
            `,
            confirmBtn: '📥 Continue',
            cancelBtn: '❌ Cancel',
            resultDownloaded: 'Result downloaded',
            processError: 'Error during processing',
            header: 'Receipts report - Pathumflex Packaging (Head Office)',
            step1Btn: 'Upload Receipts Report',
            step1Drop: '📁 Drag receipts report (.xlsx) here or click to choose',
            step1Action: '📤 Process & Download',
            step2Btn: 'Check with Bank',
            outputStep1: '📄 Output from Step 1',
            dropOutputNamed: '📁 Drag output_named.xlsx or click to choose',
            bankFile: '🏦 Bank file',
            dropBank: '📁 Drag Bank.xlsx or click to choose',
            step2Action: '🏁 Match & Download Bank Result',
        },
    };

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
            return MySwal.fire({ icon: 'warning', title: lang[language].needFile, toast: true, position: 'top-end', timer: 2000, showConfirmButton: false });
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

            MySwal.fire({ icon: 'success', title: lang[language].downloaded, toast: true, position: 'top-end', timer: 2000, showConfirmButton: false });
        } catch (err) {
            console.error(err);
            MySwal.fire({ icon: 'error', title: lang[language].error, toast: true, position: 'top-end', timer: 2000, showConfirmButton: false });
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
                title: lang[language].needBoth,
                toast: true,
                position: 'top-end',
                timer: 3000,
                showConfirmButton: false
            });
        }

        // 🧾 แสดง popup แจ้งข้อมูลเบื้องต้น
        const result = await MySwal.fire({
            icon: 'info',
            title: lang[language].confirmTitle,
            html: lang[language].confirmHtml(file1.name, file2.name),
            showCancelButton: true,
            confirmButtonText: lang[language].confirmBtn,
            cancelButtonText: lang[language].cancelBtn,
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
                title: lang[language].resultDownloaded,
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
                title: lang[language].processError,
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
                <h5 className="fw-bold mb-4"><i className="bi bi-gear-fill me-2 text-primary"></i>{lang[language].header}</h5>

                {/* STEP 1 */}
                <Button onClick={() => setOpenStep1(!openStep1)} variant="primary" className="mb-3">
                    <i className="bi bi-1-circle me-2"></i>{lang[language].step1Btn}
                </Button>
                <Collapse in={openStep1}>
                    <div className="p-3 bg-light rounded border mb-4">
                        <div {...step1Dropzone.getRootProps({ className: 'dropzone p-4 text-center border border-primary bg-white rounded' })}>
                            <input {...step1Dropzone.getInputProps()} />
                            <p>{lang[language].step1Drop}</p>
                            {fileStep1 && <p className="text-success mt-2">✅ <strong>{fileStep1.name}</strong></p>}
                        </div>
                        <div className="text-center mt-3">
                            <Button onClick={handleUploadStep1} disabled={loading} variant="success">
                                {loading ? <Spinner animation="border" size="sm" /> : lang[language].step1Action}
                            </Button>
                        </div>
                    </div>
                </Collapse>

                {/* STEP 2 */}
                <Button onClick={() => setOpenStep2(!openStep2)} variant="warning" className="mb-3">
                    <i className="bi bi-2-circle me-2"></i>{lang[language].step2Btn}
                </Button>
                <Collapse in={openStep2}>
                    <div className="mb-4 border p-3 rounded bg-light">
                        <Row>
                            <Col md={6}>
                                <h6 className="mb-2 text-primary">{lang[language].outputStep1}</h6>
                                <div {...step2Dropzone1.getRootProps({ className: 'dropzone p-4 border border-primary rounded text-center bg-white mb-3' })}>
                                    <input {...step2Dropzone1.getInputProps()} />
                                    <p>{lang[language].dropOutputNamed}</p>
                                </div>
                                {file1 && <div className="alert alert-success p-2">✅ <strong>{file1.name}</strong></div>}
                            </Col>
                            <Col md={6}>
                                <h6 className="mb-2 text-warning">{lang[language].bankFile}</h6>
                                <div {...step2Dropzone2.getRootProps({ className: 'dropzone p-4 border border-warning rounded text-center bg-white mb-3' })}>
                                    <input {...step2Dropzone2.getInputProps()} />
                                    <p>{lang[language].dropBank}</p>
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
                                    {loading ? <Spinner animation="border" size="sm" /> : lang[language].step2Action}
                                </Button>
                            </Col>
                        </Row>
                    </div>
                </Collapse>
            </Card.Body>
        </Card>
    );
}
