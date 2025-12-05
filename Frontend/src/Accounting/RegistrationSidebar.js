import React, { useState, useEffect, useMemo } from "react";
import { Offcanvas, Nav, Button, Spinner } from "react-bootstrap";
import { Link } from "react-router-dom";
import axios from "axios";
import Swal from "sweetalert2";
import RegistrationPaper from "./RegistrationPaper";

import "./RegistrationSidebar.css";

const MIN_SIDEBAR_WIDTH = 480;
const MAX_SIDEBAR_WIDTH = 1600;

const isVatLocked = (productCode = "") =>
  String(productCode || "")
    .toUpperCase()
    .startsWith("G3");

// ===== Helper ประกอบที่อยู่ลูกค้า ให้ครบทุกส่วน =====
const buildCustomerAddress = (cust = {}) =>
  [
    cust.address || "",
    cust.subdistrict ? `แขวง/ตำบล ${cust.subdistrict}` : "",
    cust.district ? `เขต/อำเภอ ${cust.district}` : "",
    cust.province ? `จังหวัด ${cust.province}` : "",
    cust.zipcode || "",
  ]
    .filter(Boolean)
    .join(" ");

const buildAddressFromRegisRow = (row = {}) =>
  [
    row.address || row.customer_address || "",
    row.subdistrict ? `แขวง/ตำบล ${row.subdistrict}` : "",
    row.district ? `เขต/อำเภอ ${row.district}` : "",
    row.province ? `จังหวัด ${row.province}` : "",
    row.zipcode || "",
  ]
    .filter(Boolean)
    .join(" ");

const normalizeLineItem = (item = {}) => {
  const rawVat = item.item_vat_percent;
  const parsedVat = Number(rawVat);
  const locked = isVatLocked(item.product_code);
  const defaultVat = locked ? null : 7;

  const vatPercent =
    rawVat === null || rawVat === ""
      ? null
      : rawVat === undefined
      ? defaultVat
      : Number.isFinite(parsedVat)
      ? parsedVat
      : defaultVat;

  // 🟦 Helper สำหรับตรวจว่าเป็น description-only ไหม
  const descValues = [
    "DESCRIPTION",
    "DESC",
    "description",
    true,
    "true",
    1,
    "1",
  ];

  const isDesc =
    descValues.includes(item.is_description_only) ||
    descValues.includes(item.item_type);

  return {
    id: item.id || null,
    product_code: item.product_code || "",
    description: item.description || "",
    quantity: Number(item.quantity || 1),
    unit_price: Number(item.amount ?? item.unit_price ?? 0),
    item_discount: Number(item.item_discount || 0),
    item_wht_mode: item.item_wht_mode || "none",
    item_wht_value: Number(item.item_wht_value || 0),
    item_vat_percent: vatPercent,
    remark: item.remark || "",

    // ⭐ ใช้ค่าที่ตรวจแล้ว ง่าย สะอาด ใช้งานได้ทุกแบบ
    is_description_only: isDesc,
  };
};

