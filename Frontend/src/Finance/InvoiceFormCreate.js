import React, { useState, useEffect, useRef } from "react";
import {
  Card,
  Table,
  Button,
  FloatingLabel,
  Row,
  Col,
  Form,
  InputGroup,
  Alert,
  Spinner,
} from "react-bootstrap";
import Swal from "sweetalert2";
import axios from "axios";
import dayjs from "dayjs";
import Select from "react-select";
import CreatableSelect from "react-select/creatable";

// --- Constants (Inline) ---
const whtModes = [
  { value: "none", label: "ไม่มี" },
  { value: "percent", label: "%" },
  { value: "amount", label: "จำนวนเงิน" },
];
const baseVatRates = ["0", "7"];

const blankItem = {
  product_code: "",
  description: "",
  quantity: 1,
  unit_price: 0,
  item_discount: 0,
  item_wht_mode: "none",
  item_wht_value: 0,
  item_vat_percent: 7,
  remark: "",
};

const isG3Code = (code = "") =>
  String(code || "")
    .trim()
    .toUpperCase()
    .startsWith("G3");

const enforceG3TaxLock = (item = {}) => {
  if (!isG3Code(item.product_code)) return item;
  return {
    ...item,
    item_wht_mode: "none",
    item_wht_value: 0,
    item_vat_percent: 0,
  };
};

const isDescriptionRow = (item = {}) => {
  const normalizeText = (val) =>
    typeof val === "string" ? val.trim().toLowerCase() : "";

  const flag = item?.is_description_only;
  const normalizedFlag = normalizeText(flag);
  if (
    flag === true ||
    flag === 1 ||
    normalizedFlag === "1" ||
    normalizedFlag === "true"
  ) {
    return true;
  }

  const typeFields = [
    normalizeText(item?.item_type),
    normalizeText(item?.type),
    normalizeText(item?.line_type),
    normalizeText(item?.lineType),
  ];
  if (
    typeFields.some((t) =>
      ["description", "description-only", "description_only", "desc"].includes(
        t,
      ),
    )
  ) {
    return true;
  }

  const hasProductCode = Boolean(item?.product_code);
  const qty = Number(item?.quantity) || 0;
  const price = Number(item?.unit_price) || 0;
  const amount = qty * price;
  const hasVat = Number(item?.item_vat_percent) > 0;
  const hasWht = Number(item?.item_wht_value) > 0;
  const hasDiscount = Number(item?.item_discount) > 0;

  return !hasProductCode && amount === 0 && !hasVat && !hasWht && !hasDiscount;
};

const normalizeItem = (item = {}) => {
  const normalizedVatPercent = Number.isFinite(Number(item?.item_vat_percent))
    ? Number(item.item_vat_percent)
    : blankItem.item_vat_percent;

  return enforceG3TaxLock({
    ...blankItem,
    ...item,
    item_vat_percent: normalizedVatPercent,
    is_description_only: isDescriptionRow(item),
  });
};

// เพิ่มฟังก์ชันสำหรับ format ชื่อลูกค้า
function formatCustomerName(customer) {
  if (!customer) return "";
  switch (customer.business_type) {
    case "บริษัทจำกัด":
      return `บริษัท ${customer.name} จำกัด`;
    case "ห้างหุ้นส่วนจำกัด":
      return `ห้างหุ้นส่วนจำกัด ${customer.name}`;
    case "สมาคม":
      return `สมาคม ${customer.name}`;
    case "มูลนิธิ":
      return `มูลนิธิ ${customer.name}`;
    case "บุคคลธรรมดา":
      return `${customer.prefix || ""} ${customer.name || ""} ${
        customer.surname || ""
      }`
        .replace(/\s+/g, " ")
        .trim();
    case "บริษัทมหาชนจำกัด":
      return `บริษัท ${customer.name} จำกัด(มหาชน)`;
    default:
      return customer.name || "";
  }
}

