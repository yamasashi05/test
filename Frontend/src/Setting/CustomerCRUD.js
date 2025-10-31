import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Table, Button, Modal, Form, Row, Col, Spinner, InputGroup } from 'react-bootstrap';
import './CustomerCRUD.css';
import Swal from 'sweetalert2';
import axios from 'axios';

// -------------------------------
// Config & Helpers
// -------------------------------
const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:3000';
const api = axios.create({ baseURL: `${API_BASE}/api` });

api.interceptors.request.use((cfg) => {
  const t = localStorage.getItem('token');
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

const initialForm = {
  customer_code: '',
  nationality: '',
  tax_id: '',
  branch: '',
  entity_type: '',
  business_type: '',
  customer_group: '',
  prefix: '',
  name: '',
  surname: '',
  short_name: '',          // 👈 เพิ่มชื่อย่อ
  contact_name: '',
  address: '',
  subdistrict: '',
  district: '',
  province: '',
  country: '',
  zipcode: '',
  line_user_id: '',
  line_group_id: '',
};

const ENTITY_TYPES = ['บุคคลธรรมดา', 'นิติบุคคล', 'นิติบุคคลต่างประเทศ', 'อื่น ๆ'];
const BUSINESS_TYPES = ['บริษัทจำกัด','ห้างหุ้นส่วนจำกัด','บุคคลธรรมดา','อื่นๆ'];
const PREFIXES = ['นาย', 'นาง', 'นางสาว', 'คุณ', 'บริษัท', 'ห้างหุ้นส่วน', 'นาย/นาง/นส. (อื่นๆ)'];

const EMAIL_TYPES = ['primary', 'billing', 'contact', 'other'];
const isEmail = (s='') => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s).trim());

