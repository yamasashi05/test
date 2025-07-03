import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import './Dashboard.css';
import CardList from './CardList';
import EditModal from './EditModal';
import StatusChart from './StatusChart';
import MergeModal from './MergeModal';
import Logout from './Logout';
import { io } from 'socket.io-client';
import NotificationToast from './NotificationToast';
import OcrDropzone from './OCRDropzone';
import { useNavigate, useParams } from 'react-router-dom';
import LineChat from './LineChat';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';

const MySwal = withReactContent(Swal);


export default function Dashboard() {
    const progressFields = [
        'accountant', 'reviewer', 'drafter',
        'dbd_borjor5', 'dbd_submission', 'rd_pnd50', 'aorn_submission'
    ];
    const username = localStorage.getItem('username');
    const navigate = useNavigate();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const sidebarRef = useRef();
    const [notifications, setNotifications] = useState([]); // สำหรับแสดง popup
    const [notificationLog, setNotificationLog] = useState(() => {
        const saved = localStorage.getItem('notificationLog');
        return saved ? JSON.parse(saved) : [];
    });
    const searchInputRef = useRef(null);
    const [openChatCompanyId, setOpenChatCompanyId] = useState(null);

    const [showAllNotifications, setShowAllNotifications] = useState(false);
    const [showExportModal, setShowExportModal] = useState(false);
    const defaultExportKeys = [
        'accounting_period', 'customer_code', 'company_name', 'tax_id',
        'AuditInvoice', 'AuditReceipt', 'AccountingInvoice', 'AccountingReceipt', 'lead_name',
        'accountant', 'accountant_status', 'accountant_date',
        'reviewer', 'reviewer_status', 'reviewer_date',
        'drafter', 'drafter_status', 'drafter_date',
        'dbd_borjor5', 'dbd_borjor5_status', 'dbd_borjor5_date',
        'dbd_submission', 'dbd_submission_status', 'dbd_submission_date',
        'rd_pnd50', 'rd_pnd50_status', 'rd_pnd50_date', 'rd_pnd50_reference_no',
        'aorn_submission', 'aorn_submission_status', 'aorn_submission_date',
        'status'
    ];
    const { year } = useParams();
    const selectedYear = year || '2024';
    const isActive = (targetYear) => selectedYear === targetYear;

    const navigateWithSwal = async (year) => {
        await MySwal.fire({
            title: `กำลังโหลดข้อมูลปี ${year}`,
            text: 'โปรดรอสักครู่...',
            timer: 1000,
            showConfirmButton: false,
            allowOutsideClick: false,
            willOpen: () => {
                MySwal.showLoading();
            }
        });

        // ไปหน้าใหม่และโหลดข้อมูล
        window.location.href = `/dashboard/${year}`;
    };
    const allExportFields = [
        { key: 'accounting_period', label: 'รอบบัญชี' },
        { key: 'customer_code', label: 'รหัสลูกค้า' },
        { key: 'company_name', label: 'รายชื่อบริษัท/ห้างฯ' },
        { key: 'tax_id', label: 'เลขผู้เสียภาษีอากร' },
        { key: 'AuditInvoice', label: 'AuditInvoice' },
        { key: 'AuditReceipt', label: 'AuditReceipt' },
        { key: 'AccountingInvoice', label: 'AccountingInvoice' },
        { key: 'AccountingReceipt', label: 'AccountingReceipt' },
        { key: 'lead_name', label: 'Lead' },

        { key: 'accountant', label: 'บันทึกบัญชี' },
        { key: 'accountant_status', label: 'สถานะบันทึกบัญชี' },
        { key: 'accountant_date', label: 'เวลาบันทึกบัญชี' },

        { key: 'reviewer', label: 'ผู้สอบทาน' },
        { key: 'reviewer_status', label: 'สถานะผู้สอบทาน' },
        { key: 'reviewer_date', label: 'เวลาผู้สอบทาน' },

        { key: 'drafter', label: 'ผู้ Draff' },
        { key: 'drafter_status', label: 'สถานะผู้ Draff' },
        { key: 'drafter_date', label: 'เวลาผู้ Draff' },

        { key: 'dbd_borjor5', label: 'นำส่งบอจ.5(DBD)' },
        { key: 'dbd_borjor5_status', label: 'สถานะนำส่งบอจ.5(DBD)' },
        { key: 'dbd_borjor5_date', label: 'เวลาบอจ.5(DBD)' },

        { key: 'dbd_submission', label: 'นำส่งงบการเงิน(DBD)' },
        { key: 'dbd_submission_status', label: 'สถานะนำส่งงบการเงิน(DBD)' },
        { key: 'dbd_submission_date', label: 'เวลานำส่งงบการเงิน(DBD)' },

        { key: 'rd_pnd50', label: 'ภ.ง.ด.50 (RD)' },
        { key: 'rd_pnd50_status', label: 'สถานะภ.ง.ด.50 (RD)' },
        { key: 'rd_pnd50_date', label: 'วันที่ภ.ง.ด.50 (RD)' },
        { key: 'rd_pnd50_reference_no', label: 'เลขที่อ้างอิง' },

        { key: 'aorn_submission', label: 'ส่งงบพี่อ้อน' },
        { key: 'aorn_submission_status', label: 'สถานะส่งงบพี่อ้อน' },
        { key: 'aorn_submission_date', label: 'วันที่ส่งงบพี่อ้อน' },

        { key: 'status', label: 'Status' },
        { key: 'note', label: 'หมายเหตุ' },
        { key: 'due_date', label: 'ครบกำหนด' },
        { key: 'updated_at', label: 'อัปเดตล่าสุด' },
        { key: 'invoice_file', label: 'ไฟล์ใบแจ้งหนี้' },
        { key: 'supporting_file', label: 'เอกสารแนบ' },
        { key: 'payment_status', label: 'ค่าชำระ' }
    ];
    const [paymentSummary, setPaymentSummary] = useState({});
    const handleRawExport = (financials, selectedYear) => {
        const worksheet = XLSX.utils.json_to_sheet(financials); // 🟢 ไม่มีแปลงชื่อ field
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'RawExport');
        const buffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
        const blob = new Blob([buffer], { type: 'application/octet-stream' });
        saveAs(blob, `raw_export_financials_${selectedYear}.xlsx`);
    };

    useEffect(() => {
        const handleOpenChat = (e) => {
            setOpenChatCompanyId(e.detail.companyId);
        };
        window.addEventListener('open-line-chat', handleOpenChat);
        return () => window.removeEventListener('open-line-chat', handleOpenChat);
    }, []);


    const [exportFields, setExportFields] = useState(() => {
        const obj = {};
        allExportFields.forEach(f => {
            obj[f.key] = defaultExportKeys.includes(f.key); // ✅ true เฉพาะฟิลด์ default
        });
        return obj;
    });
    const togglePaymentStatus = (id, currentStatus) => {
        const nextStatus = currentStatus === 'ชำระแล้ว' ? 'ยังไม่ชำระ' : 'ชำระแล้ว';
        const token = localStorage.getItem('token');

        MySwal.fire({
            title: `เปลี่ยนสถานะเป็น "${nextStatus}"?`,
            text: `คุณต้องการเปลี่ยนสถานะการชำระเงินของบริษัทนี้ใช่หรือไม่`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'ใช่, เปลี่ยนเลย',
            cancelButtonText: 'ยกเลิก',
            confirmButtonColor: '#198754', // เขียว
            cancelButtonColor: '#6c757d'
        }).then((result) => {
            if (result.isConfirmed) {
                axios.put(`${process.env.REACT_APP_API_URL}/api/financials/${id}/payment-status?year=${selectedYear}`, {
                    payment_status: nextStatus
                }, {
                    headers: { Authorization: `Bearer ${token}` }
                })
                    .then(() => {
                        fetchData();
                        MySwal.fire({
                            icon: 'success',
                            title: 'อัปเดตสำเร็จ',
                            text: `สถานะถูกเปลี่ยนเป็น "${nextStatus}" แล้ว`,
                            timer: 1500,
                            showConfirmButton: false
                        });
                    })
                    .catch(err => {
                        console.error(err);
                        MySwal.fire({
                            icon: 'error',
                            title: 'เกิดข้อผิดพลาด',
                            text: 'ไม่สามารถเปลี่ยนสถานะได้'
                        });
                    });
            }
        });
    };




    const addNotification = (message, type = 'info') => {
        const id = Date.now();
        const newNotification = { id, message, type };

        // ⏱ เพิ่มใน popup ชั่วคราว
        setNotifications(prev => [...prev, newNotification]);

        // 💾 เพิ่มใน log ถาวร
        const updatedLog = [...notificationLog, newNotification];
        setNotificationLog(updatedLog);
        localStorage.setItem('notificationLog', JSON.stringify(updatedLog));

        // 🕒 ลบจาก popup ผ่าน timeout
        setTimeout(() => {
            setNotifications(prev => prev.filter(n => n.id !== id));
        }, 5000);
    };
    useEffect(() => {
        const fetchData = async () => {
            try {
                const res = await axios.get(`/api/financials?year=${selectedYear}`, {
                    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
                });
                setData(res.data); // หรือ setFinancials(...);
            } catch (err) {
                console.error('โหลดข้อมูลล้มเหลว:', err);
            }
        };

        fetchData();
    }, [selectedYear]);

    useEffect(() => {
        const socket = io(`${process.env.REACT_APP_API_URL}`);

        socket.on('dashboard:update', (data = {}) => {
            fetchData(); // อัปเดต UI

            // ตรวจว่ามีค่าอย่างน้อย 1 รายการที่ใช้ได้ก่อนดำเนินการ
            const {
                username,
                company,
                section,
                statusBefore,
                statusAfter,
                operatorBefore,
                operatorAfter,
                dateBefore,
                dateAfter
            } = data;

            // ถ้าไม่มี field ที่สำคัญเลย ก็ไม่แสดงแจ้งเตือน
            if (!username && !company && !section) return;

            const time = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });

            const changes = [];

            if (statusBefore !== statusAfter) {
                changes.push(`สถานะ: (${statusBefore || 'ไม่ระบุ'}) → ${statusAfter || 'ไม่ระบุ'}`);
            }

            if (operatorBefore !== operatorAfter) {
                changes.push(`ผู้ดำเนินงาน: (${operatorBefore || 'ไม่ระบุ'}) → ${operatorAfter || 'ไม่ระบุ'}`);
            }

            if (dateBefore !== dateAfter) {
                changes.push(`วันที่: (${dateBefore || '-'}) → ${dateAfter || '-'}`);
            }

            if (changes.length === 0) return; // ❌ ไม่มีอะไรเปลี่ยน → ไม่แจ้ง

            const message = `👤 ผู้ใช้งาน ${username || 'ไม่ทราบชื่อ'} ได้อัปเดตข้อมูลของบริษัท ${company || '-'}
หัวข้อ: ${section || '-'}
${changes.join('\n')}
เวลา: ${time}`;

            addNotification(message, 'success');
        });

        return () => socket.disconnect();
    }, []);



    useEffect(() => {
        const handleClickOutside = (e) => {
            if (sidebarRef.current && !sidebarRef.current.contains(e.target)) {
                setSidebarOpen(false);
            }
        };
        if (sidebarOpen) document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [sidebarOpen]);

    const progressLabels = {
        accountant: 'บันทึกบัญชี', reviewer: 'ผู้สอบทาน', drafter: 'ผู้ Draft',
        dbd_borjor5: 'นำส่งบอจ.5 (DBD)', dbd_submission: 'นำส่งงบการเงิน (D&B)',
        rd_pnd50: 'ภ.ง.ด.50 (RD)', aorn_submission: 'ส่งงบพี่อ้อน'
    };
    const getStatusColor = (status) => {
        switch (status) {
            case 'เสร็จสิ้นแล้ว': return '#c8e6c9'; // เขียวอ่อน
            case 'กำลังดำเนินการ': return '#fff9c4'; // เหลืองอ่อน
            default: return '#f0f0f0'; // เทาอ่อน
        }
    };

    const statusOptions = ['ยังไม่มีการดำเนินงาน', 'กำลังดำเนินการ', 'เสร็จสิ้นแล้ว'];

    function initialForm() {
        const base = {
            customer_code: '',
            company_name: '',
            tax_id: '',
            lead_name: '',
            AuditInvoice: '',
            AuditReceipt: '',
            AccountingInvoice: '',
            AccountingReceipt: '',
            invoice_file: '',
            supporting_file: ''
        };

        progressFields.forEach(field => {
            base[field] = '';
            base[field + '_status'] = 'ยังไม่มีการดำเนินงาน';
            base[field + '_date'] = ''; // ✅ เพิ่มฟิลด์วันที่

        });

        // ✅ ฟิลด์อื่นที่ไม่เกี่ยวกับ progressFields
        base['rd_pnd50_reference_no'] = '';
        base['note'] = '';
        base['payment_status'] = '';
        base['status'] = '';

        return base;
    }


    const [data, setData] = useState([]);
    const [filteredData, setFilteredData] = useState([]);
    const [form, setForm] = useState(initialForm());
    const [editId, setEditId] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);

    useEffect(() => { fetchData(); }, []);
    useEffect(() => {
        const socket = io(`${process.env.REACT_APP_API_URL}`); // ✅ ใช้ IP/Port จริงของ backend
        socket.on('dashboard:update', () => {
            console.log('📡 Real-time update received from server');
            fetchData(); // อัปเดตข้อมูลใหม่
        });
        const normalize = (str) =>
            (str || '')
                .toLowerCase()
                .replace(/\s+/g, '')
                .replace(/[^\wก-๙]/gi, '');

        const term = searchTerm.toLowerCase().trim();
        const normalizedTerm = normalize(term);
        const isExactStepStatus = term.includes('::');

        const filtered = data.filter(row => {
            const latest = getLatestProgress(row);

            // ✅ ถ้าค้นด้วยคำว่า "เสร็จสิ้นทั้งหมด"
            if (term === 'success') {
                return latest.status === 'เสร็จสิ้นแล้ว';
            }

            if (isExactStepStatus) {
                const [stepKey, status] = term.split('::');
                const step = stepKey.trim();
                const expectedStatus = status.trim().toLowerCase();

                if (step === 'payment_status') {
                    const actual = (row.payment_status || '').toLowerCase();
                    return actual === expectedStatus;
                }

                const actualStatus = (row[`${step}_status`] || '').toLowerCase();
                if (expectedStatus === 'ยังไม่มีการดำเนินงาน') {
                    return actualStatus === '' || actualStatus === 'ยังไม่มีการดำเนินงาน';
                }
                return actualStatus === expectedStatus;
            }


            // 🔍 ค้นหาแบบไม่เป๊ะ
            const matchCompany = normalize(row.company_name).includes(normalizedTerm);
            const matchLead = normalize(row.lead_name).includes(normalizedTerm);
            const matchNote = normalize(row.note).includes(normalizedTerm);
            const matchCustomerCode = normalize(row.customer_code).includes(normalizedTerm);
            const matchPaymentStatus = normalize(row.payment_status).includes(normalizedTerm);

            const matchStatus = progressFields.some(field =>
                normalize(row[`${field}_status`]).includes(normalizedTerm)
            );

            const labelMatch = progressFields.some(field =>
                (progressLabels[field]?.toLowerCase() || '').includes(term)
            );

            const latestMatch = latest.step?.toLowerCase().includes(term);

            return matchCompany || matchLead || matchStatus || labelMatch || latestMatch || matchNote || matchCustomerCode || matchPaymentStatus;
        });

        setFilteredData(filtered);
        return () => {
            socket.disconnect(); // cleanup เมื่อ component ถูก unmount
        };
    }, [searchTerm, data]);





    // ... [rest of code remains unchanged]


    // const fetchData = () => {
    //     const token = localStorage.getItem('token');
    //     axios.get('${process.env.REACT_APP_API_URL}/api/financials?year=${selectedYear}', {
    //         headers: { Authorization: `Bearer ${token}` }
    //     }).then(res => {
    //         setData(res.data);
    //         setFilteredData(res.data);
    //     }).catch(err => console.error(err));
    // };


    const fetchData = () => {
        const token = localStorage.getItem('token');
        axios.get(`${process.env.REACT_APP_API_URL}/api/financials?year=${selectedYear}`, {
            headers: { Authorization: `Bearer ${token}` }
        })
            .then(res => {
                const newData = res.data;
                setData(newData);
                setFilteredData(newData);

                // ✅ คำนวณ paymentSummary
                const payment = {
                    'ชำระแล้ว': newData.filter(row => row.payment_status === 'ชำระแล้ว').length,
                    'ยังไม่ชำระ': newData.filter(row => row.payment_status !== 'ชำระแล้ว').length
                };
                setPaymentSummary(payment);
            })
            .catch(err => {
                if (err.response?.status === 403) {
                    MySwal.fire({
                        icon: 'error',
                        title: '403 - ไม่มีสิทธิ์เข้าถึง',
                        text: 'คุณไม่ได้ล็อกอินอยู่ กรุณาล็อกอินเพื่อเข้าสู้ระบบ',
                        confirmButtonText: 'กลับสู่หน้าเข้าสู่ระบบ',
                        confirmButtonColor: '#dc3545'
                    }).then(() => {
                        localStorage.clear();
                        window.location.href = '/login';
                    });
                } else {
                    console.error('❌ Error loading data:', err);
                }
            });
    };


    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value, updated_at: new Date().toISOString() });
    };

    const handleDelete = (id) => {
        const token = localStorage.getItem('token');

        MySwal.fire({
            title: 'ยืนยันการลบ?',
            text: 'คุณต้องการลบข้อมูลนี้ใช่หรือไม่',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'ใช่, ลบเลย',
            cancelButtonText: 'ยกเลิก',
            confirmButtonColor: '#d33',
            cancelButtonColor: '#6c757d'
        }).then((result) => {
            if (result.isConfirmed) {
                axios.delete(`${process.env.REACT_APP_API_URL}/api/financials/${id}?year=${selectedYear}`, {
                    headers: { Authorization: `Bearer ${token}` }
                })
                    .then(() => {
                        fetchData();
                        MySwal.fire({
                            title: 'ลบสำเร็จ',
                            text: 'ข้อมูลถูกลบออกเรียบร้อยแล้ว',
                            icon: 'success',
                            timer: 1500,
                            showConfirmButton: false
                        });
                    })
                    .catch((err) => {
                        console.error(err);
                        MySwal.fire({
                            title: 'เกิดข้อผิดพลาด',
                            text: 'ไม่สามารถลบข้อมูลได้',
                            icon: 'error'
                        });
                    });
            }
        });
    };


    const handleEdit = (record) => {
        const updatedForm = initialForm();

        Object.keys(updatedForm).forEach(key => {
            let value = record[key] || '';

            // ✅ ถ้าเป็นฟิลด์ที่ลงท้ายด้วย _date → แปลงให้เป็น YYYY-MM-DD
            if (key.endsWith('_date') && value) {
                value = new Date(value).toISOString().slice(0, 10);
            }

            updatedForm[key] = value;
        });
        updatedForm.note = record.note || '';

        setForm(updatedForm);
        setEditId(record.id);
        setIsModalOpen(true);
    };

    const handleSubmit = () => {
        const token = localStorage.getItem('token');
        const isAllDone = progressFields.every(field => form[field + '_status'] === 'เสร็จสิ้นแล้ว');
        const submitData = {
            ...form, status: isAllDone ? 'เสร็จสิ้นแล้ว' : 'ยังไม่เสร็จ', updated_at: new Date().toISOString()
        };
        const request = editId
            ? axios.put(`${process.env.REACT_APP_API_URL}/api/financials/${editId}?year=${selectedYear}`, submitData, {
                headers: { Authorization: `Bearer ${token}` }
            })
            : axios.post(`${process.env.REACT_APP_API_URL}/api/financials?year=${selectedYear}`, submitData, {
                headers: { Authorization: `Bearer ${token}` }
            });
        request.then(() => {
            setForm(initialForm());
            setEditId(null);
            setIsModalOpen(false);
            fetchData();
        }).catch(err => console.error(err));
    };

    const getLatestProgress = (row) => {
        for (let field of progressFields) {
            const status = row[field + '_status'] || 'ยังไม่มีการดำเนินงาน';
            if (status !== 'เสร็จสิ้นแล้ว') {
                return { step: progressLabels[field] || field, name: row[field], status };
            }
        }
        return { step: 'ทั้งหมด', name: '', status: 'เสร็จสิ้นแล้ว' };
    };

    const generateStatusSummary = () => {
        const summary = {};
        data.forEach(row => {
            Object.keys(progressLabels).forEach(key => {
                const status = row[`${key}_status`] || 'ยังไม่มีการดำเนินงาน';
                if (!summary[key]) summary[key] = {};
                summary[key][status] = (summary[key][status] || 0) + 1;
            });
        });
        return summary;
    };

    const formatThaiDate = (dateString) => {
        if (!dateString) return '';
        const date = new Date(dateString);
        return date.toLocaleString('th-TH', {
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit',
            timeZone: 'Asia/Bangkok'
        });
    };

    const handleExport = () => {
        const exportData = data.map(row => {
            const record = {};
            allExportFields.forEach(({ key, label }) => {
                if (exportFields[key]) {
                    record[label] = key.endsWith('_date')
                        ? formatThaiDate(row[key])
                        : row[key] || '';
                }
            });
            return record;
        });

        const worksheet = XLSX.utils.json_to_sheet(exportData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'ExportedData');
        const buffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
        saveAs(new Blob([buffer], { type: 'application/octet-stream' }), 'custom_export.xlsx');
    };




    const handleImport = (e) => {
        const file = e.target.files[0];
        const reader = new FileReader();

        reader.onload = (event) => {
            const workbook = XLSX.read(event.target.result, { type: 'binary' });
            const sheet = workbook.Sheets[workbook.SheetNames[0]];
            const json = XLSX.utils.sheet_to_json(sheet);

            const mapped = json.filter(row => row.company_name); // ✅ import เฉพาะที่มีชื่อบริษัท

            const token = localStorage.getItem('token');
            let successCount = 0;
            let failCount = 0;

            const promises = mapped.map(item => {
                // console.log('📤 POST ไปยัง:', `/api/financials?year=${selectedYear}`);
                // console.log('📦 ข้อมูลที่จะส่ง:', item);
                return axios.post(`${process.env.REACT_APP_API_URL}/api/financials?year=${selectedYear}`, item, {
                    headers: { Authorization: `Bearer ${token}` }
                })
                    .then(() => { successCount++; })
                    .catch(() => { failCount++; });
            });

            Promise.all(promises).then(() => {
                MySwal.fire({
                    icon: 'info',
                    title: 'การนำเข้าข้อมูลเสร็จสิ้น',
                    html: `นำเข้าสำเร็จ: <b>${successCount}</b> รายการ<br>ล้มเหลว: <b>${failCount}</b> รายการ`,
                    confirmButtonText: 'ตกลง'
                });
            });
        };

        reader.readAsBinaryString(file);
    };

    // ✅ ฟังก์ชันแปลงวันที่แบบ Excel
    const convertExcelDate = (value) => {
        if (typeof value === 'number') {
            const date = new Date((value - 25569) * 86400 * 1000);
            return date.toISOString().split('T')[0];
        }
        return value;
    };


    return (


        <div className="dashboard-container">

            <div className="custom-toast-container position-fixed bottom-0 end-0 p-3" style={{ zIndex: 9999 }}>
                {notifications.map(n => (
                    <NotificationToast
                        key={n.id}
                        id={n.id}
                        message={n.message}
                        type={n.type}
                        onRemove={(id) => setNotifications(prev => prev.filter(i => i.id !== id))}
                    />
                ))}
            </div>



            {/* แจ้งเตือนย้อนหลัง */}
            {showAllNotifications && (
                <div
                    className="position-fixed top-0 end-0 mt-5 me-3"
                    style={{ width: '320px', zIndex: 9999 }}
                >
                    <div className="card shadow">
                        <div className="card-header d-flex justify-content-between align-items-center">
                            <h6 className="mb-0">📋 แจ้งเตือนย้อนหลัง</h6>
                            <button
                                type="button"
                                className="btn-close"
                                aria-label="Close"
                                onClick={() => setShowAllNotifications(false)}
                            />
                        </div>
                        <ul className="list-group list-group-flush" style={{ maxHeight: '400px', overflowY: 'auto' }}>
                            {notificationLog.length === 0 ? (
                                <li className="list-group-item text-muted">ไม่มีแจ้งเตือน</li>
                            ) : (
                                notificationLog.map(n => (
                                    <li className="list-group-item" key={n.id}>
                                        {n.message}
                                    </li>
                                ))
                            )}
                        </ul>
                    </div>
                </div>
            )}

            {!sidebarOpen && (
                <button className="sidebar-toggle" onClick={() => setSidebarOpen(true)}>☰</button>
            )}

            <div className={`sidebar ${sidebarOpen ? 'open' : 'collapsed'}`} ref={sidebarRef}>
                <button className="sidebar-close" onClick={() => setSidebarOpen(false)}>×</button>
                <div className="user-info">
                    👤 {username}
                </div>
                <button className="menu-button" onClick={() => { setForm(initialForm()); setEditId(null); setIsModalOpen(true); }}>
                    <i className="fas fa-plus"></i><span> ➕ เพิ่มข้อมูล</span>
                </button>
                <button className="menu-button" onClick={() => navigateWithSwal('2023')}>
                    📘 ปี 2023
                </button>
                <button className="menu-button" onClick={() => navigateWithSwal('2024')}>
                    📗 ปี 2024
                </button>
                <button className="menu-button" onClick={() => navigate('/dashboardformonth')}>
                    📅 รายเดือน
                </button>
                <button className="menu-button" onClick={() => setShowExportModal(true)}>
                    <i className="fas fa-file-export"></i><span>📤 Export</span>
                </button>

                <label className="upload-label">
                    <i className="fas fa-file-upload"></i><span>📥 Import</span>
                    <input type="file" accept=".xlsx,.xls" onChange={handleImport} hidden />
                </label>

                <button className="menu-button" onClick={() => navigate('/ocr')}>
                    <i className="fas fa-search"></i><span>📄 OCR </span>
                </button>
                <button className="menu-button" onClick={() => navigate('/comparepage')}>
                    <i className="fas fa-table"></i><span> 𝄜 เปรียบเทียบ Excel</span>
                </button>
                <button className="menu-button position-relative" onClick={() => setShowAllNotifications(!showAllNotifications)}>
                    🔔 <span style={{ marginLeft: '8px' }}>แจ้งเตือน</span>
                    {notifications.length > 0 && (
                        <span className="badge bg-danger position-absolute top-0 start-100 translate-middle">
                            {notifications.length}
                        </span>
                    )}
                </button>
                <Logout />
            </div>


            <div className="main-content">
                <div className="welcome-box">
                    👋 ยินดีต้อนรับคุณ <span className="username">{username}</span>
                </div>
                <StatusChart
                    summary={generateStatusSummary()}
                    paymentSummary={paymentSummary}
                    onChartClick={({ stepKey, status }) => {
                        setSearchTerm(`${stepKey}::${status}`);
                        // 🔽 สไลด์ไปที่ input ค้นหา
                        setTimeout(() => {
                            searchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }, 100); // รอให้ UI อัปเดตก่อน scroll
                    }}
                    onPaymentClick={(label) => {
                        setSearchTerm(`payment_status::${label}`);
                        setTimeout(() => {
                            searchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }, 100);
                    }}
                />




                <h2>📋 Financial Submission Dashboard</h2>

                <input
                    ref={searchInputRef}
                    type="text"
                    placeholder="🔍 ค้นหา..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="search-input"
                />

                <p style={{ marginTop: '8px', fontWeight: 'bold' }}>
                    🔍 พบทั้งหมด {filteredData.length} รายการ
                </p>

                <MergeModal />
                <p></p>
                <CardList
                    onTogglePayment={togglePaymentStatus} // ✅ ส่งฟังก์ชันมา
                    data={filteredData}
                    getStatusColor={getStatusColor}
                    getLatestProgress={getLatestProgress}
                    handleEdit={handleEdit}
                    progressFields={progressFields}
                    progressLabels={progressLabels}
                />

                <EditModal
                    isOpen={isModalOpen}
                    form={form}
                    editId={editId}
                    onClose={() => setIsModalOpen(false)}
                    onChange={handleChange}
                    onSubmit={handleSubmit}
                    progressFields={progressFields}
                    progressLabels={progressLabels}
                    statusOptions={statusOptions}
                    onDelete={handleDelete}
                />
                <div className={`modal fade ${showExportModal ? 'show d-block' : ''}`} tabIndex="-1" role="dialog">
                    <div className="modal-dialog modal-dialog-scrollable modal-lg" role="document">
                        <div className="modal-content">
                            <div className="modal-header">
                                <h5 className="modal-title">📝 เลือกคอลัมน์ที่ต้องการ Export</h5>
                                <button type="button" className="btn-close" onClick={() => setShowExportModal(false)}></button>
                            </div>
                            <div className="modal-body">
                                <div className="row">
                                    {allExportFields.map(({ key, label }) => (
                                        <div className="col-md-6 mb-2" key={key}>
                                            <div className="form-check">
                                                <input
                                                    className="form-check-input"
                                                    type="checkbox"
                                                    id={`checkbox-${key}`}
                                                    checked={exportFields[key]}
                                                    onChange={() =>
                                                        setExportFields(prev => ({ ...prev, [key]: !prev[key] }))
                                                    }
                                                />
                                                <label className="form-check-label" htmlFor={`checkbox-${key}`}>
                                                    {label}
                                                </label>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div className="modal-footer">
                                <button
                                    className="btn btn-outline-primary me-2"
                                    onClick={() =>
                                        setExportFields(Object.fromEntries(allExportFields.map(({ key }) => [key, true])))
                                    }
                                >
                                    ✔️ เลือกทั้งหมด
                                </button>
                                <button
                                    className="btn btn-outline-danger me-auto"
                                    onClick={() =>
                                        setExportFields(Object.fromEntries(allExportFields.map(({ key }) => [key, false])))
                                    }
                                >
                                    🧹 เคลียร์ทั้งหมด
                                </button>
                                <button className="btn btn-secondary" onClick={() => setShowExportModal(false)}>❌ ยกเลิก</button>
                                <button className="btn btn-primary" onClick={() => {
                                    handleExport();
                                    setShowExportModal(false);
                                }}>📤 Export</button>
                                <button onClick={() => handleRawExport(data, selectedYear)}>
                                    📥 Export (RAW ไม่แปลง)
                                </button>

                            </div>
                        </div>
                    </div>
                </div>

            </div>
            <LineChat openCompanyId={openChatCompanyId} />
        </div>
    );
}
