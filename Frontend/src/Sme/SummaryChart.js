import React, { useEffect, useState } from 'react';
import { Card, Spinner } from 'react-bootstrap';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import socket from '../socket'; // ✅ ใช้ socket
import axios from 'axios';

function SummaryChart() {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);

    const token = localStorage.getItem('token');
    const headers = { Authorization: `Bearer ${token}` };

    const fetchSummary = async () => {
        try {
            setLoading(true);
            const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/tasksme/summary-by-user`, { headers });
            setData(res.data);
            console.log('📦 Summary Updated');
        } catch (err) {
            console.error('❌ summary fetch failed', err);
        } finally {
            setLoading(false);
        }
    };


    useEffect(() => {
        fetchSummary();

        // ✅ socket listener
        socket.on('taskUpdated', fetchSummary);

        return () => socket.off('taskUpdated', fetchSummary);
    }, []);

    return (
        <Card className="mb-4">
            <Card.Header>📊 สรุปผลงานแต่ละคน</Card.Header>
            <Card.Body style={{ height: '400px' }}>
                {loading ? <Spinner animation="border" /> : (
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="username" />
                            <YAxis />
                            <Tooltip />
                            <Legend />
                            <Bar dataKey="pending" fill="#999999" name="⏳ รอดำเนินการ" />
                            <Bar dataKey="in_progress" fill="#f0ad4e" name="🔧 กำลังทำ" />
                            <Bar dataKey="done" fill="#5cb85c" name="✅ เสร็จแล้ว" />
                        </BarChart>
                    </ResponsiveContainer>
                )}
            </Card.Body>
        </Card>
    );
}

export default SummaryChart;
