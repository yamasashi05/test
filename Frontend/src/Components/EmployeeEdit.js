import React, { useState } from 'react';
import { Modal, Button, Accordion, Form } from 'react-bootstrap';
import './ModalCenterFix.css'; // เพิ่มสำหรับ CSS fix modal ให้อยู่กลางจอแน่นอน

export default function EditModalEmployee({
    isOpen,
    form,
    editId,
    onClose,
    onChange,
    onSubmit,
    progressFields,
    progressLabels,
    statusOptions,
    isSubmitting
}) {
    const [openSections, setOpenSections] = useState({});

    if (!isOpen) return null;

    const toggleSection = (field) => {
        setOpenSections((prev) => ({
            ...prev,
            [field]: !prev[field]
        }));
    };

    const getStatusColor = (status) => {
        if (status === 'เสร็จสิ้นแล้ว') return 'success';
        if (status === 'กำลังดำเนินการ') return 'warning';
        return 'light';
    };

    const getStatusIcon = (status) => {
        if (status === 'เสร็จสิ้นแล้ว') return '✅';
        if (status === 'กำลังดำเนินการ') return '🕒';
        return '⏳';
    };

    return (
        <Modal
            show={isOpen}
            onHide={onClose}
            size="lg"
            centered
            dialogClassName="override-bootstrap-modal-center"
        >

            <Modal.Header closeButton>
                <Modal.Title>✏️ อัปเดตสถานะและผู้ดำเนินงาน</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <Accordion>
                    {progressFields.map((field, idx) => {
                        const status = form[`${field}_status`] || 'ยังไม่มีการดำเนินงาน';
                        return (
                            <Accordion.Item eventKey={idx.toString()} key={field}>
                                <Accordion.Header>
                                    {getStatusIcon(status)} {idx + 1}. {progressLabels[field]}
                                </Accordion.Header>
                                <Accordion.Body className={`bg-${getStatusColor(status)}`}>
                                    <Form.Group className="mb-3" controlId={`name-${field}`}>
                                        <Form.Label>👤 ผู้ดำเนินงาน:</Form.Label>
                                        <Form.Control
                                            type="text"
                                            name={field}
                                            value={form[field] || ''}
                                            placeholder={`ชื่อผู้ดำเนินงาน (${progressLabels[field]})`}
                                            onChange={(e) => {
                                                onChange(e);
                                                const name = e.target.name;
                                                const value = e.target.value;
                                                if (progressFields.includes(name) && value && (!form[`${name}_status`] || form[`${name}_status`] === 'ยังไม่มีการดำเนินงาน')) {
                                                    onChange({ target: { name: `${name}_status`, value: 'กำลังดำเนินการ' } });
                                                }
                                            }}
                                        />
                                    </Form.Group>

                                    <Form.Group className="mb-3" controlId={`status-${field}`}>
                                        <Form.Label>📌 สถานะ:</Form.Label>
                                        <Form.Select
                                            name={`${field}_status`}
                                            value={form[`${field}_status`] || 'ยังไม่มีการดำเนินงาน'}
                                            onChange={onChange}
                                        >
                                            {statusOptions.map(option => (
                                                <option key={option} value={option}>{option}</option>
                                            ))}
                                        </Form.Select>
                                    </Form.Group>
                                </Accordion.Body>
                            </Accordion.Item>
                        );
                    })}
                </Accordion>
            </Modal.Body>
            <Modal.Footer>
                <Button variant="secondary" onClick={onClose}>
                    ❌ ยกเลิก
                </Button>
                <Button variant="primary" onClick={onSubmit} disabled={isSubmitting}>
                    {isSubmitting ? '⏳ กำลังบันทึก...' : '💾 บันทึก'}
                </Button>
            </Modal.Footer>
        </Modal>
    );
}