export default function RegistrationSidebar({
  show,
  onHide,
  regisId,
  entry,
  defaultTab = "edit",
  onUpdate,
  onSaved,
}) {
  // ---------------- Sidebar Config ----------------
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    if (typeof window !== "undefined") {
      return Math.min(window.innerWidth * 0.9, 1400);
    }
    return 1100;
  });

  const [activeTab, setActiveTab] = useState(defaultTab);
  const [copyType, setCopyType] = useState("ต้นฉบับ");
  const [isResizing, setIsResizing] = useState(false);

  const [showDesc, setShowDesc] = useState(false);
  const [descText, setDescText] = useState("");

  // ---------------- States ----------------
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [linkingCompany, setLinkingCompany] = useState(false);

  const [companies, setCompanies] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [itemCatalog, setItemCatalog] = useState([]);
  const [users, setUsers] = useState([]);

  // ---------------- Form Data ----------------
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
    prepared: "",
  });

  const [lineItems, setLineItems] = useState([]);
  const [billDiscount, setBillDiscount] = useState(0);

  const apiBase = (process.env.REACT_APP_API_URL || "").replace(/\/$/, "");
  const token = localStorage.getItem("token") || "";

  useEffect(() => {
    const fetchUsers = async () => {
      if (!apiBase) return;

      try {
        const res = await axios.get(`${apiBase}/api/users`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });

        const payload = res.data;
        const list = Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload)
          ? payload
          : [];

        setUsers(list);
      } catch (err) {
        console.error("Failed to load users in sidebar", err);
        setUsers([]);
      }
    };

    fetchUsers();
  }, [apiBase, token]);

  const fillFormFromEntry = (e) => {
    if (!e || !e.form) return;

    setFormData({
      regis_type: e.type?.id || "",
      orderNo: e.form.orderNo,
      smeCompanyId: e.form.smeCompanyId,
      customerId: e.form.customerId,
      customerName: e.form.customer,
      customerTaxId: e.form.customerTaxId,
      customerAddress: e.form.customerAddress,
      purpose: e.form.purpose,
      dueDate: e.form.dueDate,
      prepared: e.form.createdByName || "",
    });

    setBillDiscount(e.summary?.billDiscount || 0);

    if (e.items?.length > 0) {
      setLineItems(
        e.items.map((it) =>
          normalizeLineItem({
            ...it,
            unit_price: it.amount ?? it.unit_price,
          })
        )
      );
    }
  };

  const fetchCustomers = async () => {
    try {
      const res = await axios.get(`${apiBase}/api/regis/customers`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const list = res.data.data || [];
      setCustomers(list);
    } catch (err) {
      console.error("Failed to load customers in sidebar", err);
    }
  };

  const fetchItemCatalog = async () => {
    if (!apiBase) return;
    try {
      const res = await axios.get(`${apiBase}/api/chart-of-accounts-sub`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const list = Array.isArray(res.data?.data)
        ? res.data.data
        : Array.isArray(res.data)
        ? res.data
        : [];
      const normalized = list
        .map((row) => ({
          code:
            row.product_code ||
            row.code ||
            row.sub_account_id ||
            row.sub_account_code ||
            "",
          name:
            row.description ||
            row.product_name ||
            row.product_label ||
            row.name ||
            "",
          default_price:
            Number(
              row.amount ||
                row.unit_price ||
                row.price ||
                row.default_price ||
                0
            ) || 0,
          price:
            Number(
              row.amount ||
                row.unit_price ||
                row.price ||
                row.default_price ||
                0
            ) || 0,
        }))
        .filter((r) => r.code || r.name);

      setItemCatalog(normalized);
    } catch (err) {
      console.error("Failed to load item catalog", err);
    }
  };

  const fetchCompanies = async () => {
    try {
      const res = await axios.get(`${apiBase}/api/regis/sme-companies`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      setCompanies(res.data.data || []);
    } catch (err) {
      console.error("Failed to fetch companies", err);
    }
  };

  useEffect(() => {
    if (show) {
      fetchCustomers();
      fetchCompanies();
      fetchItemCatalog();
    }

    if (show && entry) {
      setActiveTab(defaultTab);
      fillFormFromEntry(entry);
    }

    if (show && regisId) {
      fetchRegisData(regisId);
    }
  }, [show, regisId, entry, defaultTab]);

  const fetchRegisData = async (id) => {
    setLoading(true);
    try {
      if (companies.length === 0) await fetchCompanies();

      const res = await axios.get(`${apiBase}/api/regis/${id}/form`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      const data = res.data.data || {};
      const order = data.order || data.regis || {};
      const items = data.items || data.regis_items || [];

      const fullAddress = buildAddressFromRegisRow(order);

      setFormData({
        regis_type: order.regis_type || "",
        orderNo: order.regis_order_id || order.order_no || "",
        smeCompanyId: order.sme_company_id || "",
        customerId: order.customer_id || "",
        customerName: order.customer_name || "",
        customerTaxId: order.tax_id || order.customer_tax_id || "",
        customerAddress: fullAddress,
        purpose: order.project_name || order.purpose || "",
        dueDate: (order.date_finish || "").slice(0, 10),
        prepared: order.prepared_by || order.prepared_by_name || "",
      });

      setBillDiscount(Number(order.discount || 0));

      if (items.length > 0) {
        setLineItems(
          items.map((item) =>
            normalizeLineItem({
              ...item,
              description: item.description || item.product_label || "",
              unit_price: item.amount ?? item.unit_price,
            })
          )
        );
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

  const summary = useMemo(() => {
    let subtotal = 0;
    let vatAmount = 0;
    let whtAmount = 0;

    lineItems.forEach((item) => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unit_price) || 0;
      const discount = Number(item.item_discount) || 0;
      const lineTotal = qty * price - discount;

      subtotal += lineTotal;
      vatAmount += lineTotal * (Number(item.item_vat_percent) / 100);

      if (item.item_wht_mode === "percent") {
        whtAmount += lineTotal * (Number(item.item_wht_value) / 100);
      } else if (item.item_wht_mode === "amount") {
        whtAmount += Number(item.item_wht_value);
      }
    });

    const afterBillDisc = subtotal - billDiscount;
    const total = afterBillDisc + vatAmount - whtAmount;

    return { subtotal, vatAmount, whtAmount, total, afterBillDisc };
  }, [lineItems, billDiscount]);

  const handleItemChange = (index, field, value) => {
    if (lineItems[index]?.is_description_only && field !== "description") {
      return;
    }

    const newItems = [...lineItems];
    let nextVal = value;

    if (field === "item_vat_percent") {
      nextVal = value === "" ? null : Number(value);
    }

    newItems[index][field] = nextVal;

    if (field === "product_code") {
      const product = itemCatalog.find((p) => p.code === value);
      if (product) {
        newItems[index].description = product.name;
        newItems[index].unit_price =
          product.default_price || product.price || 0;
      }

      if (isVatLocked(value) && newItems[index].item_vat_percent !== null) {
        newItems[index].item_vat_percent = null;
      }
    }

    if (!newItems[index].is_description_only) {
      newItems[index] = normalizeLineItem(newItems[index]);
    }
    setLineItems(newItems);
  };

  const handleAddItem = () => {
    setLineItems([
      ...lineItems,
      normalizeLineItem({
        id: null,
        product_code: "",
        description: "",
        quantity: 1,
        unit_price: 0,
        item_discount: 0,
        item_wht_mode: "none",
        item_wht_value: 0,
        item_vat_percent: undefined,
        remark: "",
        is_description_only: false,
      }),
    ]);
  };

  // ✅ ฟังก์ชันใหม่: เพิ่มแถวรายละเอียดอย่างเดียวต่อท้ายรายการ
  const handleAddDescriptionOnly = () => {
    setLineItems([
      ...lineItems,
      {
        id: null,
        product_code: "",
        description: "", // เริ่มต้นเป็นค่าว่าง
        quantity: 1, // ใส่ค่า Default เพื่อกัน Error ตอนคำนวณ (แต่ไม่โชว์)
        unit_price: 0,
        item_discount: 0,
        item_wht_mode: "none",
        item_wht_value: 0,
        item_vat_percent: null,
        remark: "",
        is_description_only: true, // ⭐ Key สำคัญ
      },
    ]);
  };

  const handleRemoveItem = (index) => {
    if (lineItems.length === 1) return;
    setLineItems(lineItems.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    setSaving(true);

    try {
      const payload = {
        sme_company_id: formData.smeCompanyId
          ? Number(formData.smeCompanyId)
          : null,
        customer_id: formData.customerId ? Number(formData.customerId) : null,
        project_name: formData.purpose || null,
        date_finish: formData.dueDate || null,
        prepared_by: formData.prepared || null,
        subtotal: Number(summary.subtotal.toFixed(2)),
        discount: Number(billDiscount.toFixed(2)),
        vat: Number(summary.vatAmount.toFixed(2)),
        wht: Number(summary.whtAmount.toFixed(2)),
        total: Number(summary.total.toFixed(2)),

        items: lineItems.map((it) => ({
          id: it.id || null,
          product_code: it.product_code,
          description: it.description,
          quantity: Number(it.quantity),
          amount: Number(it.unit_price),
          item_discount: Number(it.item_discount),
          item_wht_mode: it.item_wht_mode || "none",
          item_wht_value: Number(it.item_wht_value),
          item_vat_percent:
            it.item_vat_percent === null || it.item_vat_percent === ""
              ? null
              : Number(it.item_vat_percent),
          remark: it.remark || "",

          // ⭐⭐ เปลี่ยนจาก 0/1 เป็นข้อความ
          is_description_only: it.is_description_only
            ? "DESCRIPTION"
            : "NORMAL",
        })),
      };

      await axios.put(`${apiBase}/api/regis/${regisId}`, payload, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      Swal.fire({
        icon: "success",
        title: "บันทึกสำเร็จ",
        showConfirmButton: false,
        timer: 1500,
      });

      await fetchRegisData(regisId);

      if (typeof onSaved === "function") {
        onSaved();
      }
    } catch (err) {
      Swal.fire(
        "บันทึกไม่สำเร็จ",
        err.response?.data?.message || err.message,
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if (!isResizing) return;
    const handleMouseMove = (e) => {
      const newWidth = window.innerWidth - e.clientX;
      if (newWidth > MIN_SIDEBAR_WIDTH && newWidth < MAX_SIDEBAR_WIDTH) {
        setSidebarWidth(newWidth);
      }
    };
    const handleMouseUp = () => setIsResizing(false);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isResizing]);

  return (
    <Offcanvas
      show={show}
      onHide={onHide}
      placement="end"
      backdrop={true}
      scroll={true}
      style={{
        width: sidebarWidth,
        borderTopLeftRadius: "1rem",
        borderBottomLeftRadius: "1rem",
        boxShadow: "-5px 0 30px rgba(0,0,0,0.15)",
      }}
    >
      {/* Resize Handle */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: "10px",
          cursor: "ew-resize",
          zIndex: 1050,
        }}
        onMouseDown={(e) => {
          e.preventDefault();
          setIsResizing(true);
        }}
      />

      {/* Header */}
      <Offcanvas.Header
        closeButton
        className="manual-header border-bottom px-4 py-3 bg-white"
      >
        <Offcanvas.Title className="d-flex align-items-center gap-2 w-100">
          <span className="manual-title">
            {activeTab === "edit" ? "แก้ไขข้อมูล" : "ตัวอย่างเอกสาร"}
          </span>
          <span className="manual-chip">{formData.orderNo || regisId}</span>
        </Offcanvas.Title>
      </Offcanvas.Header>

      {/* Tabs */}
      <div className="px-4 bg-white border-bottom">
        <Nav
          variant="tabs"
          activeKey={activeTab}
          onSelect={(k) => setActiveTab(k)}
          className="border-bottom-0"
        >
          <Nav.Item>
            <Nav.Link eventKey="edit" className="px-3 py-2 fw-semibold">
              กรอกข้อมูล
            </Nav.Link>
          </Nav.Item>
          <Nav.Item>
            <Nav.Link eventKey="preview" className="px-3 py-2 fw-semibold">
              ดูเอกสาร / พิมพ์
            </Nav.Link>
          </Nav.Item>
        </Nav>
      </div>

      {/* Body */}
      <Offcanvas.Body className="bg-light p-0 d-flex flex-column">
        {/* --------------------- EDIT TAB --------------------- */}
        {activeTab === "edit" && (
          <div className="p-4 h-100 overflow-auto">
            {loading ? (
              <div className="text-center py-5 mt-5">
                <Spinner animation="border" variant="primary" />
                <p className="mt-2 text-muted">กำลังโหลดข้อมูล...</p>
              </div>
            ) : (
              <div className="container-fluid px-0 pb-5">
                {/* -------- ข้อมูลคำขอ / โปรเจ็ค -------- */}
                <div className="manual-panel mb-4">
                  <div className="manual-header">
                    <span className="manual-title" style={{ fontSize: "16px" }}>
                      ข้อมูลคำขอ / โปรเจ็ค
                    </span>
                  </div>

                  <div className="manual-grid">
                    {/* SME */}
                    <div className="manual-field">
                      <label className="manual-label">บริษัท SME</label>
                      <div className="d-flex gap-2">
                        <select
                          className="manual-select w-100"
                          value={formData.smeCompanyId}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              smeCompanyId: e.target.value,
                            })
                          }
                        >
                          <option value="">-- เลือกบริษัท --</option>
                          {companies.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.company_name}
                            </option>
                          ))}
                        </select>

                        <button
                          className="btn btn-outline-primary btn-sm"
                          onClick={async () => {
                            if (!formData.smeCompanyId)
                              return Swal.fire(
                                "แจ้งเตือน",
                                "กรุณาเลือกบริษัท SME ก่อน",
                                "warning"
                              );

                            setLinkingCompany(true);
                            try {
                              await axios.put(
                                `${apiBase}/api/regis/${regisId}`,
                                {
                                  sme_company_id: Number(formData.smeCompanyId),
                                },
                                {
                                  headers: token
                                    ? { Authorization: `Bearer ${token}` }
                                    : {},
                                }
                              );

                              Swal.fire(
                                "สำเร็จ",
                                "เชื่อมบริษัท SME เรียบร้อยแล้ว",
                                "success"
                              );

                              if (typeof onSaved === "function") {
                                onSaved();
                              }
                            } catch (err) {
                              Swal.fire(
                                "ข้อผิดพลาด",
                                "เชื่อมบริษัทไม่สำเร็จ",
                                "error"
                              );
                            } finally {
                              setLinkingCompany(false);
                            }
                          }}
                        >
                          {linkingCompany ? "..." : "เชื่อม"}
                        </button>
                      </div>
                    </div>

                    {/* Order No */}
                    <div className="manual-field">
                      <label className="manual-label">Order No.</label>
                      <input
                        type="text"
                        className="manual-input"
                        value={formData.orderNo}
                        disabled
                        style={{ background: "#f3f4f6" }}
                      />
                    </div>

                    {/* Prepared By - Dropdown */}
                    <div className="manual-field">
                      <label className="manual-label">Prepared By</label>
                      <select
                        className="manual-select"
                        value={formData.prepared}
                        onChange={(e) =>
                          setFormData({ ...formData, prepared: e.target.value })
                        }
                      >
                        <option value="">-- เลือกผู้จัดทำ --</option>
                        {users.map((u) => (
                          <option key={u.id} value={u.username}>
                            {u.username}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Project */}
                    <div
                      className="manual-field"
                      style={{ gridColumn: "1 / -1" }}
                    >
                      <label className="manual-label">ชื่อโปรเจ็ค / งาน</label>
                      <input
                        type="text"
                        className="manual-input"
                        value={formData.purpose}
                        onChange={(e) =>
                          setFormData({ ...formData, purpose: e.target.value })
                        }
                      />
                    </div>
                  </div>
                </div>

                {/* -------- ข้อมูลลูกค้า -------- */}
                <div className="manual-panel mb-4">
                  <div className="manual-header">
                    <span className="manual-title" style={{ fontSize: "16px" }}>
                      ข้อมูลลูกค้า
                    </span>
                  </div>

                  <div className="manual-grid three-cols">
                    {/* Customer Select */}
                    <div className="manual-field">
                      <label className="manual-label">ลูกค้า</label>
                      <select
                        className="manual-select"
                        value={formData.customerId}
                        onChange={(e) => {
                          const cust = customers.find(
                            (c) => String(c.id) === e.target.value
                          );
                          setFormData({
                            ...formData,
                            customerId: e.target.value,
                            customerName: cust?.name || "",
                            customerTaxId: cust?.tax_id || "",
                            customerAddress: buildCustomerAddress(cust || {}),
                          });
                        }}
                      >
                        <option value="">-- เลือกลูกค้า --</option>
                        {customers.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} {c.code ? `(${c.code})` : ""}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Date */}
                    <div className="manual-field">
                      <label className="manual-label">ระหว่างวัน</label>
                      <input
                        type="date"
                        className="manual-input"
                        value={formData.dueDate}
                        onChange={(e) =>
                          setFormData({ ...formData, dueDate: e.target.value })
                        }
                      />
                    </div>

                    {/* Tax ID */}
                    <div className="manual-field">
                      <label className="manual-label">เลขผู้เสียภาษี</label>
                      <input
                        type="text"
                        className="manual-input"
                        value={formData.customerTaxId}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            customerTaxId: e.target.value,
                          })
                        }
                      />
                    </div>

                    {/* Address */}
                    <div
                      className="manual-field"
                      style={{ gridColumn: "1 / -1" }}
                    >
                      <label className="manual-label">ที่อยู่ลูกค้า</label>
                      <textarea
                        className="manual-input"
                        rows={2}
                        value={formData.customerAddress}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            customerAddress: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>
                </div>

                {/* -------- รายการสินค้า/บริการ -------- */}
                <div className="manual-panel mb-4">
                  <div className="manual-header d-flex justify-content-between">
                    <span className="manual-title" style={{ fontSize: "16px" }}>
                      รายการสินค้า/บริการ
                    </span>

                    {/* <button
                      className="btn-link fw-bold"
                      onClick={handleAddItem}
                    >
                      + เพิ่มรายการ
                    </button> */}
                  </div>

                  <div
                    className={
                      "regis-sidebar-table-wrapper" +
                      (lineItems.length > 3
                        ? " regis-sidebar-table-wrapper--scroll"
                        : "")
                    }
                  >
                    <table
                      className="items-table"
                      style={{ minWidth: "1300px" }}
                    >
                      <thead style={{ position: "sticky", top: 0, zIndex: 1 }}>
                        <tr className="text-center small">
                          <th style={{ width: "50px" }}>#</th>
                          <th style={{ minWidth: "250px" }}>
                            รหัสสินค้า/บัญชี
                          </th>
                          <th style={{ minWidth: "80px" }}>จำนวน</th>
                          <th style={{ minWidth: "120px" }}>ราคา/หน่วย</th>
                          <th style={{ minWidth: "100px" }}>ส่วนลด</th>
                          <th style={{ minWidth: "90px" }}>WHT</th>
                          <th style={{ minWidth: "100px" }}>WHT ค่า</th>
                          <th style={{ minWidth: "80px" }}>VAT</th>
                          <th style={{ minWidth: "150px" }}>หมายเหตุ</th>
                          <th style={{ width: "50px" }}>ลบ</th>
                        </tr>
                      </thead>

                      <tbody>
                        {lineItems.map((item, idx) => {
                          // ⭐ CASE 1: แถวรายละเอียดอย่างเดียว (Description Only)
                          if (
                            item.is_description_only === true ||
                            item.is_description_only === "1" ||
                            item.is_description_only === "DESCRIPTION"
                          ) {
                            return (
                              <tr
                                key={idx}
                                style={{ backgroundColor: "#fffcf5" }}
                              >
                                <td className="text-center align-middle">
                                  {idx + 1}
                                </td>
                                {/* colSpan=8 เพื่อยุบช่อง Product, Qty, Price... ให้เหลือช่องเดียว */}
                                <td colSpan={8}>
                                  <textarea
                                    className="manual-input w-100"
                                    style={{
                                      border: "1px dashed #ced4da",
                                      backgroundColor: "transparent",
                                      minHeight: "38px",
                                    }}
                                    placeholder="ระบุรายละเอียดเพิ่มเติม..."
                                    value={item.description}
                                    onChange={(e) =>
                                      handleItemChange(
                                        idx,
                                        "description",
                                        e.target.value
                                      )
                                    }
                                    rows={1}
                                  />
                                </td>
                                <td className="text-center align-middle">
                                  <button
                                    className="btn-link text-danger"
                                    onClick={() => handleRemoveItem(idx)}
                                  >
                                    <i className="bi bi-trash"></i>
                                  </button>
                                </td>
                              </tr>
                            );
                          }

                          // ⭐ CASE 2: แถวรายการสินค้าแบบปกติ (Normal Item)
                          return (
                            <tr key={idx}>
                              <td className="text-center align-middle">
                                {idx + 1}
                              </td>

                              {/* Product + Description */}
                              <td>
                                <select
                                  className="manual-select mb-1 w-100"
                                  value={item.product_code}
                                  onChange={(e) =>
                                    handleItemChange(
                                      idx,
                                      "product_code",
                                      e.target.value
                                    )
                                  }
                                >
                                  <option value="">-- เลือก --</option>
                                  {itemCatalog.map((ic) => (
                                    <option key={ic.code} value={ic.code}>
                                      {ic.code} {ic.name}
                                    </option>
                                  ))}
                                </select>

                                <input
                                  type="text"
                                  className="manual-input w-100"
                                  placeholder="รายละเอียด..."
                                  value={item.description}
                                  onChange={(e) =>
                                    handleItemChange(
                                      idx,
                                      "description",
                                      e.target.value
                                    )
                                  }
                                />
                              </td>

                              {/* Quantity */}
                              <td>
                                <input
                                  type="number"
                                  className="manual-input text-center w-100"
                                  value={item.quantity}
                                  onFocus={(e) => e.target.select()}
                                  onChange={(e) =>
                                    handleItemChange(
                                      idx,
                                      "quantity",
                                      e.target.value
                                    )
                                  }
                                />
                              </td>

                              {/* Price */}
                              <td>
                                <input
                                  type="number"
                                  className="manual-input text-end w-100"
                                  value={item.unit_price}
                                  onFocus={(e) => e.target.select()}
                                  onChange={(e) =>
                                    handleItemChange(
                                      idx,
                                      "unit_price",
                                      e.target.value
                                    )
                                  }
                                />
                              </td>

                              {/* Discount */}
                              <td>
                                <input
                                  type="number"
                                  className="manual-input text-end w-100"
                                  value={item.item_discount}
                                  onFocus={(e) => e.target.select()}
                                  onChange={(e) =>
                                    handleItemChange(
                                      idx,
                                      "item_discount",
                                      e.target.value
                                    )
                                  }
                                />
                              </td>

                              {/* WHT Mode */}
                              <td>
                                <select
                                  className="manual-select w-100"
                                  value={item.item_wht_mode}
                                  onChange={(e) =>
                                    handleItemChange(
                                      idx,
                                      "item_wht_mode",
                                      e.target.value
                                    )
                                  }
                                >
                                  <option value="none">ไม่มี</option>
                                  <option value="percent">%</option>
                                  <option value="amount">บาท</option>
                                </select>
                              </td>

                              {/* WHT Value */}
                              <td>
                                <input
                                  type="number"
                                  className="manual-input text-end w-100"
                                  value={item.item_wht_value}
                                  disabled={item.item_wht_mode === "none"}
                                  onFocus={(e) => e.target.select()}
                                  onChange={(e) =>
                                    handleItemChange(
                                      idx,
                                      "item_wht_value",
                                      e.target.value
                                    )
                                  }
                                />
                              </td>

                              {/* VAT */}
                              <td>
                                <select
                                  className="manual-select text-center w-100"
                                  value={
                                    item.item_vat_percent === null ||
                                    item.item_vat_percent === undefined
                                      ? ""
                                      : String(item.item_vat_percent)
                                  }
                                  onChange={(e) =>
                                    handleItemChange(
                                      idx,
                                      "item_vat_percent",
                                      e.target.value
                                    )
                                  }
                                >
                                  <option value="">ไม่มี</option>
                                  <option value="7">7%</option>
                                  <option value="0">0%</option>
                                </select>
                              </td>

                              {/* Remark */}
                              <td>
                                <input
                                  type="text"
                                  className="manual-input w-100"
                                  value={item.remark}
                                  onChange={(e) =>
                                    handleItemChange(
                                      idx,
                                      "remark",
                                      e.target.value
                                    )
                                  }
                                />
                              </td>

                              {/* Remove */}
                              <td className="text-center align-middle">
                                <button
                                  className="btn-link text-danger"
                                  onClick={() => handleRemoveItem(idx)}
                                >
                                  <i className="bi bi-trash"></i>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>

                    {/* ส่วนปุ่มกดด้านล่างตาราง */}
                    <div className="manual-header d-flex justify-content-between mt-3">
                      <div className="d-flex gap-3">
                        <button
                          className="regis-btn-action"
                          onClick={handleAddItem}
                        >
                          + เพิ่มรายการสินค้า
                        </button>

                        {/* ✅ เปลี่ยนให้เรียกฟังก์ชันเพิ่มแถวใน Array แทนการเปิด Modal */}
                        <button
                          className="regis-btn-action regis-btn-detail"
                          onClick={handleAddDescriptionOnly}
                        >
                          + เพิ่มข้อความ (Description)
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Summary */}
                  <div className="items-summary mt-3">
                    <div className="items-summary-box">
                      <div className="items-summary-row">
                        <span className="text-muted">ส่วนลดทั้งบิล</span>
                        <input
                          type="number"
                          className="border-0 bg-transparent text-end fw-bold"
                          style={{ width: "80px" }}
                          value={billDiscount}
                          onChange={(e) =>
                            setBillDiscount(Number(e.target.value))
                          }
                        />
                      </div>

                      <div className="items-summary-row">
                        <span>รวมเงิน</span>
                        <span className="fw-bold">
                          {summary.subtotal.toLocaleString()}
                        </span>
                      </div>

                      <div className="items-summary-row">
                        <span>VAT</span>
                        <span>
                          {summary.vatAmount.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>

                      <div className="items-summary-row">
                        <span>หัก WHT</span>
                        <span>
                          {summary.whtAmount.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>

                      <div className="items-summary-row net">
                        <span>ยอดสุทธิ</span>
                        <span style={{ fontSize: "1.1rem" }}>
                          {summary.total.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* -------- ปุ่มบันทึก -------- */}
                <div className="manual-actions pb-5">
                  <button className="btn-secondary" onClick={onHide}>
                    ปิด
                  </button>
                  <button
                    className="btn-primary"
                    onClick={handleSave}
                    disabled={saving}
                  >
                    {saving ? (
                      <Spinner as="span" animation="border" size="sm" />
                    ) : (
                      <i className="bi bi-save me-1"></i>
                    )}
                    บันทึก
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* --------------------- PREVIEW TAB --------------------- */}
        {activeTab === "preview" && (
          <div className="d-flex flex-column h-100">
            <div
              className="d-flex justify-content-between align-items-center p-3 bg-white border-bottom"
              style={{ zIndex: 10 }}
            >
              <Link to={`/registration-paper/${regisId}`} target="_blank">
                <Button variant="success" size="sm">
                  <i className="bi bi-printer-fill me-2"></i> พิมพ์ / PDF
                </Button>
              </Link>
            </div>

            <div
              className="flex-grow-1 overflow-auto p-4"
              style={{ backgroundColor: "#fff" }}
            >
              <div className="d-flex justify-content-center">
                <div
                  className="shadow-sm bg-white border"
                  style={{
                    width: "210mm",
                    minHeight: "297mm",
                    transformOrigin: "top center",
                  }}
                >
                  {regisId ? (
                    <RegistrationPaper propId={regisId} copyType={copyType} />
                  ) : (
                    <div className="text-center p-5">ไม่พบข้อมูล</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </Offcanvas.Body>
    </Offcanvas>
  );
}