export default function InvoiceFormCreate({
  quotation = null,
  onClose,
  onSubmit,
  companyId,
  teamId,
  created_by_username,
}) {
  const isEdit = !!quotation;
  const [form, setForm] = useState({
    invoice_date: "",
    due_date: "",
    payment_method: "",
    customer_name: "",
    customer_id: null,
    customer_tax_id: "",
    customer_address: "",
    project_name: "",
    notes: "",
    items: [{ ...blankItem }],
    discount: 0,
  });

  const [accounts, setAccounts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [apiError, setApiError] = useState("");
  const invoiceRefInput = useRef(null);
  const itemsTouchedRef = useRef(false);
  const [taxDefaults, setTaxDefaults] = useState({
    vatPercent: blankItem.item_vat_percent,
    whtMode: blankItem.item_wht_mode,
    whtValue: blankItem.item_wht_value,
  });
  const [customerHistory, setCustomerHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [historyCustomerCode, setHistoryCustomerCode] = useState(null);

  const fetchCustomerHistory = async (customerCode) => {
    if (!customerCode) {
      setCustomerHistory([]);
      setHistoryCustomerCode(null);
      setHistoryError("");
      return;
    }

    // กันยิงซ้ำตัวเดิม
    if (historyCustomerCode === customerCode) return;

    setHistoryLoading(true);
    setHistoryError("");
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/customers/${customerCode}/history`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setCustomerHistory(res.data?.history || []);
      setHistoryCustomerCode(customerCode);
    } catch (err) {
      setCustomerHistory([]);
      setHistoryCustomerCode(customerCode);
      setHistoryError("โหลดประวัติการเปลี่ยนชื่อไม่สำเร็จ");
    } finally {
      setHistoryLoading(false);
    }
  };

  // เตรียม Options สำหรับ VAT Select (รวมค่าที่มีอยู่ในรายการ เพื่อให้ dropdown แสดงค่าที่เคยเลือกไว้)
  const vatRates = Array.from(
    new Set([
      ...baseVatRates,
      String(taxDefaults.vatPercent),
      ...form.items.map((it) =>
        String(it?.item_vat_percent ?? taxDefaults.vatPercent),
      ),
    ]),
  ).map((value) => ({ value, label: value }));

  // โหลดบัญชี/สินค้า
  useEffect(() => {
    const fetchAccounts = async () => {
      try {
        const res = await axios.get(
          `${process.env.REACT_APP_API_URL}/api/chart-of-accounts-sub`,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token")}`,
            },
          },
        );
        setAccounts(res.data || []);
      } catch (err) {
        Swal.fire("โหลดบัญชี/สินค้าไม่สำเร็จ", "", "error");
      }
    };
    fetchAccounts();
  }, []);

  // โหลด settings VAT/WHT ของ SME ที่ออกบิล เพื่อใช้เป็นค่าเริ่มต้นให้รายการ
  useEffect(() => {
    let cancelled = false;

    const loadIssuerTaxConfig = async () => {
      if (!companyId) {
        if (!cancelled) {
          setTaxDefaults({
            vatPercent: blankItem.item_vat_percent,
            whtMode: blankItem.item_wht_mode,
            whtValue: blankItem.item_wht_value,
          });
        }
        return;
      }

      try {
        const token = localStorage.getItem("token");
        const res = await axios.get(
          `${process.env.REACT_APP_API_URL}/api/sme_company/${companyId}`,
          token ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
        );
        if (cancelled) return;

        const vatPercent = Number.isFinite(Number(res.data?.vat))
          ? Number(res.data.vat)
          : blankItem.item_vat_percent;
        const rawWht = Number.isFinite(Number(res.data?.wht))
          ? Number(res.data.wht)
          : blankItem.item_wht_value;
        const whtMode = rawWht > 0 ? "percent" : "none";
        const normalizedDefaults = {
          vatPercent,
          whtMode,
          whtValue: whtMode === "percent" ? rawWht : 0,
        };
        setTaxDefaults(normalizedDefaults);

        if (!cancelled && !isEdit && !itemsTouchedRef.current) {
          setForm((curr) => ({
            ...curr,
            items: (curr.items && curr.items.length
              ? curr.items
              : [{ ...blankItem }]
            ).map((item) =>
              enforceG3TaxLock({
                ...item,
                item_vat_percent: normalizedDefaults.vatPercent,
                item_wht_mode: normalizedDefaults.whtMode,
                item_wht_value: normalizedDefaults.whtValue,
              }),
            ),
          }));
        }
      } catch (err) {
        console.error("โหลดข้อมูล SME ไม่สำเร็จ:", err);
        if (!cancelled) {
          setTaxDefaults({
            vatPercent: blankItem.item_vat_percent,
            whtMode: blankItem.item_wht_mode,
            whtValue: blankItem.item_wht_value,
          });
        }
      }
    };

    loadIssuerTaxConfig();

    return () => {
      cancelled = true;
    };
  }, [companyId, isEdit]);

  // โหลดรายชื่อลูกค้า (customers)
  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        const res = await axios.get(
          `${process.env.REACT_APP_API_URL}/api/customers`,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token")}`,
            },
          },
        );
        setCustomers(res.data || []);
      } catch (err) {
        Swal.fire("โหลดข้อมูลลูกค้าไม่สำเร็จ", "", "error");
      }
    };
    fetchCustomers();
  }, []);

  // โหลดใบแจ้งหนี้เดิม
  useEffect(() => {
    if (quotation) {
      setForm((f) => ({
        ...f,
        ...quotation,
        invoice_date: quotation.invoice_date
          ? dayjs(quotation.invoice_date).format("YYYY-MM-DD")
          : "",
        due_date: quotation.due_date
          ? dayjs(quotation.due_date).format("YYYY-MM-DD")
          : "",
        customer_id: quotation.customer_id || null,
        items:
          quotation.items && quotation.items.length > 0
            ? quotation.items.map(normalizeItem)
            : [{ ...blankItem }],
      }));
    }
  }, [quotation]);

  // If editing and invoice_ref exists, focus/scroll to it when form mounts
  useEffect(() => {
    if (quotation && invoiceRefInput.current) {
      try {
        invoiceRefInput.current.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
        invoiceRefInput.current.focus && invoiceRefInput.current.focus();
      } catch (err) {
        // ignore
      }
    }
  }, [quotation]);

  // --- INLINE EDITING HANDLERS ---

  const handleItemChange = (idx, field, value) => {
    itemsTouchedRef.current = true;
    setForm((prev) => {
      const newItems = [...prev.items];
      newItems[idx] = enforceG3TaxLock({ ...newItems[idx], [field]: value });
      return { ...prev, items: newItems };
    });
  };

  const handleAccountSelect = (idx, option) => {
    itemsTouchedRef.current = true;
    setForm((prev) => {
      const newItems = [...prev.items];
      const currentItem = newItems[idx];

      newItems[idx] = enforceG3TaxLock({
        ...currentItem,
        product_code: option?.value || "",
        description:
          !currentItem.description ||
          currentItem.description === currentItem.product_code
            ? option?.label || ""
            : currentItem.description,
      });
      return { ...prev, items: newItems };
    });
  };

  const displayZeroAsEmpty = (value) => {
    const num = Number(value);
    if (!Number.isFinite(num) || num === 0) return "";
    return num;
  };

  const handleAddItem = () => {
    itemsTouchedRef.current = true;
    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          ...blankItem,
          item_vat_percent: taxDefaults.vatPercent,
          item_wht_mode: taxDefaults.whtMode,
          item_wht_value: taxDefaults.whtValue,
        },
      ],
    }));
  };

  const handleRemoveItem = (idx) => {
    if (form.items.length <= 1) return;
    itemsTouchedRef.current = true;
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx),
    }));
  };

  // -------------------------------

  // Summary
  const calculate = (field) => {
    let subtotal = 0,
      vat = 0,
      wht = 0;

    for (const it of form.items) {
      const afterDisc =
        Number(it.unit_price) * Number(it.quantity) -
        Number(it.item_discount || 0);
      subtotal += afterDisc;
      vat += afterDisc * (Number(it.item_vat_percent || 0) / 100);
      if (it.item_wht_mode === "percent")
        wht += afterDisc * (Number(it.item_wht_value || 0) / 100);
      if (it.item_wht_mode === "amount") wht += Number(it.item_wht_value || 0);
    }

    subtotal = subtotal || 0;
    vat = vat || 0;
    wht = wht || 0;
    const total = subtotal + vat - wht - Number(form.discount || 0);

    if (field === "subtotal") return subtotal.toFixed(2);
    if (field === "vat") return vat.toFixed(2);
    if (field === "wht") return wht.toFixed(2);
    if (field === "total") return total.toFixed(2);
    return "";
  };

  // Header Form Change
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  };

  // เปลี่ยนลูกค้าด้วย React-Select
  const customerOptions = customers.map((cust) => ({
    value: cust.id,
    label: formatCustomerName(cust),
    ...cust,
  }));

  // DELETE invoice
  const handleDelete = async () => {
    const result = await Swal.fire({
      title: "ลบใบแจ้งหนี้?",
      text: "คุณต้องการลบใบแจ้งหนี้นี้ถาวรหรือไม่",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบ",
      cancelButtonText: "ยกเลิก",
    });
    if (result.isConfirmed) {
      setDeleting(true);
      try {
        const token = localStorage.getItem("token");
        await axios.delete(
          `${process.env.REACT_APP_API_URL}/api/invoices/${quotation.id}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        Swal.fire("ลบสำเร็จ", "", "success");
        if (onClose) onClose();
      } catch (err) {
        Swal.fire("ลบไม่สำเร็จ", "", "error");
      } finally {
        setDeleting(false);
      }
    }
  };

  // Submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError("");
    setLoading(true);

    if (!companyId || companyId === "all" || isNaN(Number(companyId))) {
      Swal.fire({
        icon: "error",
        title: "ไม่สามารถบันทึกได้",
        text: 'กรุณาเลือก "บริษัท" (SME) ที่ต้องการออกเอกสารก่อนสร้างใบแจ้งหนี้',
      });
      setLoading(false);
      return;
    }

    // --- Prepare payload ---
    const subtotal = form.items.reduce((sum, it) => {
      const afterDisc =
        Number(it.unit_price) * Number(it.quantity) -
        Number(it.item_discount || 0);
      return sum + afterDisc;
    }, 0);
    const afterDiscount = subtotal - (Number(form.discount) || 0);
    const vat = form.items.reduce(
      (sum, it) =>
        sum +
        (Number(it.unit_price) * Number(it.quantity) -
          Number(it.item_discount || 0)) *
          (Number(it.item_vat_percent || 0) / 100),
      0,
    );
    const wht = form.items.reduce((sum, it) => {
      const afterDisc =
        Number(it.unit_price) * Number(it.quantity) -
        Number(it.item_discount || 0);
      if (it.item_wht_mode === "percent")
        return sum + afterDisc * (Number(it.item_wht_value || 0) / 100);
      if (it.item_wht_mode === "amount")
        return sum + Number(it.item_wht_value || 0);
      return sum;
    }, 0);
    const total = afterDiscount + vat - wht;

    const payload = {
      ...form,
      company_id: Number(companyId),
      team_id: Number(teamId),
      created_by_username,
      customer_id: form.customer_id,
      subtotal,
      vat,
      discount: Number(form.discount) || 0,
      wht,
      total,
      items: form.items.map((it) => ({
        ...it,
        is_description_only: it.is_description_only || false,
        quantity: Number(it.quantity) || 1,
        unit_price: Number(it.unit_price) || 0,
        item_discount: Number(it.item_discount) || 0,
        item_wht_value: Number(it.item_wht_value) || 0,
        item_vat_percent: Number(it.item_vat_percent) || 0,
      })),
    };

    try {
      let response;
      const token = localStorage.getItem("token");
      if (isEdit) {
        response = await axios.put(
          `${process.env.REACT_APP_API_URL}/api/invoices/${quotation.id}`,
          payload,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        Swal.fire("สำเร็จ", "อัปเดตใบแจ้งหนี้แล้ว", "success");
      } else {
        response = await axios.post(
          `${process.env.REACT_APP_API_URL}/api/invoices`,
          payload,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        Swal.fire("สำเร็จ", "สร้างใบแจ้งหนี้แล้ว", "success");
      }
      if (onSubmit) onSubmit(response.data);
    } catch (err) {
      setApiError("เกิดข้อผิดพลาด กรุณาตรวจสอบข้อมูล");
    } finally {
      setLoading(false);
    }
  };

  const handleAddDescriptionOnly = () => {
    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          is_description_only: true, // ⭐ จุดสำคัญที่สุด
          product_code: "",
          description: "",
          quantity: 1,
          unit_price: 0,
          item_discount: 0,
          item_wht_mode: "none",
          item_wht_value: 0,
          item_vat_percent: 0,
          remark: "",
        },
      ],
    }));
  };

  return (
    <Card className="shadow-sm mb-3">
      <Card.Header>
        {isEdit ? "แก้ไขใบแจ้งหนี้" : "สร้างใบแจ้งหนี้"}
      </Card.Header>
      <Form className="p-3" onSubmit={handleSubmit}>
        {apiError && <Alert variant="danger">{apiError}</Alert>}

        <Row>
          <Col md={4}>
            <FloatingLabel label="วันที่ใบแจ้งหนี้">
              <Form.Control
                type="date"
                name="invoice_date"
                value={form.invoice_date}
                onChange={handleChange}
                required
              />
            </FloatingLabel>
          </Col>
          {/* Show Invoice Ref when editing */}
          {isEdit && (
            <Col md={4}>
              <FloatingLabel label="เลขที่ใบแจ้งหนี้">
                <Form.Control
                  type="text"
                  name="invoice_ref"
                  ref={invoiceRefInput}
                  value={form.invoice_ref || ""}
                  readOnly
                />
              </FloatingLabel>
            </Col>
          )}
          <Col md={4}>
            <FloatingLabel label="วันครบกำหนด">
              <Form.Control
                type="date"
                name="due_date"
                value={form.due_date}
                onChange={handleChange}
              />
            </FloatingLabel>
          </Col>
          <Col md={4}>
            <FloatingLabel>
              <CreatableSelect
                options={customerOptions}
                isClearable
                classNamePrefix="select"
                placeholder="เลือกชื่อลูกค้า หรือพิมพ์เพิ่ม"
                menuPortalTarget={document.body}
                menuPosition="fixed"
                styles={{
                  menuPortal: (base) => ({ ...base, zIndex: 9999 }),
                  menu: (base) => ({ ...base, zIndex: 9999 }),
                  control: (base) => ({ ...base, minHeight: "38px" }),
                }}
                value={
                  customerOptions.find(
                    (opt) => opt.label === form.customer_name,
                  ) ||
                  (form.customer_name
                    ? { label: form.customer_name, value: null }
                    : null)
                }
                onChange={(opt) => {
                  if (opt && opt.value) {
                    const fullAddress = [
                      opt.address || "",
                      opt.subdistrict ? `แขวง/ตำบล ${opt.subdistrict}` : "",
                      opt.district ? `เขต/อำเภอ ${opt.district}` : "",
                      opt.province ? `จังหวัด ${opt.province}` : "",
                      opt.zipcode || "",
                    ]
                      .filter(Boolean)
                      .join(" ");

                    setForm((f) => ({
                      ...f,
                      customer_name: opt.label,
                      customer_id: opt.value,
                      customer_tax_id: opt.tax_id || "",
                      customer_address: fullAddress,
                    }));

                    fetchCustomerHistory(opt.customer_code);
                  } else if (opt && opt.label) {
                    setForm((f) => ({
                      ...f,
                      customer_name: opt.label,
                      customer_id: null,
                      customer_tax_id: "",
                      customer_address: "",
                    }));

                    fetchCustomerHistory(null);
                  } else {
                    setForm((f) => ({
                      ...f,
                      customer_name: "",
                      customer_id: null,
                      customer_tax_id: "",
                      customer_address: "",
                    }));
                    fetchCustomerHistory(null);
                  }
                }}
                onCreateOption={(inputValue) => {
                  setForm((f) => ({
                    ...f,
                    customer_name: inputValue,
                    customer_id: null,
                    customer_tax_id: "",
                    customer_address: "",
                  }));
                }}
              />
            </FloatingLabel>
          </Col>
        </Row>

        <Row className="mt-2 align-items-stretch">
          {/* เลขผู้เสียภาษี */}
          <Col md={3}>
            <FloatingLabel label="เลขผู้เสียภาษี">
              <Form.Control
                type="text"
                name="customer_tax_id"
                value={form.customer_tax_id}
                onChange={(e) => {
                  const taxId = e.target.value;
                  setForm((f) => ({ ...f, customer_tax_id: taxId }));

                  if (/^\d{10,13}$/.test(taxId)) {
                    const found = customers.find((cus) => cus.tax_id === taxId);
                    if (found) {
                      const fullAddress = [
                        found.address || "",
                        found.subdistrict
                          ? `แขวง/ตำบล ${found.subdistrict}`
                          : "",
                        found.district ? `เขต/อำเภอ ${found.district}` : "",
                        found.province ? `จังหวัด ${found.province}` : "",
                        found.zipcode || "",
                      ]
                        .filter(Boolean)
                        .join(" ");

                      setForm((f) => ({
                        ...f,
                        customer_name: formatCustomerName(found),
                        customer_tax_id: found.tax_id,
                        customer_address: fullAddress,
                        customer_id: found.id,
                        // ✅ แนะนำเพิ่ม field นี้ใน form ด้วย (ดูหมายเหตุด้านล่าง)
                        customer_code: found.customer_code,
                      }));

                      fetchCustomerHistory(found.customer_code);

                      Swal.fire(
                        "พบข้อมูลลูกค้า",
                        `ชื่อลูกค้า: ${formatCustomerName(found)}`,
                        "success",
                      );
                    }
                  }
                }}
              />
            </FloatingLabel>
          </Col>

          {/* ที่อยู่ลูกค้า (ทำให้สั้นลง) */}
          <Col md={6}>
            <FloatingLabel label="ที่อยู่ลูกค้า">
              <Form.Control
                type="text"
                name="customer_address"
                value={form.customer_address}
                onChange={handleChange}
              />
            </FloatingLabel>
          </Col>

          {/* ประวัติเปลี่ยนชื่อ (อยู่ขวาของที่อยู่) */}
          <Col md={3}>
            <div className="border rounded p-2 h-100 bg-light">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <div className="fw-bold" style={{ fontSize: 13 }}>
                  ประวัติเปลี่ยนชื่อ
                </div>
                {historyLoading && <Spinner animation="border" size="sm" />}
              </div>

              {!historyCustomerCode ? (
                <div className="text-muted" style={{ fontSize: 12 }}>
                  เลือกลูกค้าจากระบบเพื่อดูประวัติ
                </div>
              ) : historyError ? (
                <div className="text-danger" style={{ fontSize: 12 }}>
                  {historyError}
                </div>
              ) : customerHistory.length === 0 ? (
                <div className="text-muted" style={{ fontSize: 12 }}>
                  ไม่มีการเปลี่ยนชื่อ
                </div>
              ) : (
                <div style={{ maxHeight: 110, overflowY: "auto" }}>
                  {customerHistory.map((h) => (
                    <div key={h.id} className="mb-2">
                      <div className="text-muted" style={{ fontSize: 11 }}>
                        {h.changed_at
                          ? dayjs(h.changed_at).format("DD/MM/YYYY HH:mm")
                          : "-"}
                      </div>
                      <div style={{ fontSize: 12 }}>
                        <div>
                          <span className="text-muted">เก่า:</span>{" "}
                          {h.old_name || "-"}
                        </div>
                        <div>
                          <span className="text-muted">ใหม่:</span>{" "}
                          <span className="fw-semibold">
                            {h.new_name || "-"}
                          </span>
                        </div>
                      </div>
                      {h.note ? (
                        <div className="text-muted" style={{ fontSize: 11 }}>
                          note: {h.note}
                        </div>
                      ) : null}
                      <hr className="my-2" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Col>
        </Row>

        <Row className="mt-2">
          <Col md={6}>
            <FloatingLabel label="ชื่อโครงการ">
              <Form.Control
                type="text"
                name="project_name"
                value={form.project_name}
                onChange={handleChange}
              />
            </FloatingLabel>
          </Col>
          <Col md={6}>
            <FloatingLabel label="วิธีชำระเงิน">
              <Form.Control
                type="text"
                name="payment_method"
                value={form.payment_method}
                onChange={handleChange}
              />
            </FloatingLabel>
          </Col>
        </Row>

        <FloatingLabel className="mt-2" label="หมายเหตุ">
          <Form.Control
            as="textarea"
            rows={2}
            maxLength={100}
            name="notes"
            value={form.notes}
            placeholder="จำกัด 2 บรรทัด (แสดงบางส่วนหากเกิน)"
            onChange={handleChange}
            style={{ resize: "none" }}
          />
          <Form.Text className="text-muted">
            {(form.notes || "").length}/100 ตัวอักษร
          </Form.Text>
        </FloatingLabel>

        {/* --- รายการสินค้า/บริการ แบบแก้ไขได้ในตาราง (Inline Edit) --- */}
        <Card className="mb-2 shadow-sm mt-3">
          <Card.Header className="bg-light">
            <div className="d-flex justify-content-between align-items-center">
              <span className="fw-bold">รายการสินค้า</span>
            </div>
          </Card.Header>
          <Card.Body className="p-0">
            <Table
              bordered
              hover
              responsive
              size="sm"
              className="mb-0 align-middle"
            >
              <thead className="table-light text-center">
                <tr>
                  <th style={{ width: "40px" }}>#</th>
                  <th style={{ minWidth: "250px" }}>สินค้า/บัญชี</th>
                  <th style={{ minWidth: "80px" }}>จำนวน</th>
                  <th style={{ minWidth: "100px" }}>ราคา/หน่วย</th>
                  <th style={{ minWidth: "100px" }}>ส่วนลด</th>
                  <th style={{ minWidth: "80px" }}>WHT</th>
                  <th style={{ minWidth: "80px" }}>WHT ค่า</th>
                  <th style={{ minWidth: "80px" }}>VAT (%)</th>
                  <th style={{ minWidth: "150px" }}>หมายเหตุ</th>
                  <th style={{ width: "50px" }}></th>
                </tr>
              </thead>
              <tbody>
                {form.items.map((it, idx) => {
                  const isG3 = isG3Code(it.product_code);
                  return (
                    <tr key={idx}>
                      <td className="text-center">{idx + 1}</td>

                      {/* ==== DESCRIPTION COLUMN ==== */}
                      <td>
                        {it.is_description_only ? (
                          <Form.Control
                            type="text"
                            size="sm"
                            placeholder="รายละเอียด..."
                            value={it.description || ""}
                            onChange={(e) =>
                              handleItemChange(
                                idx,
                                "description",
                                e.target.value,
                              )
                            }
                          />
                        ) : (
                          <>
                            <div style={{ marginBottom: "4px" }}>
                              <Select
                                options={accounts.map((a) => ({
                                  value: a.product_code || a.account_code,
                                  label: `${a.product_code || a.account_code} - ${
                                    a.product_name || a.account_name_th
                                  }`,
                                }))}
                                value={
                                  it.product_code
                                    ? {
                                        value: it.product_code,
                                        label: accounts.find(
                                          (a) =>
                                            (a.product_code ||
                                              a.account_code) ===
                                            it.product_code,
                                        )
                                          ? `${it.product_code} - ${
                                              accounts.find(
                                                (a) =>
                                                  (a.product_code ||
                                                    a.account_code) ===
                                                  it.product_code,
                                              )?.product_name ||
                                              accounts.find(
                                                (a) =>
                                                  (a.product_code ||
                                                    a.account_code) ===
                                                  it.product_code,
                                              )?.account_name_th
                                            }`
                                          : it.product_code,
                                      }
                                    : null
                                }
                                onChange={(option) =>
                                  handleAccountSelect(idx, option)
                                }
                                placeholder="เลือก/ค้นหา..."
                                menuPortalTarget={document.body}
                                styles={{
                                  menuPortal: (base) => ({
                                    ...base,
                                    zIndex: 9999,
                                  }),
                                  control: (base) => ({
                                    ...base,
                                    minHeight: "30px",
                                  }),
                                }}
                              />
                            </div>

                            <Form.Control
                              type="text"
                              size="sm"
                              placeholder="รายละเอียด..."
                              value={it.description || ""}
                              onChange={(e) =>
                                handleItemChange(
                                  idx,
                                  "description",
                                  e.target.value,
                                )
                              }
                            />
                          </>
                        )}
                      </td>

                      {/* ==== OTHER COLUMNS ==== */}
                      {it.is_description_only ? (
                        <>
                          <td></td>
                          <td></td>
                          <td></td>
                          <td></td>
                          <td></td>
                          <td></td>
                          <td></td>
                        </>
                      ) : (
                        <>
                          <td>
                            <Form.Control
                              type="number"
                              size="sm"
                              className="text-end"
                              placeholder="0"
                              value={displayZeroAsEmpty(it.quantity)}
                              onChange={(e) =>
                                handleItemChange(
                                  idx,
                                  "quantity",
                                  e.target.value,
                                )
                              }
                            />
                          </td>
                          <td>
                            <Form.Control
                              type="number"
                              inputMode="decimal"
                              size="sm"
                              className="text-end"
                              placeholder="0"
                              value={displayZeroAsEmpty(it.unit_price)}
                              onChange={(e) =>
                                handleItemChange(
                                  idx,
                                  "unit_price",
                                  e.target.value,
                                )
                              }
                            />
                          </td>
                          <td>
                            <Form.Control
                              type="number"
                              inputMode="decimal"
                              size="sm"
                              className="text-end"
                              placeholder="0"
                              value={displayZeroAsEmpty(it.item_discount)}
                              onChange={(e) =>
                                handleItemChange(
                                  idx,
                                  "item_discount",
                                  e.target.value,
                                )
                              }
                            />
                          </td>
                          <td>
                            <Form.Select
                              size="sm"
                              value={isG3 ? "none" : it.item_wht_mode || ""}
                              onChange={(e) =>
                                handleItemChange(
                                  idx,
                                  "item_wht_mode",
                                  e.target.value,
                                )
                              }
                              disabled={isG3}
                            >
                              {whtModes.map((m) => (
                                <option key={m.value} value={m.value}>
                                  {m.label}
                                </option>
                              ))}
                            </Form.Select>
                          </td>
                          <td>
                            <Form.Control
                              type="number"
                              inputMode="decimal"
                              size="sm"
                              className="text-end"
                              placeholder="0"
                              value={displayZeroAsEmpty(it.item_wht_value)}
                              onChange={(e) =>
                                handleItemChange(
                                  idx,
                                  "item_wht_value",
                                  e.target.value,
                                )
                              }
                              disabled={isG3 || it.item_wht_mode === "none"}
                            />
                          </td>
                          <td>
                            <Form.Select
                              size="sm"
                              value={
                                isG3 ? "0" : String(it.item_vat_percent ?? "")
                              }
                              onChange={(e) =>
                                handleItemChange(
                                  idx,
                                  "item_vat_percent",
                                  e.target.value,
                                )
                              }
                              disabled={isG3}
                            >
                              {vatRates.map((v) => (
                                <option key={v.value} value={v.value}>
                                  {v.label}
                                </option>
                              ))}
                            </Form.Select>
                          </td>
                          <td>
                            <Form.Control
                              type="text"
                              size="sm"
                              value={it.remark || ""}
                              onChange={(e) =>
                                handleItemChange(idx, "remark", e.target.value)
                              }
                            />
                          </td>
                        </>
                      )}

                      {/* Delete button */}
                      <td className="text-center">
                        <Button
                          variant="outline-danger"
                          size="sm"
                          className="rounded-circle"
                          onClick={() => handleRemoveItem(idx)}
                        >
                          <i className="bi bi-trash" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}

                {/* ปุ่มเพิ่มรายการ */}
                <tr>
                  <td colSpan={10} className="text-center bg-white">
                    <Button
                      variant="outline-primary"
                      size="sm"
                      className="rounded-pill px-4"
                      onClick={handleAddItem}
                    >
                      <i className="bi bi-plus-circle me-1" /> เพิ่มรายการ
                    </Button>{" "}
                    <Button
                      variant="outline-secondary"
                      size="sm"
                      className="rounded-pill px-4"
                      onClick={handleAddDescriptionOnly}
                    >
                      <i className="bi bi-journal-text me-1" /> เพิ่มรายละเอียด
                    </Button>
                  </td>
                </tr>
              </tbody>
            </Table>
          </Card.Body>
        </Card>

        {/* Summary */}
        <Row className="mt-3 mb-2">
          <Col md={3}>
            <FloatingLabel label="ส่วนลดทั้งบิล">
              <Form.Control
                type="number"
                name="discount"
                value={form.discount}
                onChange={(e) =>
                  setForm((f) => ({ ...f, discount: e.target.value }))
                }
                step="0.01"
                min="0"
              />
            </FloatingLabel>
          </Col>
          <Col md={3}>
            <InputGroup>
              <InputGroup.Text>รวมเงิน</InputGroup.Text>
              <Form.Control
                value={calculate("subtotal")}
                readOnly
                className="text-end fw-bold"
              />
            </InputGroup>
          </Col>
          <Col md={3}>
            <InputGroup>
              <InputGroup.Text>VAT</InputGroup.Text>
              <Form.Control
                value={calculate("vat")}
                readOnly
                className="text-end"
              />
            </InputGroup>
          </Col>
          <Col md={3}>
            <InputGroup>
              <InputGroup.Text className="bg-primary text-white border-primary">
                ยอดสุทธิ
              </InputGroup.Text>
              <Form.Control
                value={calculate("total")}
                readOnly
                className="text-end fw-bold text-primary"
              />
            </InputGroup>
          </Col>
        </Row>

        <div className="d-flex mt-4 justify-content-between border-top pt-3">
          <div>
            {isEdit && (
              <Button
                variant="danger"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? <Spinner size="sm" /> : "ลบใบแจ้งหนี้"}
              </Button>
            )}
          </div>
          <div>
            <Button
              type="submit"
              variant="success"
              disabled={loading}
              className="px-4"
            >
              {loading ? (
                <Spinner size="sm" />
              ) : isEdit ? (
                "บันทึกการเปลี่ยนแปลง"
              ) : (
                "สร้างใบแจ้งหนี้"
              )}
            </Button>{" "}
            <Button variant="secondary" onClick={onClose}>
              ปิด
            </Button>
          </div>
        </div>
      </Form>
    </Card>
  );
}
