// 📁 components/CardTask.js
import React from 'react';
import { Card, ProgressBar, Badge } from 'react-bootstrap';
import { BsCheckCircleFill, BsXCircleFill } from 'react-icons/bs';

export default function CardTask({ task, companies, currentMonth, note }) {
    const taskDate = new Date(task.date || task.task_date);
    const isSameMonth =
        taskDate.getFullYear() === currentMonth.getFullYear() &&
        taskDate.getMonth() === currentMonth.getMonth();

    if (!isSameMonth) return null;

    const related = companies?.[task.id] || [];
    const done = related.filter(c => c.is_completed === true || c.is_completed === 1 || c.is_completed === '1').length;
    const total = related.length;
    const percent = total ? Math.round((done / total) * 100) : 0;

    return (
        <Card className="mb-3 shadow-sm h-100">
            <Card.Body>
                <Card.Title className="d-flex justify-content-between align-items-center">
                    📝 {task.text}
                    <Badge bg="secondary">{taskDate.toLocaleDateString('th-TH')}</Badge>
                </Card.Title>

                {note && (
                    <Card.Text className="small fw-bold text-danger text-truncate">
                        🗒️ <em>{note}</em>
                    </Card.Text>
                )}

                <Card.Text className="mb-2">
                    <BsCheckCircleFill className="text-success me-2" />
                    สำเร็จ: <strong>{done}</strong> บริษัท
                </Card.Text>
                <Card.Text>
                    <BsXCircleFill className="text-danger me-2" />
                    ยังไม่สำเร็จ: <strong>{total - done}</strong> บริษัท
                </Card.Text>
                <ProgressBar now={percent} label={`${percent}%`} />
            </Card.Body>
        </Card>
    );
}
