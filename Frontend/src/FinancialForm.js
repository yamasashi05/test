// src/components/FinancialForm.jsx
import React, { useState } from 'react';
import axios from 'axios';
// import './App.css'
const FinancialForm = () => {
  const [formData, setFormData] = useState({
    accounting_period: '',
    customer_code: '',
    company_name: '',
    tax_id: '',
    lead_name: '',
    accountant: '',
    reviewer: '',
    drafter: '',
    dbd_borjor5: '',
    dbd_submission: '',
    rd_pnd50: '',
    aorn_submission: '',
    status: ''
  });

  const handleChange = (e) => {
    setFormData({ 
      ...formData, 
      [e.target.name]: e.target.value 
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post('http://localhost:3001/api/submit', formData);
      alert('ส่งข้อมูลเรียบร้อยแล้ว');
    } catch (error) {
      console.error(error);
      alert('เกิดข้อผิดพลาดในการส่งข้อมูล');
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ padding: '20px', maxWidth: '700px', margin: '0 auto' }}>
      <h2>แบบฟอร์มใบคุมยื่นงบการเงิน (ปี 2024)</h2>
      {Object.keys(formData).map((field) => (
        <div key={field} style={{ marginBottom: '15px' }}>
          <label style={{ display: 'block', fontWeight: 'bold' }}>
            {field.replace(/_/g, ' ').toUpperCase()}
          </label>
          <input
            type="text"
            name={field}
            value={formData[field]}
            onChange={handleChange}
            style={{ width: '100%', padding: '8px' }}
          />
        </div>
      ))}
      <button type="submit" style={{ padding: '10px 20px', background: '#28a745', color: 'white', border: 'none' }}>
        บันทึก
      </button>
    </form>
  );
};

export default FinancialForm;
