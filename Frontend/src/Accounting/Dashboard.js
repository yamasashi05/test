import React, { useEffect, useState, useRef, useMemo } from 'react';
import axios from 'axios';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import './Dashboard.css';
import CardList from '../Components/CardList';
import EditModal from '../Components/EditModal';
import StatusChart from '../Components/StatusChart';
import MergeModal from '../Components/MergeModal';
import { io } from 'socket.io-client';
import NotificationToast from '../Components/NotificationToast';
import OcrDropzone from '../OCR/OCRDropzone';
import { useNavigate, useParams } from 'react-router-dom';
import LineChat from '../Line/LineChat';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';

const MySwal = withReactContent(Swal);


export default function Dashboard() {
    // Language support synced with Sidebar language button
    const [language, setLanguage] = useState(() => localStorage.getItem('language') || 'th');
    useEffect(() => {
        const onLangEvt = (e) => setLanguage(e?.detail || localStorage.getItem('language') || 'th');
        const onStorage = (e) => { if (e.key === 'language') setLanguage(e.newValue || 'th'); };
        window.addEventListener('language-changed', onLangEvt);
        window.addEventListener('storage', onStorage);
        return () => {
            window.removeEventListener('language-changed', onLangEvt);
            window.removeEventListener('storage', onStorage);
        };
    }, []);

    const STR = useMemo(() => ({
        en: {
            loadingYear: (y) => `Loading data for year ${y}`,
            pleaseWait: 'Please wait...',
            notificationsHistory: 'Notifications History',
            noNotifications: 'No notifications',
            welcome: 'Welcome',
            yearWord: 'Year',
            pageTitle: 'Financial Submission Dashboard',
            searchPlaceholder: 'Search...',
            foundCount: (n) => `Found ${n} items`,
            addData: 'Add Data',
            import: 'Import',
            export: 'Export',
            compareExcel: 'Compare Excel',
            exportModalTitle: 'Select columns to export',
            selectAll: 'Select All',
            clearAll: 'Clear All',
            cancel: 'Cancel',
            exportRaw: 'Export (RAW, unformatted)',
            paymentChangeTitle: (next) => `Change status to "${next}"?`,
            paymentChangeText: 'Do you want to change the payment status for this company?',
            yesChange: 'Yes, change',
            updatedTitle: 'Updated',
            updatedText: (next) => `Status changed to "${next}"`,
            errorTitle: 'Error',
            errorChange: 'Unable to change status',
        },
        th: {
            loadingYear: (y) => `กำลังโหลดข้อมูลปี ${y}`,
            pleaseWait: 'โปรดรอสักครู่...',
            notificationsHistory: 'แจ้งเตือนย้อนหลัง',
            noNotifications: 'ไม่มีแจ้งเตือน',
            welcome: 'ยินดีต้อนรับคุณ',
            yearWord: 'ปี',
            pageTitle: 'Financial Submission Dashboard',
            searchPlaceholder: 'ค้นหา...',
            foundCount: (n) => `พบทั้งหมด ${n} รายการ`,
            addData: 'เพิ่มข้อมูล',
            import: 'Import',
            export: 'Export',
            compareExcel: 'เปรียบเทียบ Excel',
            exportModalTitle: 'เลือกคอลัมน์ที่ต้องการ Export',
            selectAll: 'เลือกทั้งหมด',
            clearAll: 'เคลียร์ทั้งหมด',
            cancel: 'ยกเลิก',
            exportRaw: 'Export (RAW ไม่แปลง)',
            paymentChangeTitle: (next) => `เปลี่ยนสถานะเป็น "${next}"?`,
            paymentChangeText: 'คุณต้องการเปลี่ยนสถานะการชำระเงินของบริษัทนี้ใช่หรือไม่',
            yesChange: 'ใช่, เปลี่ยนเลย',
            updatedTitle: 'อัปเดตสำเร็จ',
            updatedText: (next) => `สถานะถูกเปลี่ยนเป็น "${next}" แล้ว`,
            errorTitle: 'เกิดข้อผิดพลาด',
            errorChange: 'ไม่สามารถเปลี่ยนสถานะได้',
        }
    }), []);
    const L = STR[language] || STR.th;
    const progressFields = [
        'accountant', 'reviewer', 'drafter',
        'dbd_borjor5', 'dbd_submission', 'rd_pnd50', 'aorn_submission'
    ];
    const username = localStorage.getItem('username');
    const navigate = useNavigate();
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
            title: L.loadingYear(year),
            text: L.pleaseWait,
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
    const exportFieldKeys = [
        'accounting_period','customer_code','company_name','tax_id',
        'AuditInvoice','AuditReceipt','AccountingInvoice','AccountingReceipt','lead_name',
        'accountant','accountant_status','accountant_date',
        'reviewer','reviewer_status','reviewer_date',
        'drafter','drafter_status','drafter_date',
        'dbd_borjor5','dbd_borjor5_status','dbd_borjor5_date',
        'dbd_submission','dbd_submission_status','dbd_submission_date',
        'rd_pnd50','rd_pnd50_status','rd_pnd50_date','rd_pnd50_reference_no',
        'aorn_submission','aorn_submission_status','aorn_submission_date',
        'status','note','due_date','updated_at','invoice_file','supporting_file','payment_status'
    ];
    const FIELD_LABELS = useMemo(() => ({
        th: {
            accounting_period: 'รอบบัญชี',
            customer_code: 'รหัสลูกค้า',
            company_name: 'รายชื่อบริษัท/ห้างฯ',
            tax_id: 'เลขผู้เสียภาษีอากร',
            AuditInvoice: 'AuditInvoice',
            AuditReceipt: 'AuditReceipt',
            AccountingInvoice: 'AccountingInvoice',
            AccountingReceipt: 'AccountingReceipt',
            lead_name: 'Lead',
            accountant: 'บันทึกบัญชี',
            accountant_status: 'สถานะบันทึกบัญชี',
            accountant_date: 'เวลาบันทึกบัญชี',
            reviewer: 'ผู้สอบทาน',
            reviewer_status: 'สถานะผู้สอบทาน',
            reviewer_date: 'เวลาผู้สอบทาน',
            drafter: 'ผู้ Draff',
            drafter_status: 'สถานะผู้ Draff',
            drafter_date: 'เวลาผู้ Draff',
            dbd_borjor5: 'นำส่งบอจ.5(DBD)',
            dbd_borjor5_status: 'สถานะนำส่งบอจ.5(DBD)',
            dbd_borjor5_date: 'เวลาบอจ.5(DBD)',
            dbd_submission: 'นำส่งงบการเงิน(DBD)',
            dbd_submission_status: 'สถานะนำส่งงบการเงิน(DBD)',
            dbd_submission_date: 'เวลานำส่งงบการเงิน(DBD)',
            rd_pnd50: 'ภ.ง.ด.50 (RD)',
            rd_pnd50_status: 'สถานะภ.ง.ด.50 (RD)',
            rd_pnd50_date: 'วันที่ภ.ง.ด.50 (RD)',
            rd_pnd50_reference_no: 'เลขที่อ้างอิง',
            aorn_submission: 'ส่งงบพี่อ้อน',
            aorn_submission_status: 'สถานะส่งงบพี่อ้อน',
            aorn_submission_date: 'วันที่ส่งงบพี่อ้อน',
            status: 'Status',
            note: 'หมายเหตุ',
            due_date: 'ครบกำหนด',
            updated_at: 'อัปเดตล่าสุด',
            invoice_file: 'ไฟล์ใบแจ้งหนี้',
            supporting_file: 'เอกสารแนบ',
            payment_status: 'ค่าชำระ',
        },
        en: {
            accounting_period: 'Accounting Period',
            customer_code: 'Customer Code',
            company_name: 'Company Name',
            tax_id: 'Tax ID',
            AuditInvoice: 'AuditInvoice',
            AuditReceipt: 'AuditReceipt',
            AccountingInvoice: 'AccountingInvoice',
            AccountingReceipt: 'AccountingReceipt',
            lead_name: 'Lead',
            accountant: 'Accountant',
            accountant_status: 'Accountant Status',
            accountant_date: 'Accountant Date/Time',
            reviewer: 'Reviewer',
            reviewer_status: 'Reviewer Status',
            reviewer_date: 'Reviewer Date/Time',
            drafter: 'Drafter',
            drafter_status: 'Drafter Status',
            drafter_date: 'Drafter Date/Time',
            dbd_borjor5: 'Submit BorJor5 (DBD)',
            dbd_borjor5_status: 'BorJor5 Status (DBD)',
            dbd_borjor5_date: 'BorJor5 Date/Time (DBD)',
            dbd_submission: 'Submit Financials (DBD)',
            dbd_submission_status: 'Financials Submission Status (DBD)',
            dbd_submission_date: 'Financials Submission Date/Time (DBD)',
            rd_pnd50: 'PND50 (RD)',
            rd_pnd50_status: 'PND50 Status (RD)',
            rd_pnd50_date: 'PND50 Date (RD)',
            rd_pnd50_reference_no: 'Reference No.',
            aorn_submission: 'Submit to Aorn',
            aorn_submission_status: 'Aorn Submission Status',
            aorn_submission_date: 'Aorn Submission Date',
            status: 'Status',
            note: 'Remarks',
            due_date: 'Due Date',
            updated_at: 'Last Updated',
            invoice_file: 'Invoice File',
            supporting_file: 'Supporting File',
            payment_status: 'Payment',
        }
    }), []);
    const allExportFields = useMemo(() => (
        exportFieldKeys.map((key) => ({
            key,
            label: (FIELD_LABELS[language] && FIELD_LABELS[language][key]) || FIELD_LABELS.th[key] || key
        }))
    ), [language, FIELD_LABELS]);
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
            title: L.paymentChangeTitle(nextStatus),
            text: L.paymentChangeText,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: L.yesChange,
            cancelButtonText: L.cancel,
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
                            title: L.updatedTitle,
                            text: L.updatedText(nextStatus),
                            timer: 1500,
                            showConfirmButton: false
                        });
                    })
                    .catch(err => {
                        console.error(err);
                        MySwal.fire({
                            icon: 'error',
                            title: L.errorTitle,
                            text: L.errorChange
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


    const progressLabels = useMemo(() => (
        language === 'en'
            ? {
                accountant: 'Accountant', reviewer: 'Reviewer', drafter: 'Drafter',
                dbd_borjor5: 'BorJor5 (DBD)', dbd_submission: 'Financials (D&B)',
                rd_pnd50: 'PND50 (RD)', aorn_submission: 'Aorn Submission'
            }
            : {
                accountant: 'บันทึกบัญชี', reviewer: 'ผู้สอบทาน', drafter: 'ผู้ Draft',
                dbd_borjor5: 'นำส่งบอจ.5 (DBD)', dbd_submission: 'นำส่งงบการเงิน (D&B)',
                rd_pnd50: 'ภ.ง.ด.50 (RD)', aorn_submission: 'ส่งงบพี่อ้อน'
            }
    ), [language]);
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



            {/* แจ้งเตือนย้อนหลัง / Notifications history */}
            {showAllNotifications && (
                <div
                    className="position-fixed top-0 end-0 mt-5 me-3"
                    style={{ width: '320px', zIndex: 9999 }}
                >
                    <div className="card shadow">
                        <div className="card-header d-flex justify-content-between align-items-center">
                            <h6 className="mb-0">📋 {L.notificationsHistory}</h6>
                            <button
                                type="button"
                                className="btn-close"
                                aria-label="Close"
                                onClick={() => setShowAllNotifications(false)}
                            />
                        </div>
                        <ul className="list-group list-group-flush" style={{ maxHeight: '400px', overflowY: 'auto' }}>
                            {notificationLog.length === 0 ? (
                                <li className="list-group-item text-muted">{L.noNotifications}</li>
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

            <div className="main-content">
                <div className="welcome-box">
                    <div>
                    👋 {L.welcome} <span className="username">{username}</span>
                    </div>

                    <div className="welcome-actions">
                    <button className="welcome-button" onClick={() => navigateWithSwal('2023')}>
                        📘 {L.yearWord} 2023
                    </button>
                    <button className="welcome-button" onClick={() => navigateWithSwal('2024')}>
                        📗 {L.yearWord} 2024
                    </button>
                    </div>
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




                <h2>📋 {L.pageTitle}</h2>

                <input
                    ref={searchInputRef}
                    type="text"
                    placeholder={`🔍 ${L.searchPlaceholder}`}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="search-input"
                />

                <p style={{ marginTop: '8px', fontWeight: 'bold' }}>
                    🔍 {L.foundCount(filteredData.length)}
                </p>
                <div className="button-toolbar">
                    <button className="body-button" onClick={() => { setForm(initialForm()); setEditId(null); setIsModalOpen(true); }}>
                        <i className="fas fa-plus"></i>
                        <span>➕{L.addData}</span>
                    </button>
                    <label className="body-button upload-label">
                        <i className="fas fa-file-upload"></i>
                        <span>📤{L.import}</span>
                        <input type="file" accept=".xlsx,.xls" onChange={handleImport} hidden />
                    </label>
                    
                    <button className="body-button" onClick={() => setShowExportModal(true)}>
                        <i className="fas fa-file-export"></i>
                        <span>📤{L.export}</span>
                    </button>

                    <button className="body-button" onClick={() => navigate('/comparepage')}>
                        <i className="fas fa-table"></i>
                        <span>𝄜 {L.compareExcel}</span>
                    </button>
                    
                    <MergeModal />
                </div>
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
                                <h5 className="modal-title">📝 {L.exportModalTitle}</h5>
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
                                    ✔️ {L.selectAll}
                                </button>
                                <button
                                    className="btn btn-outline-danger me-auto"
                                    onClick={() =>
                                        setExportFields(Object.fromEntries(allExportFields.map(({ key }) => [key, false])))
                                    }
                                >
                                    🧹 {L.clearAll}
                                </button>
                                <button className="btn btn-secondary" onClick={() => setShowExportModal(false)}>❌ {L.cancel}</button>
                                <button className="btn btn-primary" onClick={() => {
                                    handleExport();
                                    setShowExportModal(false);
                                }}>📤 {L.export}</button>
                                <button onClick={() => handleRawExport(data, selectedYear)}>
                                    📥 {L.exportRaw}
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
