import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import '../Accounting/Dashboard.css';
import CardList from './CardList';
import EditModalEmployee from './EmployeeEdit';
import MergeModal from './MergeModal';
import Logout from './Logout';
import { useNavigate } from 'react-router-dom';


export default function EmployeeDashboard() {
    const progressFields = [
        "accountant", "reviewer", "drafter",
        "dbd_borjor5", "dbd_submission", "rd_pnd50", "aorn_submission"
    ];

    const progressLabels = {
        accountant: "บันทึกบัญชี",
        reviewer: "ผู้สอบทาน",
        drafter: "ผู้ Draft",
        dbd_borjor5: "นำส่งบอจ.5 (DBD)",
        dbd_submission: "นำส่งงบการเงิน (D&B)",
        rd_pnd50: "ภ.ง.ด.50 (RD)",
        aorn_submission: "ส่งงบพี่อ้อน"
    };

    const statusOptions = [
        "ยังไม่มีการดำเนินงาน",
        "กำลังดำเนินการ",
        "เสร็จสิ้นแล้ว"
    ];
    const getStatusColor = (status) => {
        switch (status) {
            case 'เสร็จสิ้นแล้ว': return '#c8e6c9'; // เขียวอ่อน
            case 'กำลังดำเนินการ': return '#fff9c4'; // เหลืองอ่อน
            default: return '#f0f0f0'; // เทาอ่อน
        }
    };


    function initialForm() {
        const base = {
            accounting_period: '',
            company_name: '',
            tax_id: '',
            lead_name: '',
            due_date: '',
            updated_at: ''
        };
        progressFields.forEach(field => {
            base[field] = '';
            base[field + '_status'] = 'ยังไม่มีการดำเนินงาน';
        });
        base["status"] = '';
        return base;
    }

    const [data, setData] = useState([]);
    const [filteredData, setFilteredData] = useState([]);
    const [form, setForm] = useState(initialForm());
    const [editId, setEditId] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const sidebarRef = useRef();
    const navigate = useNavigate();

    useEffect(() => {
        fetchData();
    }, []);

    const username = localStorage.getItem('username');


    useEffect(() => {
        const term = searchTerm.toLowerCase();
        const filtered = data.filter(row => {
            const latestProgress = getLatestProgress(row);
            return (
                Object.values(row).some(value =>
                    String(value).toLowerCase().includes(term)
                ) ||
                latestProgress.step.toLowerCase().includes(term)
            );
        });
        setFilteredData(filtered);
    }, [searchTerm, data]);

    const fetchData = () => {
        const token = localStorage.getItem('token');
        axios.get(`${process.env.REACT_APP_API_URL}/api/financials`, {
            headers: { Authorization: `Bearer ${token}` }
        })
            .then(res => {
                setData(res.data);
                setFilteredData(res.data);
            })
            .catch(err => console.error(err));
    };

    const handleChange = (e) => {
        setForm({
            ...form, [e.target.name]: e.target.value, updated_at: new Date().toISOString()
        });
    };

    const handleEdit = (record) => {
        const updatedForm = initialForm();
        Object.keys(updatedForm).forEach(key => {
            updatedForm[key] = record[key] || '';
        });
        setForm(updatedForm);
        setEditId(record.id);
        setIsModalOpen(true);
    };

    const handleSubmit = () => {
        setIsSubmitting(true);
        const isAllDone = progressFields.every(field => form[field + '_status'] === "เสร็จสิ้นแล้ว");
        const computedStatus = isAllDone ? "เสร็จสิ้นแล้ว" : "ยังไม่เสร็จ";
        const submitData = {
            ...form,
            status: computedStatus,
            updated_at: new Date().toISOString()
        };

        const token = localStorage.getItem('token');
        axios.put(`${process.env.REACT_APP_API_URL}/api/financials/${editId}`, submitData, {
            headers: { Authorization: `Bearer ${token}` }
        })
            .then(() => {
                setIsSubmitting(false);
                setForm(initialForm());
                setEditId(null);
                setIsModalOpen(false);
                fetchData();
            })
            .catch(err => {
                console.error(err);
                setIsSubmitting(false);
            });
    };

    const getLatestProgress = (row) => {
        for (let i = 0; i < progressFields.length; i++) {
            const field = progressFields[i];
            const status = row[field + '_status'] || 'ยังไม่มีการดำเนินงาน';
            if (status !== 'เสร็จสิ้นแล้ว') {
                return {
                    step: progressLabels[field] || field,
                    name: row[field],
                    status: status
                };
            }
        }
        return {
            step: 'ทั้งหมด',
            name: '',
            status: 'เสร็จสิ้นแล้ว'
        };
    };

    return (
        <div className="dashboard-container">
            {/* 👋 ยินดีต้อนรับคุณ <span style={{ color: '#007bff' }}>{username}</span>
                <Logout /> */}
            {!sidebarOpen && (
                <button className="sidebar-toggle" onClick={() => setSidebarOpen(true)}>☰</button>
            )}

            <div className={`sidebar ${sidebarOpen ? 'open' : 'collapsed'}`} ref={sidebarRef}>
                <button className="sidebar-close" onClick={() => setSidebarOpen(false)}>×</button>
                <div className="user-info">
                    👤 {username}
                </div>
                <button className="menu-button" onClick={() => navigate('/ocr')}>
                    <i className="fas fa-search"></i><span>OCR จากไฟล์</span>
                </button>

                <p></p>
                <Logout />
            </div>
            <h2>📋 Employee Dashboard</h2>

            <input
                type="text"
                placeholder="🔍 ค้นหา..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ padding: '8px', marginBottom: '20px', width: '300px' }}
            />
            {/* <p></p> */}
            <MergeModal />
            {/* <div className="button-group" style={{ marginBottom: 20 }}>
                    <MergeModal />
                </div> */}
            <p></p>
            <CardList
                data={filteredData}
                getStatusColor={getStatusColor}
                getLatestProgress={getLatestProgress}
                handleEdit={handleEdit}
                progressFields={progressFields}
                progressLabels={progressLabels}
            />

            <EditModalEmployee
                isOpen={isModalOpen}
                form={form}
                editId={editId}
                onClose={() => setIsModalOpen(false)}
                onChange={handleChange}
                onSubmit={handleSubmit}
                progressFields={progressFields}
                progressLabels={progressLabels}
                statusOptions={statusOptions}
                isSubmitting={isSubmitting}
            />
        </div>
    );
}
