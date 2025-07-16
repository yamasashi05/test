import React, { useState, useCallback } from 'react';
import { Card, Button, Row, Col, Spinner, Collapse } from 'react-bootstrap';
import { useDropzone } from 'react-dropzone';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import axios from 'axios';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';

const MySwal = withReactContent(Swal);

export default function PaymentSteps() {
  const [file, setFile] = useState(null);
  const [file1, setFile1] = useState(null); // output_named.xlsx
  const [file2List, setFile2List] = useState([]); // invoice.xlsx หลายไฟล์
  const [loading, setLoading] = useState(false);
  const [openStep1, setOpenStep1] = useState(false);
  const [openStep2, setOpenStep2] = useState(false);
  const [file3, setFile3] = useState(null); // matched_invoice_pv_combined.xlsx
  const [file4, setFile4] = useState(null); // UOB.xlsx
  const [openStep3, setOpenStep3] = useState(false);
  const token = localStorage.getItem('token');
  const onDropFile3 = useCallback((acceptedFiles) => {
    if (acceptedFiles.length > 0) {
      setFile3(acceptedFiles[0]);
    }
  }, []);

  const onDropFile4 = useCallback((acceptedFiles) => {
    if (acceptedFiles.length > 0) {
      setFile4(acceptedFiles[0]);
    }
  }, []);

  const step3Dropzone1 = useDropzone({
    onDrop: onDropFile3,
    accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] },
    multiple: false
  });

  const step3Dropzone2 = useDropzone({
    onDrop: onDropFile4,
    accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] },
    multiple: false
  });
  const handleStep3Upload = async () => {
    if (!file3 || !file4) {
      return MySwal.fire({
        icon: 'warning',
        title: 'กรุณาเลือกไฟล์ทั้ง 2 ฝั่ง',
        toast: true,
        position: 'top-end',
        timer: 3000,
        showConfirmButton: false
      });
    }

    try {
      setLoading(true);
      const formData = new FormData();
      formData.append('matched_file', file3); // ✅ ตรงกับ backend
      formData.append('uob_file', file4);

      const res = await axios.post(`${process.env.REACT_APP_API_URL}/api/reconcilepayment/reconcile-uob`, formData, {
        responseType: 'blob',
        headers: { Authorization: `Bearer ${token}` }
      });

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


  const onDropStep1 = useCallback((acceptedFiles) => {
    if (acceptedFiles.length > 0) {
      setFile(acceptedFiles[0]);
    }
  }, []);

  const onDropFile1 = useCallback((acceptedFiles) => {
    if (acceptedFiles.length > 0) {
      setFile1(acceptedFiles[0]);
    }
  }, []);

  const onDropFile2 = useCallback((acceptedFiles) => {
    if (acceptedFiles.length > 0) {
      setFile2List(acceptedFiles);
    }
  }, []);


  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: onDropStep1,
    accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] },
    multiple: false
  });

  const step2Dropzone1 = useDropzone({
    onDrop: onDropFile1,
    accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] },
    multiple: false
  });

  const step2Dropzone2 = useDropzone({
    onDrop: onDropFile2,
    accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] },
    multiple: true
  });




  const handleDownload = async () => {
    if (!file) {
      return MySwal.fire({
        icon: 'warning',
        title: 'กรุณาเลือกไฟล์ก่อน',
        toast: true,
        position: 'top-end',
        timer: 3000,
        showConfirmButton: false
      });
    }

    try {
      setLoading(true);

      const formData = new FormData();
      formData.append('file', file); // ส่งไฟล์จาก dropzone

      const res = await axios.post(
        `${process.env.REACT_APP_API_URL}/api/reconcilepayment/payment-process`,
        formData,
        {
          responseType: 'blob',
          headers: { Authorization: `bearer ${token}` }
        }
      );

      const blob = new Blob([res.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'output_named.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();

      MySwal.fire({
        icon: 'success',
        title: 'ดาวน์โหลดไฟล์สำเร็จ',
        toast: true,
        position: 'top-end',
        timer: 2000,
        showConfirmButton: false
      });
    } catch (err) {
      console.error(err);
      MySwal.fire({
        icon: 'error',
        title: 'เกิดข้อผิดพลาดในการดาวน์โหลด',
        toast: true,
        position: 'top-end',
        timer: 3000,
        showConfirmButton: false
      });
    } finally {
      setLoading(false);
    }
  };


  const handleStep2Upload = async () => {
    if (!file1 || file2List.length === 0) {
      return MySwal.fire({
        icon: 'warning',
        title: 'กรุณาเลือกไฟล์ทั้ง 2 ฝั่ง',
        toast: true,
        position: 'top-end',
        timer: 3000,
        showConfirmButton: false
      });
    }

    const formData = new FormData();
    formData.append('output_named', file1);
    file2List.forEach(file => formData.append('invoice', file)); // ใส่หลาย invoice

    setLoading(true);
    try {
      const res = await axios.post('/api/reconcilepayment/payment-match', formData, {
        responseType: 'blob',
        headers: { Authorization: `bearer ${token}` }
      });

      const blob = new Blob([res.data], { type: res.headers['content-type'] });
      const link = document.createElement('a');
      link.href = window.URL.createObjectURL(blob);
      link.download = 'matched_invoice_pv_combined.xlsx';
      link.click();

      MySwal.fire({
        icon: 'success',
        title: 'สำเร็จ!',
        text: 'จับคู่ใบแจ้งหนี้เรียบร้อยแล้ว',
        toast: true,
        position: 'top-end',
        timer: 3000,
        showConfirmButton: false
      });
    } catch (err) {
      console.error(err);
      MySwal.fire({
        icon: 'error',
        title: 'ผิดพลาด',
        text: 'เกิดข้อผิดพลาดในการอัปโหลดไฟล์',
        toast: true,
        position: 'top-end',
        timer: 3000,
        showConfirmButton: false
      });
    }
    setLoading(false);
  };


  return (
    <Card className="shadow rounded-3 border-0">
      <Card.Body>
        <h5 className="mb-4 fw-bold">
          <i className="bi bi-gear-fill me-2 text-primary"></i>
          ขั้นตอนการประมวลผลรายงานจ่ายชำระหนี้ บริษัท ปทุมเฟล็กซ์ แพ็คเกจจิ้ง จำกัด (สำนักงานใหญ่)
        </h5>

        {/* STEP 1 */}
        <Button
          onClick={() => setOpenStep1(!openStep1)}
          aria-controls="step1-collapse"
          aria-expanded={openStep1}
          className="mb-3"
          variant="primary"
        >
          <i className="bi bi-1-circle me-2"></i>
          อัปโหลดไฟล์ & ดาวน์โหลดผลลัพธ์
        </Button>

        <Collapse in={openStep1}>
          <div id="step1-collapse" className="mb-4 border p-3 rounded bg-light">
            <div {...getRootProps({ className: 'dropzone p-5 border border-primary rounded text-center bg-white mb-3' })}>
              <input {...getInputProps()} />
              {isDragActive ? (
                <p>📂 ปล่อยไฟล์ที่นี่...</p>
              ) : (
                <p>📂 ลากไฟล์ รายงานจ่ายชำระหนี้ (.xlsx) มาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์</p>
              )}
              {file && <p className="mt-2 text-success">📄 ไฟล์ที่เลือก: <strong>{file.name}</strong></p>}
            </div>

            <Row className="text-center">
              <Col>
                <Button variant="success" onClick={handleDownload} disabled={loading || !file}>
                  {loading ? <Spinner animation="border" size="sm" /> : '📥 ดาวน์โหลดผลลัพธ์'}
                </Button>
              </Col>
            </Row>
          </div>
        </Collapse>

        {/* STEP 2 */}
        <Button
          onClick={() => setOpenStep2(!openStep2)}
          aria-controls="step2-collapse"
          aria-expanded={openStep2}
          className="mb-3"
          variant="secondary"
        >
          <i className="bi bi-2-circle me-2"></i>
          จับคู่กับใบแจ้งหนี้ (invoice)
        </Button>

        <Collapse in={openStep2}>
          <div id="step2-collapse" className="mb-4 border p-3 rounded bg-light">
            <Row>
              <Col md={6}>
                <h6 className="mb-2 text-primary">📄 Output จาก Step 1</h6>
                <div {...step2Dropzone1.getRootProps({ className: 'dropzone p-4 border border-primary rounded text-center bg-white mb-3' })}>
                  <input {...step2Dropzone1.getInputProps()} />
                  <p>📁 ลากไฟล์ จากขั้นตอนที่1.xlsx หรือคลิกเพื่อเลือก</p>
                </div>
                {file1 && <div className="alert alert-success p-2">✅ <strong>{file1.name}</strong></div>}
              </Col>

              <Col md={6}>
                <h6 className="mb-2 text-success">📄 ใบแจ้งหนี้ (invoice.xlsx)</h6>
                <div {...step2Dropzone2.getRootProps({ className: 'dropzone p-4 border border-success rounded text-center bg-white mb-3' })}>
                  <input {...step2Dropzone2.getInputProps()} />
                  <p>📁 ลากไฟล์ รายงานภาษีซื้อ.xlsx หรือคลิกเพื่อเลือก</p>
                </div>
                {file2List.length > 0 && (
                  <div className="alert alert-success p-2">
                    {file2List.map((f, idx) => (
                      <div key={idx}>✅ <strong>{f.name}</strong></div>
                    ))}
                  </div>
                )}

              </Col>
            </Row>

            <Row className="text-center mt-3">
              <Col>
                <Button
                  variant="success"
                  onClick={handleStep2Upload}
                  disabled={loading || !file1 || file2List.length === 0}
                >
                  {loading ? <Spinner animation="border" size="sm" /> : '🔍 ประมวลผลและดาวน์โหลดผลลัพธ์'}
                </Button>
              </Col>
            </Row>
          </div>
        </Collapse>

        {/* STEP 3 */}
        <Button
          onClick={() => setOpenStep3(!openStep3)}
          aria-controls="step3-collapse"
          aria-expanded={openStep3}
          className="mb-3"
          variant="warning"
        >
          <i className="bi bi-3-circle me-2"></i>
          ตรวจสอบกับธนาคาร (Bank)
        </Button>

        <Collapse in={openStep3}>
          <div id="step3-collapse" className="mb-4 border p-3 rounded bg-light">
            <Row>
              <Col md={6}>
                <h6 className="mb-2 text-primary">📄 ไฟล์จาก Step 2</h6>
                <div {...step3Dropzone1.getRootProps({ className: 'dropzone p-4 border border-primary rounded text-center bg-white mb-3' })}>
                  <input {...step3Dropzone1.getInputProps()} />
                  <p>📁 ลากไฟล์ matched_invoice_pv_combined.xlsx หรือคลิกเพื่อเลือก</p>
                </div>
                {file3 && <div className="alert alert-success p-2">✅ <strong>{file3.name}</strong></div>}
              </Col>

              <Col md={6}>
                <h6 className="mb-2 text-warning">🏦 ไฟล์ธนาคาร Bank</h6>
                <div {...step3Dropzone2.getRootProps({ className: 'dropzone p-4 border border-warning rounded text-center bg-white mb-3' })}>
                  <input {...step3Dropzone2.getInputProps()} />
                  <p>📁 ลากไฟล์ธนาคาร Bank.xlsx หรือคลิกเพื่อเลือก</p>
                </div>
                {file4 && <div className="alert alert-success p-2">✅ <strong>{file4.name}</strong></div>}
              </Col>
            </Row>

            <Row className="text-center mt-3">
              <Col>
                <Button
                  variant="warning"
                  onClick={handleStep3Upload}
                  disabled={loading || !file3 || !file4}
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