// -------------------------------
export default function CustomerCRUD() {
  const [customers, setCustomers] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [q, setQ] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [isEdit, setIsEdit] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [lineUsers, setLineUsers] = useState([]);
  const [lineGroups, setLineGroups] = useState([]);
  const [loadingLineRefs, setLoadingLineRefs] = useState(false);

  // สำหรับรองรับ rename customer_code อย่างปลอดภัย
  const [originalCode, setOriginalCode] = useState(null);
  const effectiveCode = useMemo(
    () => originalCode || form.customer_code,
    [originalCode, form.customer_code]
  );

  // อีเมลหลายรายการ (ใน Modal)
  const [emails, setEmails] = useState([]); // [{id?, email, type, is_primary, is_active, _local?:true}]
  const [loadingEmails, setLoadingEmails] = useState(false);

  // -------------------------------
  // Fetch customers
  // -------------------------------
  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/customers');
      setCustomers(res.data || []);
    } catch (err) {
      Swal.fire('โหลดข้อมูลผิดพลาด', err.response?.data?.error || err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchCustomers(); }, [fetchCustomers]);

  const fetchLineReferences = useCallback(async () => {
    setLoadingLineRefs(true);
    try {
      const [usersRes, groupsRes] = await Promise.all([
        api.get('/linkuser/line-users'),
        api.get('/linegroup/destinations'),
      ]);
      setLineUsers(Array.isArray(usersRes.data) ? usersRes.data : []);
      const groupItems = groupsRes.data?.items;
      setLineGroups(Array.isArray(groupItems) ? groupItems : []);
    } catch (err) {
      console.error('Failed to load LINE references', err);
      Swal.fire('โหลดข้อมูล LINE ไม่สำเร็จ', err.response?.data?.error || err.message, 'warning');
    } finally {
      setLoadingLineRefs(false);
    }
  }, []);

  useEffect(() => { fetchLineReferences(); }, [fetchLineReferences]);

  // -------------------------------
  // Client-side filter (รวม short_name)
  // -------------------------------
  useEffect(() => {
    const term = q.trim().toLowerCase();
    if (!term) return setFiltered(customers);
    setFiltered(
      customers.filter((c) =>
        [
          c.customer_code, c.short_name, c.name, c.surname, c.prefix, c.entity_type,
          c.tax_id, c.country, c.business_type, c.customer_group, c.primary_email,
          c.line_user_id, c.line_group_id
        ]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(term))
      )
    );
  }, [q, customers]);

  // -------------------------------
  // Modal open/close
  // -------------------------------
  const fetchEmails = async (code) => {
    const codeToUse = code || effectiveCode;
    if (!codeToUse) return;
    setLoadingEmails(true);
    try {
      const res = await api.get(`/customers/${encodeURIComponent(codeToUse)}/emails`);
      setEmails((res.data || []).map(e => ({
        ...e,
        is_primary: e.is_primary ? 1 : 0,
        is_active: e.is_active ? 1 : 0
      })));
    } catch (err) {
      Swal.fire('โหลดอีเมลไม่สำเร็จ', err.response?.data?.error || err.message, 'error');
    } finally {
      setLoadingEmails(false);
    }
  };

  const handleShowModal = (customer = null) => {
    if (customer) {
      setForm({ ...initialForm, ...customer });
      setOriginalCode(customer.customer_code);         // 👈 จำรหัสเดิมไว้
      setIsEdit(true);
      setShowModal(true);
      fetchEmails(customer.customer_code);
    } else {
      setForm(initialForm);
      setOriginalCode(null);
      setIsEdit(false);
      // ตั้งอีเมลเริ่มต้นเป็น 1 แถวว่างเพื่อให้กรอกตอนสร้าง (จะถูกส่งใน POST/emails[])
      setEmails([{ email: '', type: 'primary', is_primary: 1, is_active: 1, _local: true }]);
      setShowModal(true);
    }
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setForm(initialForm);
    setOriginalCode(null);
    setIsEdit(false);
    setIsSaving(false);
    setEmails([]);
  };

  // -------------------------------
  // Form change & validators
  // -------------------------------
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  };

  const isThaiZipValid = useMemo(() => !form.zipcode || /^\d{5}$/.test(form.zipcode), [form.zipcode]);
  const isThaiTaxIdValid = useMemo(() => !form.tax_id || /^\d{13}$/.test(form.tax_id), [form.tax_id]);
  const isShortNameOk = useMemo(() => !form.short_name || String(form.short_name).length <= 100, [form.short_name]);

  const basicRequiredOk = useMemo(() => {
    const must = ['customer_code', 'name', 'entity_type'];
    return must.every((k) => String(form[k] || '').trim().length > 0);
  }, [form]);

  // -------------------------------
  // Emails UI handlers
  // -------------------------------
  const addEmailRow = () => {
    setEmails(prev => [...prev, { email: '', type: 'other', is_primary: 0, is_active: 1, _local: !isEdit }]);
  };

  const updateEmailRow = (idx, patch) => {
    setEmails(prev => prev.map((r, i) => i === idx ? { ...r, ...patch } : r));
  };

  const setPrimaryRow = (idx) => {
    setEmails(prev => prev.map((r, i) => ({ ...r, is_primary: i === idx ? 1 : 0 })));
  };

  const removeEmailRowLocal = (idx) => {
    setEmails(prev => prev.filter((_, i) => i !== idx));
  };

  const saveEmailRow = async (idx) => {
    const row = emails[idx];
    if (!row?.email || !isEmail(row.email)) {
      return Swal.fire('อีเมลไม่ถูกต้อง', 'กรุณากรอกอีเมลให้ถูกต้องก่อนบันทึก', 'warning');
    }
    try {
      if (isEdit) {
        // มี id → PUT, ไม่มี id → POST (ใช้ effectiveCode ช่วงแก้ไข)
        if (row.id) {
          await api.put(`/customers/${encodeURIComponent(effectiveCode)}/emails/${row.id}`, {
            email: row.email,
            type: row.type,
            is_primary: row.is_primary ? 1 : 0,
            is_active: row.is_active ? 1 : 0
          });
        } else {
          const res = await api.post(`/customers/${encodeURIComponent(effectiveCode)}/emails`, {
            email: row.email,
            type: row.type || 'other',
            is_primary: row.is_primary ? 1 : 0,
            is_active: row.is_active ? 1 : 0
          });
          updateEmailRow(idx, { id: res.data?.id, _local: false });
        }
        if (row.is_primary) await fetchEmails(effectiveCode);
        Swal.fire('บันทึกอีเมลสำเร็จ', '', 'success');
      } else {
        // โหมดสร้างใหม่ ยังไม่ยิง API แยก
        updateEmailRow(idx, { email: row.email, type: row.type || 'other' });
        Swal.fire('ตั้งค่าสำเร็จ (จะบันทึกตอนสร้างลูกค้า)', '', 'success');
      }
    } catch (err) {
      const msg = err.response?.status === 409
  ? 'อีเมลนี้ถูกใช้กับลูกค้ารายนี้อยู่แล้ว'
  : (err.response?.data?.details || err.response?.data?.error || err.message);

      Swal.fire('บันทึกอีเมลไม่สำเร็จ', msg, 'error');
    }
  };

  const deleteEmailRow = async (idx) => {
    const row = emails[idx];
    if (!isEdit || !row.id) {
      removeEmailRowLocal(idx);
      return;
    }
    const cf = await Swal.fire({
      title: 'ลบอีเมล?',
      text: row.email,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ลบ',
      cancelButtonText: 'ยกเลิก'
    });
    if (!cf.isConfirmed) return;

    try {
      await api.delete(`/customers/${encodeURIComponent(effectiveCode)}/emails/${row.id}`);
      removeEmailRowLocal(idx);
      Swal.fire('ลบอีเมลสำเร็จ', '', 'success');
    } catch (err) {
      Swal.fire('ลบอีเมลไม่สำเร็จ', err.response?.data?.error || err.message, 'error');
    }
  };

  // -------------------------------
  // Save (create/update)
  // -------------------------------
  const handleSave = async () => {
    if (!basicRequiredOk) {
      return Swal.fire('กรอกข้อมูลไม่ครบ', 'กรุณาระบุ: รหัสลูกค้า, ชื่อ, ประเภทบุคคล', 'warning');
    }
    if (!isThaiZipValid) {
      return Swal.fire('รหัสไปรษณีย์ไม่ถูกต้อง', 'ต้องมี 5 หลัก (ไทย)', 'warning');
    }
    if (!isThaiTaxIdValid) {
      return Swal.fire('เลขผู้เสียภาษีไม่ถูกต้อง', 'ต้องมี 13 หลัก (ไทย)', 'warning');
    }
    if (!isShortNameOk) {
      return Swal.fire('ชื่อย่อยาวเกินไป', 'กำหนดได้ไม่เกิน 100 ตัวอักษร', 'warning');
    }

    // ถ้าเป็นโหมดสร้างใหม่ ตรวจอีเมลทั้งหมดก่อนส่ง
    if (!isEdit) {
      for (const e of emails) {
        if (e.email && !isEmail(e.email)) {
          return Swal.fire('อีเมลไม่ถูกต้อง', `ตรวจสอบอีเมล: ${e.email || '(ว่าง)'}`, 'warning');
        }
      }
      const hasAnyEmail = emails.some(e => (e.email || '').trim() !== '');
      if (hasAnyEmail) {
        const primaryCount = emails.filter(e => e.is_primary && (e.email || '').trim() !== '').length;
        if (primaryCount === 0) {
          const idx = emails.findIndex(e => (e.email || '').trim() !== '');
          if (idx >= 0) setPrimaryRow(idx);
        }
      }
    }

    setIsSaving(true);
    try {
      if (isEdit) {
        // อัปเดตโดยอิง originalCode; body สามารถมี customer_code ใหม่ (rename)
        await api.put(`/customers/${encodeURIComponent(originalCode)}`, form);

        // ถ้ารหัสเปลี่ยน ให้ sync state ภายใน modal (ไม่จำเป็นต้องค้าง modal)
        if (form.customer_code !== originalCode) {
          setOriginalCode(form.customer_code);
          await fetchEmails(form.customer_code);
        }
        Swal.fire('อัปเดตสำเร็จ', '', 'success');
      } else {
        // สร้างใหม่ + ส่ง emails[] ไปกับ POST /customers
        const payload = { ...form };
        const packedEmails = emails
          .filter(e => (e.email || '').trim() !== '')
          .map(e => ({
            email: e.email.trim(),
            type: e.type || 'other',
            is_primary: e.is_primary ? 1 : 0,
            is_active: e.is_active ? 1 : 0
          }));
        if (packedEmails.length > 0) payload.emails = packedEmails;

        await api.post('/customers', payload);
        Swal.fire('เพิ่มลูกค้าสำเร็จ', '', 'success');
      }
      handleCloseModal();
      fetchCustomers();
    } catch (err) {
      const msg = err.response?.data?.details || err.response?.data?.error || err.message;
      Swal.fire('เกิดข้อผิดพลาด', msg, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // -------------------------------
  // Render
  // -------------------------------
  return (
    <div className="customerCrud">

      <div className="customerCrud-header surface shadow-sm">
        <div className="title-side">
          <h4 className="title m-0">รายชื่อลูกค้า</h4>
          <div className="subtitle text-muted">จัดการลูกค้า ค้นหา แก้ไข และเพิ่มข้อมูลอย่างรวดเร็ว</div>
        </div>
        <div className="tools d-flex align-items-center gap-2">
          <InputGroup className="customerCrud-search">
            <Form.Control
              className="rounded-pill px-3"
              placeholder="ค้นหา: รหัส/ชื่อย่อ/ชื่อ/ภาษี/ประเทศ/อีเมลหลัก..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </InputGroup>
          <Button className="rounded-pill shadow-sm" size="sm" variant="primary" onClick={() => handleShowModal()}>
            + เพิ่มลูกค้า
          </Button>
        </div>
      </div>

      <div className="surface shadow-sm p-0">
      <Table striped hover responsive size="sm" className="mb-0 align-middle">
        <thead>
          <tr>
            <th style={{whiteSpace:'nowrap'}}>รหัสลูกค้า</th>
            <th style={{whiteSpace:'nowrap'}}>ชื่อย่อ</th>{/* 👈 เพิ่มคอลัมน์ */}
            <th>ชื่อ</th>
            <th>ประเภท</th>
            <th>กลุ่ม</th>
            <th>เลขผู้เสียภาษี</th>
            <th>อีเมลหลัก</th>
            <th>ประเทศ</th>
            <th style={{width:180}}></th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr>
              <td colSpan={9} className="text-center">
                <Spinner animation="border" size="sm" /> กำลังโหลด...
              </td>
            </tr>
          ) : (filtered.length === 0 ? (
            <tr><td colSpan={9} className="text-center">ไม่มีข้อมูล</td></tr>
          ) : filtered.map((c) => (
            <tr key={c.customer_code}>
              <td>{c.customer_code}</td>
              <td>{c.short_name || '-'}</td>
              <td>{[c.prefix, c.name, c.surname].filter(Boolean).join(' ')}</td>
              <td>{[c.entity_type, c.business_type].filter(Boolean).join(' / ')}</td>
              <td>{c.customer_group || '-'}</td>
              <td>{c.tax_id}</td>
              <td>{c.primary_email || '-'}</td>
              <td>{c.country}</td>
              <td className="text-center">
                <Button size="sm" variant="warning" onClick={() => handleShowModal(c)}>แก้ไข</Button>{' '}
                <Button size="sm" variant="danger" onClick={() => {
                  Swal.fire({
                    title: 'ลบลูกค้า?',
                    text: 'ถ้ามีข้อมูลอ้างอิง อาจลบไม่ได้',
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'ลบ',
                    cancelButtonText: 'ยกเลิก',
                  }).then(async (r) => {
                    if (!r.isConfirmed) return;
                    try {
                      await api.delete(`/customers/${encodeURIComponent(c.customer_code)}`);
                      Swal.fire('ลบสำเร็จ', '', 'success');
                      fetchCustomers();
                    } catch (err) {
                      const msg = err.response?.status === 409
                        ? 'ลบไม่ได้เนื่องจากมีเอกสารอ้างอิงถึงลูกค้ารายนี้'
                        : (err.response?.data?.error || err.message);
                      Swal.fire('ลบไม่สำเร็จ', msg, 'error');
                    }
                  });
                }}>ลบ</Button>
              </td>
            </tr>
          )))}
        </tbody>
      </Table>
      </div>

      {/* Modal Customer + Emails */}
      <Modal show={showModal} onHide={handleCloseModal} size="lg" backdrop="static" className="customerCrud-modal">
        <Modal.Header closeButton>
          <Modal.Title>{isEdit ? 'แก้ไขลูกค้า' : 'เพิ่มลูกค้า'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form autoComplete="off" onSubmit={(e)=>{e.preventDefault(); handleSave();}}>
            {/* Customer fields */}
            <Row>
              <Col md={4}>
                <Form.Group className="mb-2">
                  <Form.Label>รหัสลูกค้า *</Form.Label>
                  <Form.Control
                    value={form.customer_code}
                    name="customer_code"
                    onChange={handleChange}
                    placeholder="เช่น CUS0001"
                  />
                  {isEdit && (
                    <div className="text-muted" style={{fontSize:12}}>
                      หากเปลี่ยนรหัส ระบบจะย้ายข้อมูลเมื่อกด “อัปเดต”
                    </div>
                  )}
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-2">
                  <Form.Label>คำนำหน้า</Form.Label>
                  <Form.Select name="prefix" value={form.prefix} onChange={handleChange}>
                    <option value="">— เลือก —</option>
                    {PREFIXES.map(p => <option key={p} value={p}>{p}</option>)}
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-2">
                  <Form.Label>สัญชาติ / Nationality</Form.Label>
                  <Form.Control
                    name="nationality"
                    value={form.nationality}
                    onChange={handleChange}
                    placeholder="เช่น Thai"
                  />
                </Form.Group>
              </Col>
            </Row>

            <Row>
              <Col md={4}>
                <Form.Group className="mb-2">
                  <Form.Label>ชื่อ *</Form.Label>
                  <Form.Control name="name" value={form.name} onChange={handleChange}/>
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-2">
                  <Form.Label>นามสกุล</Form.Label>
                  <Form.Control name="surname" value={form.surname} onChange={handleChange}/>
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-2">
                  <Form.Label>ชื่อย่อ (Short name)</Form.Label>
                  <Form.Control
                    name="short_name"
                    value={form.short_name}
                    onChange={handleChange}
                    isInvalid={!isShortNameOk}
                    placeholder="เช่น TTL, OAA, BR"
                  />
                  <Form.Control.Feedback type="invalid">สูงสุด 100 ตัวอักษร</Form.Control.Feedback>
                </Form.Group>
              </Col>
            </Row>

            <Row>
              <Col md={4}>
                <Form.Group className="mb-2">
                  <Form.Label>ชื่อผู้ติดต่อ</Form.Label>
                  <Form.Control name="contact_name" value={form.contact_name} onChange={handleChange}/>
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-2">
                  <Form.Label>เลขผู้เสียภาษี</Form.Label>
                  <Form.Control
                    name="tax_id"
                    value={form.tax_id}
                    onChange={handleChange}
                    isInvalid={!isThaiTaxIdValid}
                    placeholder="13 หลัก (ไทย)"
                  />
                  <Form.Control.Feedback type="invalid">ต้องมี 13 หลัก</Form.Control.Feedback>
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-2">
                  <Form.Label>สาขา</Form.Label>
                  <Form.Control name="branch" value={form.branch} onChange={handleChange} placeholder="เช่น 00000"/>
                </Form.Group>
              </Col>
            </Row>

            <Row>
              <Col md={6}>
                <Form.Group className="mb-2">
                  <Form.Label>LINE ผู้ติดต่อ</Form.Label>
                  <Form.Select
                    name="line_user_id"
                    value={form.line_user_id || ''}
                    onChange={handleChange}
                    disabled={loadingLineRefs && lineUsers.length === 0}
                  >
                    <option value="">{loadingLineRefs && lineUsers.length === 0 ? 'กำลังโหลด…' : '— ไม่เชื่อมต่อ —'}</option>
                    {lineUsers.map((u) => {
                      const nameParts = [u.display_name, u.company_name].filter(Boolean).join(' • ');
                      const label = nameParts ? `${nameParts} — ${u.user_id}` : u.user_id;
                      return (
                        <option key={u.user_id} value={u.user_id}>
                          {label}
                        </option>
                      );
                    })}
                  </Form.Select>
                  <Form.Text muted>เลือกเพื่อผูกลูกค้ากับบัญชี LINE ส่วนตัว</Form.Text>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-2">
                  <Form.Label>LINE กลุ่ม</Form.Label>
                  <Form.Select
                    name="line_group_id"
                    value={form.line_group_id || ''}
                    onChange={handleChange}
                    disabled={loadingLineRefs && lineGroups.length === 0}
                  >
                    <option value="">{loadingLineRefs && lineGroups.length === 0 ? 'กำลังโหลด…' : '— ไม่กำหนด —'}</option>
                    {lineGroups.map((g) => {
                      const label = g.label ? `${g.label} — ${g.id}` : g.id;
                      return (
                        <option key={g.id} value={g.id}>
                          {label}
                        </option>
                      );
                    })}
                  </Form.Select>
                  <Form.Text muted>เลือกกลุ่ม LINE สำหรับส่งการแจ้งเตือนสัญญา</Form.Text>
                </Form.Group>
              </Col>
            </Row>

            <Row>
              <Col md={3}>
                <Form.Group className="mb-2">
                  <Form.Label>ประเภทบุคคล *</Form.Label>
                  <Form.Select name="entity_type" value={form.entity_type} onChange={handleChange}>
                    <option value="">— เลือก —</option>
                    {ENTITY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group className="mb-2">
                  <Form.Label>ประเภทธุรกิจ</Form.Label>
                  <Form.Select name="business_type" value={form.business_type} onChange={handleChange}>
                    <option value="">— เลือก —</option>
                    {BUSINESS_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-2">
                  <Form.Label>ที่อยู่</Form.Label>
                  <Form.Control name="address" value={form.address} onChange={handleChange}/>
                </Form.Group>
              </Col>
            </Row>

            <Row>
              <Col md={4}>
                <Form.Group className="mb-2">
                  <Form.Label>กลุ่มลูกค้า</Form.Label>
                  <Form.Control
                    name="customer_group"
                    value={form.customer_group}
                    onChange={handleChange}
                    placeholder="เช่น VIP / Franchise"
                  />
                </Form.Group>
              </Col>
            </Row>

            <Row>
              <Col md={3}>
                <Form.Group className="mb-2">
                  <Form.Label>แขวง/ตำบล</Form.Label>
                  <Form.Control name="subdistrict" value={form.subdistrict} onChange={handleChange}/>
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group className="mb-2">
                  <Form.Label>เขต/อำเภอ</Form.Label>
                  <Form.Control name="district" value={form.district} onChange={handleChange}/>
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group className="mb-2">
                  <Form.Label>จังหวัด</Form.Label>
                  <Form.Control name="province" value={form.province} onChange={handleChange}/>
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group className="mb-2">
                  <Form.Label>ประเทศ</Form.Label>
                  <Form.Control name="country" value={form.country} onChange={handleChange} placeholder="เช่น ไทย / Thailand"/>
                </Form.Group>
              </Col>
            </Row>

            <Row>
              <Col md={3}>
                <Form.Group className="mb-2">
                  <Form.Label>รหัสไปรษณีย์</Form.Label>
                  <Form.Control
                    name="zipcode"
                    value={form.zipcode}
                    onChange={handleChange}
                    isInvalid={!isThaiZipValid}
                    placeholder="5 หลัก"
                  />
                  <Form.Control.Feedback type="invalid">ต้องมี 5 หลัก</Form.Control.Feedback>
                </Form.Group>
              </Col>
            </Row>

            {/* Email list manager */}
            <hr className="my-3" />
            <div className="d-flex align-items-center gap-2 mb-2">
              <h6 className="m-0">อีเมลลูกค้า (หลายรายการ)</h6>
              {isEdit && loadingEmails && <Spinner animation="border" size="sm" />}
              <div className="ms-auto">
                <Button size="sm" variant="outline-primary" className="rounded-pill" onClick={addEmailRow}>+ เพิ่มอีเมล</Button>
              </div>
            </div>

            <div className="surface soft p-0">
            <Table striped hover responsive size="sm" className="mb-0 align-middle">
              <thead>
                <tr>
                  <th style={{minWidth: 220}}>อีเมล</th>
                  <th style={{minWidth: 120}}>ประเภท</th>
                  <th style={{minWidth: 80}}>หลัก</th>
                  <th style={{minWidth: 100}}>ใช้งาน</th>
                  <th style={{width: 170}}></th>
                </tr>
              </thead>
              <tbody>
                {emails.length === 0 ? (
                  <tr><td colSpan={5} className="text-center">ยังไม่มีอีเมล</td></tr>
                ) : emails.map((row, idx) => (
                  <tr key={row.id ?? `local-${idx}`}>
                    <td>
                      <Form.Control
                        value={row.email || ''}
                        onChange={(e)=>updateEmailRow(idx, { email: e.target.value })}
                        isInvalid={row.email && !isEmail(row.email)}
                        placeholder="example@domain.com"
                      />
                    </td>
                    <td>
                      <Form.Select
                        value={row.type || 'other'}
                        onChange={(e)=>updateEmailRow(idx, { type: e.target.value })}
                      >
                        {EMAIL_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                      </Form.Select>
                    </td>
                    <td className="text-center">
                      <Form.Check
                        type="radio"
                        name="primaryEmail"
                        checked={!!row.is_primary}
                        onChange={()=>setPrimaryRow(idx)}
                        title="ตั้งเป็นอีเมลหลัก"
                      />
                    </td>
                    <td className="text-center">
                      <Form.Check
                        type="switch"
                        checked={!!row.is_active}
                        onChange={(e)=>updateEmailRow(idx, { is_active: e.target.checked ? 1 : 0 })}
                        title="เปิด/ปิดการใช้งาน"
                      />
                    </td>
                    <td className="text-center">
                      {isEdit ? (
                        <>
                          <Button size="sm" variant="success" className="me-2 rounded-pill" onClick={()=>saveEmailRow(idx)}>บันทึก</Button>
                          <Button size="sm" variant="outline-danger" className="rounded-pill" onClick={()=>deleteEmailRow(idx)}>ลบ</Button>
                        </>
                      ) : (
                        <>
                          <Button size="sm" variant="outline-secondary" className="me-2 rounded-pill" onClick={()=>saveEmailRow(idx)}>ตรวจสอบ</Button>
                          <Button size="sm" variant="outline-danger" className="rounded-pill" onClick={()=>deleteEmailRow(idx)}>ลบ</Button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
            </div>
            <div className="text-muted" style={{fontSize:12}}>
              * เลือก “หลัก” ได้ครั้งละ 1 รายการ หากมีหลายรายการ ระบบฝั่งฐานข้อมูลจะคงไว้เพียงรายการเดียวเป็นหลัก
            </div>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button className="rounded-pill" variant="success" onClick={handleSave} disabled={isSaving}>
            {isSaving ? <Spinner animation="border" size="sm" className="me-2" /> : null}
            {isEdit ? 'อัปเดต' : 'บันทึก'}
          </Button>
          <Button className="rounded-pill" variant="secondary" onClick={handleCloseModal} disabled={isSaving}>ยกเลิก</Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}
