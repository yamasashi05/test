import React, { useEffect, useState, useMemo } from "react";
import { Card, Button, Modal, Form, Spinner } from "react-bootstrap";
import axios from "axios";
import Swal from "sweetalert2";
import "../Setting/RegistrationWork.css";

export default function RegistrationWork() {
    // ---------------- LANGUAGE SYSTEM ----------------
    const [language, setLanguage] = useState(
        () => localStorage.getItem("language") || "th"
    );

    useEffect(() => {
        const onLangEvt = (e) =>
            setLanguage(e.detail || localStorage.getItem("language") || "th");

        const onStorage = (e) => {
            if (e.key === "language") setLanguage(e.newValue || "th");
        };

        window.addEventListener("language-changed", onLangEvt);
        window.addEventListener("storage", onStorage);

        return () => {
            window.removeEventListener("language-changed", onLangEvt);
            window.removeEventListener("storage", onStorage);
        };
    }, []);

    // ---------------- TRANSLATION TEXT ----------------
    const STR = useMemo(
        () => ({
            en: {
                title: "Registration Work Management",
                subtitle: "Manage types of registration work",

                addNew: "Add Registration Type",
                tableTitle: "Registration Types",

                id: "ID",
                typeName: "Type Name",
                typeCode: "Type Code",
                actions: "Actions",

                btnEdit: "Edit",
                btnDelete: "Delete",
                btnCancel: "Cancel",
                btnSave: "Save",

                modalAddTitle: "Add Registration Type",
                modalEditTitle: "Edit Registration Type",

                placeholderName: "Enter type name",
                placeholderCode: "Enter type code",

                loading: "Loading...",
                noData: "No data available",

                loadFailed: "Failed to load data",
                addSuccess: "Added successfully",
                addFailed: "Add failed",
                saveSuccess: "Saved successfully",
                saveFailed: "Save failed",
                deleteSuccess: "Deleted successfully",
                deleteFailed: "Delete failed",
                confirmDelete: "Are you sure you want to delete this item?",

                idLocked: "ID (locked)",
            },

            th: {
                title: "จัดการงานทะเบียน",
                subtitle: "จัดการประเภทงานทะเบียน",

                addNew: "เพิ่มประเภทงานทะเบียน",
                tableTitle: "ประเภทงานทะเบียน",

                id: "ID",
                typeName: "ชื่อประเภท",
                typeCode: "รหัสประเภท",
                actions: "จัดการ",

                btnEdit: "แก้ไข",
                btnDelete: "ลบ",
                btnCancel: "ยกเลิก",
                btnSave: "บันทึก",

                modalAddTitle: "เพิ่มประเภทงานทะเบียน",
                modalEditTitle: "แก้ไขประเภทงานทะเบียน",

                placeholderName: "กรอกชื่อประเภท",
                placeholderCode: "กรอกรหัสประเภท",

                loading: "กำลังโหลด...",
                noData: "ไม่พบข้อมูล",

                loadFailed: "ไม่สามารถโหลดข้อมูลได้",
                addSuccess: "เพิ่มข้อมูลสำเร็จ",
                addFailed: "เพิ่มข้อมูลไม่สำเร็จ",
                saveSuccess: "บันทึกเรียบร้อยแล้ว",
                saveFailed: "ไม่สามารถบันทึกได้",
                deleteSuccess: "ลบข้อมูลสำเร็จ",
                deleteFailed: "ลบข้อมูลไม่สำเร็จ",
                confirmDelete: "ต้องการลบข้อมูลนี้หรือไม่?",

                idLocked: "ID (แก้ไม่ได้)",
            },
        }),
        []
    );

    const L = STR[language] || STR.th;

    // ---------------- CRUD STATES ----------------
    const [types, setTypes] = useState([]);
    const [loading, setLoading] = useState(true);

    const [showEdit, setShowEdit] = useState(false);
    const [showAdd, setShowAdd] = useState(false);

    const [editData, setEditData] = useState({
        id: "",
        type_name: "",
        type_code: "",
    });

    const [addData, setAddData] = useState({
        type_name: "",
        type_code: "",
    });

    const token = localStorage.getItem("token");

    // ---------------- FETCH DATA ----------------
    const fetchTypes = async () => {
        try {
            setLoading(true);

            const res = await axios.get(`/api/regis-type`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            const sortedList = [...(res.data?.data || [])].sort(
                (a, b) => a.id - b.id
            );

            setTypes(sortedList);
        } catch (err) {
            Swal.fire({ icon: "error", title: L.loadFailed });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTypes();
    }, [token]);

    // ---------------- HANDLE EDIT ----------------
    const openEditModal = (row) => {
        setEditData(row);
        setShowEdit(true);
    };

    const handleSaveEdit = async () => {
        try {
            await axios.put(
                `/api/regis-type/${editData.id}`,
                {
                    type_name: editData.type_name,
                    type_code: editData.type_code,
                },
                {
                    headers: { Authorization: `Bearer ${token}` },
                }
            );

            setShowEdit(false);
            fetchTypes();

            Swal.fire({
                icon: "success",
                title: L.saveSuccess,
                timer: 1500,
                showConfirmButton: false,
            });
        } catch (err) {
            Swal.fire({ icon: "error", title: L.saveFailed });
        }
    };

    // ---------------- HANDLE ADD ----------------
    const handleAdd = async () => {
        try {
            await axios.post(
                `/api/regis-type`,
                {
                    type_name: addData.type_name,
                    type_code: addData.type_code,
                },
                {
                    headers: { Authorization: `Bearer ${token}` },
                }
            );

            setShowAdd(false);
            setAddData({ type_name: "", type_code: "" });
            fetchTypes();

            Swal.fire({
                icon: "success",
                title: L.addSuccess,
                timer: 1500,
                showConfirmButton: false,
            });
        } catch (err) {
            Swal.fire({ icon: "error", title: L.addFailed });
        }
    };

    // ---------------- HANDLE DELETE ----------------
    const confirmDelete = async (id) => {
        const result = await Swal.fire({
            title: L.confirmDelete,
            icon: "warning",
            showCancelButton: true,
            confirmButtonText: L.btnDelete,
            cancelButtonText: L.btnCancel,
            confirmButtonColor: "#d33",
        });

        if (result.isConfirmed) handleDelete(id);
    };

    const handleDelete = async (id) => {
        try {
            await axios.delete(`/api/regis-type/${id}`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            fetchTypes();

            Swal.fire({
                icon: "success",
                title: L.deleteSuccess,
                timer: 1500,
                showConfirmButton: false,
            });
        } catch (err) {
            Swal.fire({ icon: "error", title: L.deleteFailed });
        }
    };

    // ---------------- UI ----------------
    return (
        <div className="regis-work-page container p-3">
            <div className="regis-header">
                <div className="regis-header-icon">📝</div>
                <div>
                    <h3 className="regis-header-title">{L.title}</h3>
                    <p className="regis-header-sub">{L.subtitle}</p>
                </div>
            </div>

            {/* ADD BUTTON */}
            <div className="d-flex justify-content-end mb-3">
                <button className="regis-add-btn" onClick={() => setShowAdd(true)}>
                    + {L.addNew}
                </button>
            </div>

            {/* LIST */}
            {loading ? (
                <div className="text-center py-5">
                    <Spinner animation="border" />
                    <div className="mt-2">{L.loading}</div>
                </div>
            ) : types.length === 0 ? (
                <div className="text-center text-muted py-4">{L.noData}</div>
            ) : (
                <div
                    className="registration-card-grid"
                    style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(3, 1fr)",
                        gap: "20px",
                    }}
                >
                    {types.map((row) => (
                        <Card
                            key={row.id}
                            className="shadow-sm"
                            style={{
                                borderRadius: "14px",
                                border: "1px solid #e3e3e3",
                            }}
                        >
                            <Card.Body>
                                <h5 className="fw-bold">{row.type_name}</h5>

                                <div className="text-muted">
                                    Code: <strong>{row.type_code}</strong>
                                </div>

                                <div className="badge bg-secondary mt-2 mb-3">
                                    ID: {row.id}
                                </div>

                                <div className="d-flex justify-content-between">
                                    <button
                                        className="regis-edit-btn"
                                        data-label={L.btnEdit}
                                        onClick={() => openEditModal(row)}
                                    >
                                        <svg className="regis-edit-icon" viewBox="0 0 24 24">
                                            <path
                                                fill="white"
                                                d="M3 17.25V21h3.75L17.81 
                                            9.94l-3.75-3.75L3 17.25zM20.71 
                                            7.04a1.003 1.003 0 0 0 0-1.42L18.37 
                                            3.29c-.39-.39-1.02-.39-1.41 
                                            0l-1.83 1.83 3.75 3.75 1.83-1.83z"
                                            />
                                        </svg>
                                    </button>

                                    <button
                                        className="regis-delete-btn"
                                        data-label={L.btnDelete}
                                        onClick={() => confirmDelete(row.id)}
                                    >
                                        <svg
                                            className="regis-delete-icon"
                                            viewBox="0 0 448 512"
                                        >
                                            <path
                                                d="M135.2 17.7c3.5-10.7 13.6-17.7 
                                        24.8-17.7h128c11.2 0 21.2 7 24.8 
                                        17.7L328 32H432c8.8 0 16 7.2 
                                        16 16s-7.2 16-16 16h-16l-21.2 
                                        339c-1.6 26.4-23.6 47-50 
                                        47H103.2c-26.4 0-48.4-20.6-50-47L32 
                                        64H16C7.2 64 0 56.8 0 
                                        48s7.2-16 16-16H120l15.2-14.3z"
                                            />
                                        </svg>
                                    </button>
                                </div>
                            </Card.Body>
                        </Card>
                    ))}
                </div>
            )}

            {/* ADD Modal */}
            <Modal show={showAdd} onHide={() => setShowAdd(false)} centered>
                <Modal.Header closeButton>
                    <Modal.Title>{L.modalAddTitle}</Modal.Title>
                </Modal.Header>

                <Modal.Body>
                    <Form>
                        <Form.Group className="mb-3">
                            <Form.Label>{L.typeName}</Form.Label>
                            <Form.Control
                                value={addData.type_name}
                                onChange={(e) =>
                                    setAddData({
                                        ...addData,
                                        type_name: e.target.value,
                                    })
                                }
                                placeholder={L.placeholderName}
                            />
                        </Form.Group>

                        <Form.Group>
                            <Form.Label>{L.typeCode}</Form.Label>
                            <Form.Control
                                value={addData.type_code}
                                onChange={(e) =>
                                    setAddData({
                                        ...addData,
                                        type_code: e.target.value,
                                    })
                                }
                                placeholder={L.placeholderCode}
                            />
                        </Form.Group>
                    </Form>
                </Modal.Body>

                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowAdd(false)}>
                        {L.btnCancel}
                    </Button>
                    <Button variant="success" onClick={handleAdd}>
                        {L.btnSave}
                    </Button>
                </Modal.Footer>
            </Modal>

            {/* EDIT Modal */}
            <Modal show={showEdit} onHide={() => setShowEdit(false)} centered>
                <Modal.Header closeButton>
                    <Modal.Title>{L.modalEditTitle}</Modal.Title>
                </Modal.Header>

                <Modal.Body>
                    <Form>
                        <Form.Group className="mb-3">
                            <Form.Label>{L.idLocked}</Form.Label>
                            <Form.Control value={editData.id} readOnly disabled />
                        </Form.Group>

                        <Form.Group className="mb-3">
                            <Form.Label>{L.typeName}</Form.Label>
                            <Form.Control
                                value={editData.type_name}
                                onChange={(e) =>
                                    setEditData({
                                        ...editData,
                                        type_name: e.target.value,
                                    })
                                }
                                placeholder={L.placeholderName}
                            />
                        </Form.Group>

                        <Form.Group>
                            <Form.Label>{L.typeCode}</Form.Label>
                            <Form.Control
                                value={editData.type_code}
                                onChange={(e) =>
                                    setEditData({
                                        ...editData,
                                        type_code: e.target.value,
                                    })
                                }
                                placeholder={L.placeholderCode}
                            />
                        </Form.Group>
                    </Form>
                </Modal.Body>

                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowEdit(false)}>
                        {L.btnCancel}
                    </Button>
                    <Button variant="primary" onClick={handleSaveEdit}>
                        {L.btnSave}
                    </Button>
                </Modal.Footer>
            </Modal>
        </div>
    );
}
