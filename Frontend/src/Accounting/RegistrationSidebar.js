import React, { useState, useEffect, useMemo } from 'react';
import { Offcanvas, Nav, Button, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import axios from 'axios';
import Swal from 'sweetalert2';
import RegistrationPaper from './RegistrationPaper';

// อย่าลืม import CSS ไฟล์ที่คุณให้มา (สมมติว่าชื่อ Registration.css)
// import './Registration.css'; 

const MIN_SIDEBAR_WIDTH = 480;
const MAX_SIDEBAR_WIDTH = 1600;

export default function RegistrationSidebar({
  show,
  onHide,
  regisId,
  defaultTab = 'edit', 
}) {
  // --- Config Sidebar Width ---
  const [sidebarWidth, setSidebarWidth] = useState(() => {
     if (typeof window !== 'undefined') {
        return Math.min(window.innerWidth * 0.90, 1400); 
     }
     return 1100;
  });

  const [activeTab, setActiveTab] = useState(defaultTab);
  const [copyType, setCopyType] = useState("ต้นฉบับ");
  const [isResizing, setIsResizing] = useState(false);

  // States
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [linkingCompany, setLinkingCompany] = useState(false);
  
  // Data
  const [companies, setCompanies] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [itemCatalog, setItemCatalog] = useState([]);

  // Form Data
  const [formData, setFormData] = useState({
    regis_type: "",
    orderNo: "",
    smeCompanyId: "",
    customerId: "",
    customerName: "",
    customerTaxId: "",
    customerAddress: "",
    purpose: "",
    dueDate: "",
  });
  const [lineItems, setLineItems] = useState([]);
  const [billDiscount, setBillDiscount] = useState(0);

  const apiBase = process.env.REACT_APP_API_URL || "";
  const token = localStorage.getItem("token");

  // Load Data
  useEffect(() => {
    if (show && regisId) {
      setActiveTab(defaultTab);
      fetchRegisData(regisId);
    }
  }, [show, regisId]);

  const fetchRegisData = async (id) => {
    setLoading(true);
    try {
      if (companies.length === 0) await fetchDropdowns();

      const res = await axios.get(`${apiBase}/api/regis/${id}/form`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      const data = res.data.data || {};
      const order = data.order || data.regis || {};
      const items = data.items || data.regis_items || [];

      setFormData({
        regis_type: order.regis_type || "",
        orderNo: order.regis_order_id || order.order_no || "",
        smeCompanyId: order.sme_company_id || "",
        customerId: order.customer_id || "",
        customerName: order.customer_name || "",
        customerTaxId: order.tax_id || order.customer_tax_id || "",
        customerAddress: order.address || order.customer_address || "",
        purpose: order.project_name || order.purpose || "",
        dueDate: (order.date_finish || "").slice(0, 10),
      });

      setBillDiscount(Number(order.discount || 0));

      if (items.length > 0) {
        setLineItems(items.map(item => ({
          id: item.id,
          product_code: item.product_code || "",
          description: item.description || item.product_label || "",
          quantity: Number(item.quantity || 1),
          unit_price: Number(item.amount || item.unit_price || 0),
          item_discount: Number(item.item_discount || 0),
          item_wht_mode: item.item_wht_mode || "none",
          item_wht_value: Number(item.item_wht_value || 0),
          item_vat_percent: Number(item.item_vat_percent ?? 7),
          remark: item.remark || ""
        })));
      } else {
        handleAddItem();
      }

    } catch (err) {
      console.error("Error loading regis data:", err);
      Swal.fire("ข้อผิดพลาด", "ไม่สามารถโหลดข้อมูลได้", "error");
    } finally {
      setLoading(false);
    }
  };

  const fetchDropdowns = async () => {
    try {
      const [compRes, custRes, itemRes] = await Promise.all([
        axios.get(`${apiBase}/api/regis/sme-companies`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${apiBase}/api/regis/customers`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${apiBase}/api/regis-items`, { headers: { Authorization: `Bearer ${token}` } })
      ]);
      setCompanies(compRes.data.data || []);
      setCustomers(custRes.data.data || []);
      const items = itemRes.data.data || [];
      setItemCatalog(items.map(i => ({
        code: i.product_code,
        name: i.description,
        price: i.unit_price || 0
      })));
    } catch (err) {
      console.error("Failed to fetch dropdowns", err);
    }
  };

  // Calculations
  const summary = useMemo(() => {
    let subtotal = 0;
    let vatAmount = 0;
    let whtAmount = 0;

    lineItems.forEach(item => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unit_price) || 0;
      const discount = Number(item.item_discount) || 0;
      const lineTotal = (qty * price) - discount;
      
      subtotal += lineTotal;
      vatAmount += lineTotal * (Number(item.item_vat_percent) / 100);

      if (item.item_wht_mode === 'percent') {
        whtAmount += lineTotal * (Number(item.item_wht_value) / 100);
      } else if (item.item_wht_mode === 'amount') {
        whtAmount += Number(item.item_wht_value);
      }
    });

    const afterBillDisc = subtotal - billDiscount;
    const total = afterBillDisc + vatAmount - whtAmount;

    return { subtotal, vatAmount, whtAmount, total, afterBillDisc };
  }, [lineItems, billDiscount]);

  // Handlers
  const handleItemChange = (index, field, value) => {
    const newItems = [...lineItems];
    newItems[index][field] = value;
    if (field === 'product_code') {
        const product = itemCatalog.find(p => p.code === value);
        if (product) {
            newItems[index].description = product.name;
            newItems[index].unit_price = product.price;
        }
    }
    setLineItems(newItems);
  };

  const handleAddItem = () => {
    setLineItems([...lineItems, {
      id: null, product_code: "", description: "", quantity: 1, unit_price: 0,
      item_discount: 0, item_wht_mode: "none", item_wht_value: 0, item_vat_percent: 7, remark: ""
    }]);
  };

  const handleRemoveItem = (index) => {
    if(lineItems.length === 1) return;
    const newItems = lineItems.filter((_, i) => i !== index);
    setLineItems(newItems);
  };

  const handleLinkCompany = async () => {
    if (!formData.smeCompanyId) {
        Swal.fire('แจ้งเตือน', 'กรุณาเลือกบริษัท SME ก่อน', 'warning');
        return;
    }
    setLinkingCompany(true);
    try {
        await axios.put(`${apiBase}/api/regis/${regisId}`, 
            { sme_company_id: formData.smeCompanyId }, 
            { headers: { Authorization: `Bearer ${token}` } }
        );
        Swal.fire('สำเร็จ', 'เชื่อมบริษัท SME เรียบร้อยแล้ว', 'success');
    } catch (err) {
        Swal.fire('ข้อผิดพลาด', 'ไม่สามารถเชื่อมบริษัทได้', 'error');
    } finally {
        setLinkingCompany(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        sme_company_id: formData.smeCompanyId,
        customer_id: formData.customerId,
        project_name: formData.purpose,
        date_finish: formData.dueDate,
        subtotal: summary.subtotal,
        discount: billDiscount,
        vat: summary.vatAmount,
        wht: summary.whtAmount,
        total: summary.total,
        items: lineItems.map(it => ({
            ...it,
            quantity: Number(it.quantity),
            amount: Number(it.unit_price)
        }))
      };
      
      await axios.put(`${apiBase}/api/regis/${regisId}`, payload, {
        headers: { Authorization: `Bearer ${token}` }
      });

      Swal.fire({ icon: 'success', title: 'บันทึกสำเร็จ', showConfirmButton: false, timer: 1500 });
      fetchRegisData(regisId);

    } catch (err) {
      Swal.fire("บันทึกไม่สำเร็จ", err.response?.data?.message || err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  // Resize
  useEffect(() => {
    if (!isResizing) return;
    const handleMouseMove = (e) => {
      const newWidth = window.innerWidth - e.clientX;
      if (newWidth > MIN_SIDEBAR_WIDTH && newWidth < MAX_SIDEBAR_WIDTH) setSidebarWidth(newWidth);
    };
    const handleMouseUp = () => setIsResizing(false);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  return (
    <Offcanvas
      show={show}
      onHide={onHide}
      placement="end"
      backdrop={true}
      scroll={true}
      style={{ width: sidebarWidth, borderTopLeftRadius: '1rem', borderBottomLeftRadius: '1rem', boxShadow: '-5px 0 30px rgba(0,0,0,0.15)' }}
    >
      <div
        style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '10px', cursor: 'ew-resize', zIndex: 1050 }}
        onMouseDown={(e) => { e.preventDefault(); setIsResizing(true); }}
      />

      {/* ใช้ Class Manual Header ของคุณ */}
      <Offcanvas.Header closeButton className="manual-header border-bottom px-4 py-3 bg-white">
        <Offcanvas.Title className="d-flex align-items-center gap-2 w-100">
            <span className="manual-title">
                {activeTab === 'edit' ? 'แก้ไขข้อมูล' : 'ตัวอย่างเอกสาร'}
            </span>
            <span className="manual-chip">#{formData.orderNo || regisId}</span>
        </Offcanvas.Title>
      </Offcanvas.Header>

      <div className="px-4 bg-white border-bottom">
        <Nav variant="tabs" activeKey={activeTab} onSelect={(k) => setActiveTab(k)} className="border-bottom-0">
          <Nav.Item><Nav.Link eventKey="edit" className="px-3 py-2 fw-semibold">กรอกข้อมูล</Nav.Link></Nav.Item>
          <Nav.Item><Nav.Link eventKey="preview" className="px-3 py-2 fw-semibold">ดูเอกสาร / พิมพ์</Nav.Link></Nav.Item>
        </Nav>
      </div>

      <Offcanvas.Body className="bg-light p-0 d-flex flex-column">
        {activeTab === 'edit' && (
          <div className="p-4 h-100 overflow-auto">
            {loading ? (
                <div className="text-center py-5 mt-5"><Spinner animation="border" variant="primary" /><p className="mt-2 text-muted">กำลังโหลดข้อมูล...</p></div>
            ) : (
                <div className="container-fluid px-0 pb-5">
                    
                    {/* ✅ ใช้ Class .manual-panel ครอบทั้งหมด */}
                    <div className="manual-panel mb-4">
                        <div className="manual-header">
                            <span className="manual-title" style={{fontSize: '16px'}}>ข้อมูลคำขอ / โปรเจ็ค</span>
                        </div>
                        
                        {/* ✅ ใช้ Class .manual-grid แทน row/col */}
                        <div className="manual-grid">
                            <div className="manual-field">
                                <label className="manual-label">บริษัท SME</label>
                                <div className="d-flex gap-2">
                                    <select className="manual-select w-100" value={formData.smeCompanyId} onChange={e => setFormData({...formData, smeCompanyId: e.target.value})}>
                                        <option value="">-- เลือกบริษัท --</option>
                                        {companies.map(c => <option key={c.id} value={c.id}>{c.company_name}</option>)}
                                    </select>
                                    {/* ปุ่มแบบ Bootstrap ผสมเพราะต้องการฟังก์ชัน */}
                                    <button 
                                        className="btn btn-outline-primary btn-sm"
                                        onClick={handleLinkCompany} 
                                        disabled={linkingCompany || !formData.smeCompanyId}
                                        style={{whiteSpace: 'nowrap'}}
                                    >
                                        {linkingCompany ? '...' : 'เชื่อม'}
                                    </button>
                                </div>
                            </div>
                            
                            <div className="manual-field">
                                <label className="manual-label">Order No.</label>
                                <input type="text" className="manual-input" style={{background: '#f3f4f6'}} value={formData.orderNo} disabled />
                            </div>

                            <div className="manual-field" style={{gridColumn: '1 / -1'}}>
                                <label className="manual-label">ชื่อโปรเจ็ค / งาน</label>
                                <input type="text" className="manual-input" value={formData.purpose} onChange={e => setFormData({...formData, purpose: e.target.value})} />
                            </div>
                        </div>
                    </div>

                    <div className="manual-panel mb-4">
                        <div className="manual-header">
                            <span className="manual-title" style={{fontSize: '16px'}}>ข้อมูลลูกค้า</span>
                        </div>
                        
                        <div className="manual-grid three-cols">
                            <div className="manual-field">
                                <label className="manual-label">ลูกค้า</label>
                                <select className="manual-select" value={formData.customerId} onChange={e => {
                                        const cust = customers.find(c => String(c.id) === e.target.value);
                                        setFormData({
                                            ...formData, 
                                            customerId: e.target.value,
                                            customerName: cust?.name || "",
                                            customerTaxId: cust?.tax_id || "",
                                            customerAddress: cust?.address || ""
                                        });
                                    }}
                                >
                                    <option value="">-- เลือกลูกค้า --</option>
                                    {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                            </div>
                            <div className="manual-field">
                                <label className="manual-label">ระหว่างวัน</label>
                                <input type="date" className="manual-input" value={formData.dueDate} onChange={e => setFormData({...formData, dueDate: e.target.value})} />
                            </div>
                            <div className="manual-field">
                                <label className="manual-label">เลขผู้เสียภาษี</label>
                                <input type="text" className="manual-input" value={formData.customerTaxId} onChange={e => setFormData({...formData, customerTaxId: e.target.value})} />
                            </div>
                            <div className="manual-field" style={{gridColumn: '1 / -1'}}>
                                <label className="manual-label">ที่อยู่ลูกค้า</label>
                                <textarea className="manual-input" rows={2} value={formData.customerAddress} onChange={e => setFormData({...formData, customerAddress: e.target.value})} />
                            </div>
                        </div>
                    </div>

                    {/* ✅ ตารางรายการสินค้า ใช้ class .regis-table-wrapper */}
                    <div className="manual-panel mb-4">
                        <div className="manual-header">
                            <span className="manual-title" style={{fontSize: '16px'}}>รายการสินค้า/บริการ</span>
                            <button className="btn-link text-decoration-none fw-bold" onClick={handleAddItem}>
                                + เพิ่มรายการ
                            </button>
                        </div>
                        
                        {/* ✅ Override Style เพื่อให้ Scroll ได้ */}
                        <div className="regis-table-wrapper" style={{ maxHeight: "550px", overflow: "auto", border: "1px solid #e5e7eb", borderRadius: "8px" }}>
                            {/* ✅ ใส่ minWidth เพื่อให้ตารางไม่โดนบีบ */}
                            <table className="items-table" style={{ minWidth: '1300px' }}>
                                <thead style={{position: 'sticky', top: 0, zIndex: 5}}>
                                    <tr className="text-center small">
                                        <th style={{ width: '50px' }}>#</th>
                                        <th style={{ minWidth: '250px' }}>รหัสสินค้า/บัญชี</th>
                                        <th style={{ minWidth: '80px' }}>จำนวน</th>
                                        <th style={{ minWidth: '120px' }}>ราคา/หน่วย</th>
                                        <th style={{ minWidth: '100px' }}>ส่วนลด</th>
                                        <th style={{ minWidth: '90px' }}>WHT</th>
                                        <th style={{ minWidth: '100px' }}>WHT ค่า</th>
                                        <th style={{ minWidth: '80px' }}>VAT</th>
                                        <th style={{ minWidth: '150px' }}>หมายเหตุ</th>
                                        <th style={{ width: '50px' }}>ลบ</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {lineItems.map((item, idx) => (
                                        <tr key={idx}>
                                            <td className="text-center">{idx + 1}</td>
                                            <td>
                                                <select className="manual-select mb-1 w-100" value={item.product_code} onChange={(e) => handleItemChange(idx, 'product_code', e.target.value)} style={{ fontSize: '0.85rem' }}>
                                                    <option value="">-- เลือก --</option>
                                                    {itemCatalog.map(ic => <option key={ic.code} value={ic.code}>{ic.code} {ic.name}</option>)}
                                                </select>
                                                <input type="text" className="manual-input w-100" placeholder="รายละเอียดเพิ่มเติม..." value={item.description} onChange={(e) => handleItemChange(idx, 'description', e.target.value)} />
                                            </td>
                                            <td><input type="number" className="manual-input text-center w-100" value={item.quantity} onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)} /></td>
                                            <td><input type="number" className="manual-input text-end w-100" value={item.unit_price} onChange={(e) => handleItemChange(idx, 'unit_price', e.target.value)} /></td>
                                            <td><input type="number" className="manual-input text-end w-100" value={item.item_discount} onChange={(e) => handleItemChange(idx, 'item_discount', e.target.value)} /></td>
                                            <td>
                                                <select className="manual-select w-100" value={item.item_wht_mode} onChange={(e) => handleItemChange(idx, 'item_wht_mode', e.target.value)} style={{ fontSize: '0.8rem' }}>
                                                    <option value="none">ไม่มี</option>
                                                    <option value="percent">%</option>
                                                    <option value="amount">บาท</option>
                                                </select>
                                            </td>
                                            <td><input type="number" className="manual-input text-end w-100" value={item.item_wht_value} onChange={(e) => handleItemChange(idx, 'item_wht_value', e.target.value)} disabled={item.item_wht_mode === 'none'} /></td>
                                            <td>
                                                <select className="manual-select text-center w-100" value={item.item_vat_percent} onChange={(e) => handleItemChange(idx, 'item_vat_percent', e.target.value)} style={{ fontSize: '0.8rem' }}>
                                                    <option value="7">7%</option>
                                                    <option value="0">0%</option>
                                                </select>
                                            </td>
                                            <td><input type="text" className="manual-input w-100" value={item.remark} onChange={(e) => handleItemChange(idx, 'remark', e.target.value)} placeholder="-" /></td>
                                            <td className="text-center align-middle">
                                                <button className="btn-link" onClick={() => handleRemoveItem(idx)}>
                                                    <i className="bi bi-trash"></i>
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* ✅ Summary ใช้ class .items-summary */}
                        <div className="items-summary mt-3">
                            <div className="items-summary-box">
                                <div className="items-summary-row">
                                    <span className="text-muted me-2">ส่วนลดทั้งบิล</span>
                                    <input type="number" className="d-inline-block border-0 bg-transparent text-end fw-bold" style={{width: '80px', outline: 'none'}} value={billDiscount} onChange={e => setBillDiscount(Number(e.target.value))} />
                                </div>
                                <div className="items-summary-row">
                                    <span>รวมเงิน</span>
                                    <span className="fw-bold">{summary.subtotal.toLocaleString()}</span>
                                </div>
                                <div className="items-summary-row">
                                    <span>VAT</span>
                                    <span>{summary.vatAmount.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                                </div>
                                <div className="items-summary-row">
                                    <span>หัก WHT</span>
                                    <span>{summary.whtAmount.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                                </div>
                                <div className="items-summary-row net">
                                    <span>ยอดสุทธิ</span>
                                    <span style={{fontSize: '1.1rem'}}>{summary.total.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="manual-actions pb-5">
                        <button className="btn-secondary" onClick={onHide}>ปิด</button>
                        <button className="btn-primary" onClick={handleSave} disabled={saving}>
                            {saving ? <Spinner as="span" animation="border" size="sm" /> : <i className="bi bi-save me-1"></i>} 
                            บันทึก
                        </button>
                    </div>
                </div>
            )}
          </div>
        )}

        {/* ================= PREVIEW TAB ================= */}
        {activeTab === 'preview' && (
          <div className="d-flex flex-column h-100">
            <div className="d-flex justify-content-between align-items-center p-3 bg-white border-bottom shadow-sm" style={{ zIndex: 10 }}>
                <div className="btn-group" role="group">
                    <button type="button" className={`btn btn-sm ${copyType === "ต้นฉบับ" ? "btn-primary" : "btn-outline-primary"}`} onClick={() => setCopyType("ต้นฉบับ")}>ต้นฉบับ</button>
                    <button type="button" className={`btn btn-sm ${copyType === "สำเนา" ? "btn-primary" : "btn-outline-primary"}`} onClick={() => setCopyType("สำเนา")}>สำเนา</button>
                </div>
                <Link to={`/registration-paper/${regisId}`} target="_blank">
                    <Button variant="success" size="sm"><i className="bi bi-printer-fill me-2"></i> พิมพ์ / PDF</Button>
                </Link>
            </div>
            
            <div className="flex-grow-1 overflow-auto p-4" style={{ backgroundColor: '#ffffff' }}>
               <div className="d-flex justify-content-center">
                   <div className="shadow-sm bg-white border" style={{ width: '210mm', minHeight: '297mm', transform: 'scale(1)', transformOrigin: 'top center' }}>
                      {regisId ? <RegistrationPaper propId={regisId} copyType={copyType} /> : <div className="text-center p-5">ไม่พบข้อมูล</div>}
                   </div>
               </div>
            </div>
          </div>
        )}
      </Offcanvas.Body>
    </Offcanvas>
  );
}