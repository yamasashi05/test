import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import RegistrationSidebar from "./RegistrationSidebar";
import "./Registration.css";
import { IoTrashBin } from "react-icons/io5";
import Swal from "sweetalert2";

const SELECTED_TYPE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const LINE_ITEMS_CACHE_KEY = "regis_lineitems_draft";

const whtModes = [
  { value: "none", label: "ไม่มี" },
  { value: "percent", label: "%" },
  { value: "amount", label: "จำนวนเงิน" },
];

const baseVatRates = ["0", "7"];

const isVatLocked = (productCode = "") =>
  String(productCode || "")
    .toUpperCase()
    .startsWith("G3");

const BLANK_LINE_ITEM = {
  id: null,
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

const normalizeLineItem = (item = {}) => {
  const qty = Number(item.quantity ?? 1) || 1;
  const unit = Number(item.unit_price ?? item.amount ?? 0) || 0;
  const disc = Number(item.item_discount ?? 0) || 0;
  const whtVal = Number(item.item_wht_value ?? 0) || 0;
  const rawVat = item.item_vat_percent;
  const parsedVat = Number(rawVat);
  const vatLocked = isVatLocked(item.product_code);
  const defaultVat = vatLocked ? null : 7;
  const vatPercent =
    rawVat === null || rawVat === ""
      ? null
      : rawVat === undefined
      ? defaultVat
      : Number.isFinite(parsedVat)
      ? parsedVat
      : defaultVat;

  const isDesc =
    item.is_description_only === true ||
    item.is_description_only === 1 ||
    item.is_description_only === "1" ||
    item.is_description_only === "DESCRIPTION" ||
    (item.product_code === "" && item.description !== "" && unit === 0);

  return {
    ...BLANK_LINE_ITEM,
    ...item,
    quantity: qty,
    unit_price: unit,
    item_discount: disc,
    item_wht_value: whtVal,
    item_vat_percent: vatPercent,

    is_description_only: isDesc,
  };
};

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

export default function Registration() {
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedType, setSelectedType] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [itemCatalog, setItemCatalog] = useState([]);
  const [lineItems, setLineItems] = useState([]);
  const [billDiscount, setBillDiscount] = useState(0);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerWidth, setDrawerWidth] = useState(0);
  const [focusedField, setFocusedField] = useState({ idx: null, field: "" });
  const isResizingRef = useRef(false);
  const resizeStartRef = useRef({ x: 0, width: 640 });
  const [allRegis, setAllRegis] = useState([]);
  const [saving, setSaving] = useState(false);
  const [formErrors, setFormErrors] = useState([]);
  const [users, setUsers] = useState([]);
  const [modalCompanyId, setModalCompanyId] = useState("");
  const [selectedRegisId, setSelectedRegisId] = useState(null);
  const [showSidebar, setShowSidebar] = useState(false);
  const [linkCompanyError, setLinkCompanyError] = useState(false);
  const [linkingCompany, setLinkingCompany] = useState(false);
  const [filterType, setFilterType] = useState("");
  const [filterCustomer, setFilterCustomer] = useState("");
  const [filterOrderNo, setFilterOrderNo] = useState("");
  const [filterCompany, setFilterCompany] = useState("");
  const [showCustomerList, setShowCustomerList] = useState(false);
  const [showCompanyList, setShowCompanyList] = useState(false);
  const [filterPurpose, setFilterPurpose] = useState("");
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");
  const [selectedEntry, setSelectedEntry] = useState(null);

  const [currentStep, setCurrentStep] = useState(1);

  const [filterTaxId13, setFilterTaxId13] = useState("");

  const step1Ref = useRef(null);
  const step2Ref = useRef(null);
  const step3Ref = useRef(null);

  // const normalizeItem = (item = {}) => ({
  //   ...BLANK_LINE_ITEM,
  //   ...item,
  //   is_description_only: isDescriptionRow(item),
  // });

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
        [
          "description",
          "description-only",
          "description_only",
          "desc",
        ].includes(t)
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

    return (
      !hasProductCode && amount === 0 && !hasVat && !hasWht && !hasDiscount
    );
  };

  const handleAddDescriptionOnly = () => {
    setLineItems((prev) => {
      const next = [
        ...prev,
        {
          ...BLANK_LINE_ITEM,
          is_description_only: true,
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
      ];

      cacheHelpers.save(LINE_ITEMS_CACHE_KEY, next);
      return next;
    });
  };

  const goToStep = (step) => {
    setCurrentStep(step);

    const targetRef =
      step === 1
        ? step1Ref.current
        : step === 2
        ? step2Ref.current
        : step3Ref.current;

    if (targetRef) {
      targetRef.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  };

  const handleCreateInvoice = async (entry, e) => {
    // 1. หยุด Event ไม่ให้คลิกทะลุไปโดนการ์ดด้านหลัง
    if (e) e.stopPropagation();

    // ดึงข้อมูลจาก form object
    const formData = entry.form || {};

    // 2. เช็ค ID
    if (!entry.id) {
      console.error("❌ [DEBUG] Error: Entry ID is missing");
      return Swal.fire("Error", "ไม่พบ ID ของรายการนี้", "error");
    }

    // 3. เช็ค SME
    if (!formData.smeCompanyId) {
      console.warn("⚠️ [DEBUG] Warning: SME Company ID is missing in formData");
      return Swal.fire(
        "แจ้งเตือน",
        "กรุณาเลือกบริษัท SME ในการแก้ไขงานทะเบียนก่อนสร้าง Invoice",
        "warning"
      );
    }

    const today = new Date().toISOString().split("T")[0];

    // 4. Popup
    const { value: formValues, isConfirmed } = await Swal.fire({
      title: "สร้างใบแจ้งหนี้",
      html: `
        <div class="text-start">
           <div class="mb-2"><strong>ลูกค้า:</strong> ${
             formData.customer || "-"
           }</div>
           <div class="row g-2">
             <div class="col-6">
               <label class="form-label small">วันที่เอกสาร</label>
               <input id="swal-iv-date" type="date" value="${today}" class="form-control">
             </div>
             <div class="col-6">
               <label class="form-label small">วันครบกำหนด</label>
               <input id="swal-due-date" type="date" value="${today}" class="form-control">
             </div>
           </div>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: "ยืนยันสร้าง",
      cancelButtonText: "ยกเลิก",
      preConfirm: () => {
        return {
          invoice_date: document.getElementById("swal-iv-date").value,
          due_date: document.getElementById("swal-due-date").value,
        };
      },
    });

    if (!isConfirmed || !formValues) {
      return;
    }

    try {
      const payload = {
        regis_id: entry.id,
        // ✅ แก้จุดผิด: ส่ง sme_company_id จาก formData
        sme_company_id: Number(formData.smeCompanyId),
        invoice_date: formValues.invoice_date,
        due_date: formValues.due_date,
      };

      // รับ response กลับมาดูด้วย
      const res = await axios.post(
        `${apiBase}/api/invoices/from-regis`,
        payload,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      Swal.fire("สำเร็จ", "สร้างใบแจ้งหนี้เรียบร้อยแล้ว", "success");

      refreshRegisList();
    } catch (err) {
      // 🔍 [DEBUG 6] ดู Error ถ้าพัง
      console.error("❌ [DEBUG] 6. API Error Details:", {
        message: err.message,
        responseStatus: err.response?.status,
        responseData: err.response?.data,
      });

      Swal.fire(
        "เกิดข้อผิดพลาด",
        err.response?.data?.message ||
          err.response?.data?.error ||
          "สร้างไม่สำเร็จ",
        "error"
      );
    }
  };

  const [manualForm, setManualForm] = useState({
    orderNo: "",
    customer: "",
    purpose: "",
    dueDate: "",
    customerId: "",
    customerTaxId: "",
    customerAddress: "",
    smeCompanyId: "",
    prepared: "",
  });

  const apiBase = useMemo(
    () => (process.env.REACT_APP_API_URL || "").replace(/\/$/, ""),
    []
  );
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
        console.error("Failed to load users", err);
        setUsers([]);
      }
    };

    fetchUsers();
  }, [apiBase, token]);

  const cacheHelpers = useMemo(() => {
    const load = (key) => {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed?.expires || !parsed?.data) return null;
        if (Date.now() > parsed.expires) return null;
        return parsed.data;
      } catch {
        return null;
      }
    };
    const save = (key, data, ttlMs = 24 * 60 * 60 * 1000) => {
      try {
        localStorage.setItem(
          key,
          JSON.stringify({ data, expires: Date.now() + ttlMs })
        );
      } catch (err) {
        //ignore
      }
    };
    return { load, save };
  }, []);

  const computeDrawerWidth = useCallback(() => {
    if (typeof window === "undefined") return 1000;
    if (window.innerWidth < 640) return window.innerWidth;
    const target = window.innerWidth * 0.6;
    const maxAllowed = Math.min(window.innerWidth, 1500);
    return Math.min(Math.max(target, 1500), maxAllowed);
  }, []);

  useEffect(() => {
    setDrawerWidth(computeDrawerWidth());
  }, [computeDrawerWidth]);

  useEffect(() => {
    if (isDrawerOpen) {
      setDrawerWidth(computeDrawerWidth());
    }
  }, [isDrawerOpen, computeDrawerWidth]);

  const handleResizeMouseDown = (e) => {
    if (window.innerWidth < 640) return;

    isResizingRef.current = true;

    const drawerLeft = window.innerWidth - drawerWidth;

    resizeStartRef.current = {
      startX: e.clientX,
      startWidth: drawerWidth,
      drawerLeft,
    };

    e.preventDefault();
  };

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isResizingRef.current) return;

      const { startX, startWidth } = resizeStartRef.current;

      const delta = startX - e.clientX;
      let newWidth = startWidth + delta;

      newWidth = Math.min(Math.max(newWidth, 360), 1500);

      setDrawerWidth(newWidth);
    };

    const handleMouseUp = () => {
      if (isResizingRef.current) {
        isResizingRef.current = false;
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  const formatOrderNo = useCallback((typeItem) => {
    const prefix = (
      typeItem?.type_name ||
      typeItem?.type_code ||
      "REG"
    ).toUpperCase();
    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const suffix = "0001";
    return `${prefix}-${yy}${mm}-${suffix}`;
  }, []);

  const fetchOrderPreview = useCallback(
    async (typeItem) => {
      if (!apiBase || !typeItem?.id) return;
      try {
        const res = await axios.get(`${apiBase}/api/regis/next-order-id`, {
          params: { regis_type: typeItem.id },
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const nextId =
          res.data?.data?.regis_order_id || res.data?.regis_order_id || "";
        setManualForm((prev) => ({
          ...prev,
          orderNo: nextId || prev.orderNo,
        }));
      } catch (err) {
        console.error("Failed to fetch regis_order_id preview:", err);
      }
    },
    [apiBase, token]
  );

  useEffect(() => {
    const fetchTypes = async () => {
      if (!apiBase) {
        setError("API URL is missing. Please set REACT_APP_API_URL.");
        setLoading(false);
        return;
      }

      const cached = cacheHelpers.load("regis_types_cache");
      const hasCached = Array.isArray(cached) && cached.length > 0;
      if (hasCached) {
        setTypes(cached);
      }

      setLoading(!hasCached);
      setError("");
      try {
        const res = await axios.get(`${apiBase}/api/regis-type`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const payload = res.data;
        const list = Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload)
          ? payload
          : [];
        setTypes(list);
        cacheHelpers.save("regis_types_cache", list);
      } catch (err) {
        const message =
          err.response?.data?.message ||
          err.response?.data?.error ||
          err.message ||
          "Failed to load registration types.";
        setError(message);
      } finally {
        setLoading(false);
      }
    };
    fetchTypes();
  }, [apiBase, token, cacheHelpers]);

  useEffect(() => {
    const fetchCompanies = async () => {
      if (!apiBase) return;
      const cached = cacheHelpers.load("regis_companies_cache");
      if (cached) setCompanies(cached);
      try {
        const res = await axios.get(`${apiBase}/api/regis/sme-companies`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const payload = res.data;
        const list = Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload)
          ? payload
          : [];
        setCompanies(list);
        cacheHelpers.save("regis_companies_cache", list);
      } catch (err) {
        console.error("Failed to load companies", err);
      }
    };
    fetchCompanies();
  }, [apiBase, token, cacheHelpers]);

  useEffect(() => {
    const fetchCustomers = async () => {
      if (!apiBase) return;
      const cached = cacheHelpers.load("regis_customers_cache");
      if (cached) setCustomers(cached);
      try {
        const res = await axios.get(`${apiBase}/api/regis/customers`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const payload = res.data;
        const list = Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload)
          ? payload
          : [];
        setCustomers(list);
        cacheHelpers.save("regis_customers_cache", list);
      } catch (err) {
        console.error("Failed to load customers", err);
      }
    };
    fetchCustomers();
  }, [apiBase, token, cacheHelpers]);

  useEffect(() => {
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
          }))
          .filter((r) => r.code || r.name);
        setItemCatalog(normalized);
      } catch (err) {
        console.error("Failed to load item catalog", err);
      }
    };
    fetchItemCatalog();
  }, [apiBase, token]);

  useEffect(() => {
    const fetchItems = async () => {
      if (!apiBase) return;
      const draft = cacheHelpers.load(LINE_ITEMS_CACHE_KEY);
      const hasDraft = Array.isArray(draft) && draft.length > 0;
      if (hasDraft) {
        setLineItems(draft.map((it) => normalizeLineItem(it)));
      }

      try {
        const res = await axios.get(`${apiBase}/api/regis-items`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const payload = res.data;
        const list = Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload)
          ? payload
          : [];
        const normalizedItems = list.map((row) =>
          normalizeLineItem({
            id: row.id,
            product_code: row.product_code || "",
            description: row.description || "",
            unit_price: Number(row.amount || row.unit_price || 0) || 0,
            quantity: Number(row.quantity || 1) || 1,
          })
        );

        if (!hasDraft) {
          setLineItems(normalizedItems);
        }

        setItemCatalog((prev) => {
          if (prev.length > 0) return prev;
          const fallbackCatalog = normalizedItems
            .filter((r) => r.product_code || r.description)
            .map((r) => ({
              code: r.product_code,
              name: r.description,
              default_price: r.unit_price || 0,
            }));
          return fallbackCatalog.length > 0 ? fallbackCatalog : prev;
        });
      } catch (err) {
        console.error("Failed to load regis items", err);
        if (!hasDraft) setLineItems([]);
      }
    };
    fetchItems();
  }, [apiBase, token, cacheHelpers]);

  const handleSelectType = (item) => {
    setSelectedType(item);

    const placeholder = formatOrderNo(item);
    const nextForm = {
      orderNo: placeholder,
      customer: "",
      purpose: "",
      dueDate: "",
      customerId: "",
      customerTaxId: "",
      customerAddress: "",
      // smeCompanyId: "",
      prepared: "",
    };

    setManualForm(nextForm);

    const freshItems = [normalizeLineItem()];
    setLineItems(freshItems);
    cacheHelpers.save(LINE_ITEMS_CACHE_KEY, freshItems);

    setBillDiscount(0);
    setFormErrors([]);

    cacheHelpers.save("regis_selected_type", item, SELECTED_TYPE_TTL_MS);

    setDrawerWidth(computeDrawerWidth());
    setIsDrawerOpen(true);
    fetchOrderPreview(item);
  };

  const handlePickRegisFromPreview = (entry) => {
    setManualForm((prev) => ({
      ...prev,
      ...entry.form,
    }));

    if (entry.items && entry.items.length > 0) {
      setLineItems(entry.items.map((it) => normalizeLineItem(it)));
    }
  };

  const handleFormChange = (field, value) => {
    setManualForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleCustomerSelect = (customerId) => {
    const selected = customers.find((c) => String(c.id) === String(customerId));
    if (!selected) {
      setManualForm((prev) => ({
        ...prev,
        customerId: "",
        customerTaxId: "",
        customerAddress: "",
        customer: "",
      }));
      return;
    }
    const fullAddress = buildCustomerAddress(selected);
    setManualForm((prev) => ({
      ...prev,
      customerId: selected.id,
      customer: selected.name || "",
      customerTaxId: selected.tax_id || "",
      customerAddress: fullAddress,
    }));
  };

  useEffect(() => {
    if (!manualForm.customerId || customers.length === 0) return;
    const selected = customers.find(
      (c) => String(c.id) === String(manualForm.customerId)
    );
    if (!selected) return;
    const fullAddress = buildCustomerAddress(selected);
    const nextTax = selected.tax_id || "";
    const nextName = selected.name || "";

    const shouldFillName = !manualForm.customer;
    const shouldFillTax = !manualForm.customerTaxId;
    const shouldFillAddr = !manualForm.customerAddress;
    if (!shouldFillName && !shouldFillTax && !shouldFillAddr) return;

    setManualForm((prev) => ({
      ...prev,
      customer: shouldFillName ? nextName : prev.customer,
      customerTaxId: shouldFillTax ? nextTax : prev.customerTaxId,
      customerAddress: shouldFillAddr ? fullAddress : prev.customerAddress,
    }));
  }, [
    manualForm.customerId,
    manualForm.customer,
    manualForm.customerTaxId,
    manualForm.customerAddress,
    customers,
  ]);

  const refreshRegisList = useCallback(async () => {
    if (!apiBase) return;
    try {
      const res = await axios.get(`${apiBase}/api/regis`, {
        params: { include_items: 1, t: Date.now() },
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      const payload = res.data;
      const list = Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(payload)
        ? payload
        : [];

      setAllRegis(list);
      console.log(list);
    } catch (err) {
      console.error("Failed to load all regis:", err);
      setAllRegis([]);
    }
  }, [apiBase, token]);

  const handleLineChange = (idx, field, value) => {
    setLineItems((prev) => {
      const list =
        prev && prev.length > 0
          ? prev.map((it) => ({ ...it }))
          : [normalizeLineItem()];
      list[idx] = { ...list[idx], [field]: value };
      cacheHelpers.save(LINE_ITEMS_CACHE_KEY, list);
      return list;
    });
  };

  const handleNumericFocus = (idx, field, currentValue, e) => {
    if (Number(currentValue) === 0 && e?.target?.select) {
      e.target.select();
    }
    setFocusedField({ idx, field });
  };

  const handleNumericBlur = () => {
    setFocusedField({ idx: null, field: "" });
  };

  const displayValue = (idx, field, value) => {
    const isFocused = focusedField.idx === idx && focusedField.field === field;
    return isFocused && Number(value) === 0 ? "" : value;
  };

  const handleDeleteRegis = async (entry, e) => {
    e.stopPropagation();

    const customerName =
      entry.form.customer ||
      customers.find((c) => String(c.id) === String(entry.form.customerId))
        ?.name ||
      "ไม่ทราบชื่อ";

    const confirm = await Swal.fire({
      title: "ยืนยันการลบ",
      text: `ต้องการลบงานของลูกค้า ${customerName} ใช่หรือไม่?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบ",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "#dc3545",
      cancelButtonColor: "#6c757d",
    });

    if (!confirm.isConfirmed) return;

    try {
      await axios.delete(`${apiBase}/api/regis/${entry.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: `ลบงานของ "${customerName}" แล้ว`,
        showConfirmButton: false,
        timer: 2000,
      });

      refreshRegisList();
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "ลบไม่สำเร็จ";

      Swal.fire({
        icon: "error",
        title: "เกิดข้อผิดพลาด",
        text: msg,
      });
    }
  };

  const handleSelectCatalog = (idx, code) => {
    const catalogItem = itemCatalog.find((it) => it.code === code);
    setLineItems((prev) => {
      const list =
        prev && prev.length > 0
          ? prev.map((it) => normalizeLineItem(it))
          : [normalizeLineItem()];

      if (!catalogItem) {
        const nextData = { ...list[idx], product_code: code };
        if (isVatLocked(code)) {
          nextData.item_vat_percent = null;
        }
        list[idx] = normalizeLineItem(nextData);
        cacheHelpers.save(LINE_ITEMS_CACHE_KEY, list);
        return list;
      }

      const nextData = {
        ...list[idx],
        product_code: catalogItem.code,
        description: catalogItem.name,
        unit_price:
          list[idx].unit_price && list[idx].unit_price > 0
            ? list[idx].unit_price
            : catalogItem.default_price || 0,
      };

      if (isVatLocked(catalogItem.code)) {
        nextData.item_vat_percent = null;
      }

      list[idx] = normalizeLineItem(nextData);

      cacheHelpers.save(LINE_ITEMS_CACHE_KEY, list);
      return list;
    });
  };

  const handleAddRow = () => {
    setLineItems((prev) => {
      const next = [...(prev || []), normalizeLineItem()];
      cacheHelpers.save(LINE_ITEMS_CACHE_KEY, next);
      return next;
    });
  };

  const confirmDelete = async () => {
    try {
      const Swal = (await import("sweetalert2")).default;
      const result = await Swal.fire({
        title: "ลบรายการ?",
        text: "ยืนยันลบรายการสินค้า/บริการนี้",
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "ลบ",
        cancelButtonText: "ยกเลิก",
        confirmButtonColor: "#dc2626",
      });
      return result.isConfirmed;
    } catch (e) {
      return window.confirm("ยืนยันลบรายการนี้?");
    }
  };

  const handleRemoveRow = (idx) => {
    setLineItems((prev) => {
      if (!prev || prev.length <= 1) return prev;
      const next = prev.filter((_, i) => i !== idx);
      cacheHelpers.save(LINE_ITEMS_CACHE_KEY, next);
      return next;
    });
  };

  const handleFormClear = () => {
    setManualForm((prev) => ({
      ...prev,
      customer: "",
      purpose: "",
      dueDate: "",
      customerId: "",
      customerTaxId: "",
      customerAddress: "",
      smeCompanyId: "",
      prepared: "",
    }));
    setModalCompanyId("");
    setLineItems([]);
    setBillDiscount(0);
    setFormErrors([]);
    cacheHelpers.save(LINE_ITEMS_CACHE_KEY, []);
  };

  const handleCloseDrawer = () => {
    setIsDrawerOpen(false);
  };

  const validateForm = () => {
    const errors = [];

    if (!selectedType) {
      errors.push("กรุณาเลือกประเภทงานทะเบียน");
    }
    if (!manualForm.customerId) {
      errors.push("กรุณาเลือกลูกค้า");
    }
    if (!manualForm.purpose) {
      errors.push("กรุณากรอก Purpose / งาน");
    }
    // if (!manualForm.prepared) {
    //   errors.push("กรุณาเลือกผู้จัดทำ (Prepared By)");
    // }

    const rawItems = (lineItems || []).map((it) => normalizeLineItem(it));

    const cleanedItems = rawItems.filter(
      (it) =>
        it &&
        (it.is_description_only ||
          it.product_code ||
          (it.quantity && it.quantity > 0) ||
          (it.unit_price && it.unit_price > 0))
    );

    if (cleanedItems.length === 0) {
      errors.push("กรุณาเลือกรายการสินค้า/บริการอย่างน้อย 1 รายการ");
    } else {
      cleanedItems.forEach((it, idx) => {
        if (it.is_description_only) return;

        if (!it.product_code) {
          errors.push(`แถวที่ ${idx + 1}: กรุณาเลือกรหัสสินค้า/บัญชี`);
        }
        if (!it.quantity || it.quantity <= 0) {
          errors.push(`แถวที่ ${idx + 1}: จำนวนต้องมากกว่า 0`);
        }
      });
    }

    return { errors, cleanedItems };
  };

  const summary = useMemo(() => {
    const items = (lineItems || []).map((it) => normalizeLineItem(it));

    let subtotal = 0;
    let vat = 0;
    let wht = 0;

    for (const it of items) {
      const qty = Number(it.quantity) || 0;
      const price = Number(it.unit_price) || 0;
      const disc = Number(it.item_discount) || 0;

      const base = qty * price - disc;
      subtotal += base;

      const vatPct = Number(it.item_vat_percent || 0);
      vat += base * (vatPct / 100);

      if (it.item_wht_mode === "percent") {
        wht += base * (Number(it.item_wht_value || 0) / 100);
      }
      if (it.item_wht_mode === "amount") {
        wht += Number(it.item_wht_value || 0);
      }
    }

    subtotal = subtotal || 0;
    vat = vat || 0;
    wht = wht || 0;
    const billDisc = Number(billDiscount || 0);
    const afterDiscount = subtotal - billDisc;
    const total = afterDiscount + vat - wht;

    return {
      subtotal,
      vat,
      wht,
      billDiscount: billDisc,
      total,
    };
  }, [lineItems, billDiscount]);

  const previewEntries = useMemo(() => {
    if (!Array.isArray(allRegis) || allRegis.length === 0) return [];

    const baseList = allRegis;

    return baseList.map((row) => {
      const typeObj =
        types.find(
          (t) =>
            String(t.id) === String(row.regis_type) ||
            String(t.id) === String(row.regis_type_id)
        ) ||
        selectedType ||
        null;

      return {
        id: row.regis_id || row.id,
        type: typeObj,
        form: {
          orderNo: row.regis_order_id || row.order_no || "",
          smeCompanyId: String(row.sme_company_id || ""),
          smeCompanyName: row.sme_company_name || "",
          customerId: String(row.customer_id || ""),
          customer: row.customer_name || "",
          customerTaxId: row.tax_id || row.customer_tax_id || "",
          customerAddress: buildAddressFromRegisRow(row),
          purpose: row.project_name || row.project || "",
          dueDate: (row.date_finish || row.due_date || "").slice(0, 10),
          prepare: row.prepared_by || "",
          createdByName:
            row.created_by_name ||
            row.prepared_by_name ||
            row.prepared_by ||
            "",
        },
        summary: {
          subtotal: Number(row.subtotal || 0),
          billDiscount: Number(row.discount || 0),
          vat: Number(row.vat || 0),
          wht: Number(row.wht || 0),
          total: Number(row.total || 0),
        },
        items: Array.isArray(row.items || row.regis_items)
          ? (row.items || row.regis_items).map((it) =>
              normalizeLineItem({
                id: it.id,
                product_code: it.product_code || "",
                description: it.description || "",
                unit_price: Number(it.amount || it.unit_price || 0) || 0,
                quantity: Number(it.quantity || 1) || 1,
                item_discount: Number(it.item_discount || 0) || 0,
                item_wht_mode: it.item_wht_mode || "none",
                item_wht_value: Number(it.item_wht_value || 0) || 0,
                item_vat_percent: it.item_vat_percent,
                remark: it.remark || "",
              })
            )
          : [],
      };
    });
  }, [allRegis, selectedType, types]);

  const filteredEntries = useMemo(() => {
    return previewEntries.filter((entry) => {
      if (filterType && String(entry.type?.id) !== String(filterType)) {
        return false;
      }

      if (filterCustomer) {
        const customerName = entry.form.customer || "";
        if (
          !customerName.toLowerCase().includes(filterCustomer.toLowerCase())
        ) {
          return false;
        }
      }

      if (filterOrderNo) {
        const orderNo = entry.form.orderNo || "";
        if (!orderNo.toLowerCase().includes(filterOrderNo.toLowerCase())) {
          return false;
        }
      }

      if (filterCompany) {
        const company = entry.form.smeCompanyName || "";
        if (!company.toLowerCase().includes(filterCompany.toLowerCase())) {
          return false;
        }
      }

      if (filterPurpose) {
        const purpose = entry.form.purpose || "";
        if (!purpose.toLowerCase().includes(filterPurpose.toLowerCase())) {
          return false;
        }
      }

      if (filterDateFrom) {
        const dueDate = entry.form.dueDate || "";
        if (dueDate < filterDateFrom) {
          return false;
        }
      }

      if (filterDateTo) {
        const dueDate = entry.form.dueDate || "";
        if (dueDate > filterDateTo) {
          return false;
        }
      }

      return true;
    });
  }, [
    previewEntries,
    filterType,
    filterCustomer,
    filterOrderNo,
    filterCompany,
    filterPurpose,
    filterDateFrom,
    filterDateTo,
  ]);

  const modalEntry = useMemo(() => {
    if (!selectedRegisId) return null;
    return previewEntries.find((e) => String(e.id) === String(selectedRegisId));
  }, [selectedRegisId, previewEntries]);

  const handleLinkCompany = async () => {
    const targetCompanyId = modalCompanyId || manualForm.smeCompanyId;

    if (!targetCompanyId) {
      const msg = "กรุณาเลือกบริษัท SME ก่อน";
      setLinkCompanyError(msg);
      await Swal.fire({
        icon: "warning",
        title: msg,
      });
      return;
    }

    if (!modalEntry || !modalEntry.id) {
      setLinkCompanyError("");
      await Swal.fire({
        icon: "info",
        title: "เลือกบริษัท SME ให้ฟอร์มนี้แล้ว",
        text: "เมื่อบันทึกงานทะเบียน ระบบจะใช้บริษัท SME ที่เลือกกับเอกสารนี้",
        showConfirmButton: false,
        timer: 2000,
      });
      return;
    }

    try {
      setLinkCompanyError("");
      setLinkingCompany(true);

      await axios.put(
        `${apiBase}/api/regis/${modalEntry.id}`,
        { sme_company_id: Number(targetCompanyId) },
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );

      setAllRegis((prev) =>
        (prev || []).map((row) =>
          String(row.id) === String(modalEntry.id)
            ? {
                ...row,
                sme_company_id: Number(targetCompanyId),
                sme_company_name:
                  companies.find(
                    (c) => String(c.id) === String(targetCompanyId)
                  )?.company_name || row.sme_company_name,
              }
            : row
        )
      );

      await Swal.fire({
        icon: "success",
        title: "เชื่อมสำเร็จ",
        showConfirmButton: false,
        timer: 1500,
      });
    } catch (err) {
      console.error("link company error:", err);
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "ไม่สามารถเชื่อมบริษัทได้";
      setLinkCompanyError(msg);

      await Swal.fire({
        icon: "error",
        title: "เกิดข้อผิดพลาด",
        text: msg,
      });
    } finally {
      setLinkingCompany(false);
    }
  };

  useEffect(() => {
    refreshRegisList();
  }, [refreshRegisList]);

  const handleFormSave = async () => {
    try {
      const { errors, cleanedItems } = validateForm();
      if (errors.length > 0) {
        setFormErrors(errors);
        Swal.fire({
          icon: "error",
          title: "ข้อมูลไม่ครบถ้วน",
          text: errors[0],
        });
        return;
      }

      setFormErrors([]);
      setSaving(true);

      const payload = {
        sme_company_id: manualForm.smeCompanyId
          ? Number(manualForm.smeCompanyId)
          : null,
        regis_type: selectedType.id,
        customer_id: Number(manualForm.customerId),
        project_name: manualForm.purpose || null,
        invoice_status: "no_invoice",
        prepared_by: manualForm.prepared || null,
        date_finish: manualForm.dueDate || null,

        subtotal: Number(summary.subtotal.toFixed(2)),
        discount: Number(summary.billDiscount.toFixed(2)),
        vat: Number(summary.vat.toFixed(2)),
        wht: Number(summary.wht.toFixed(2)),
        total: Number(summary.total.toFixed(2)),

        items: cleanedItems.map((it) => ({
          product_code: it.product_code,
          quantity: Number(it.quantity) || 1,
          amount: Number(it.unit_price) || 0,
          description: it.description || "",
          item_discount: Number(it.item_discount) || 0,
          item_wht_mode: it.item_wht_mode || "none",
          item_wht_value: Number(it.item_wht_value) || 0,
          item_vat_percent:
            it.item_vat_percent === null || it.item_vat_percent === ""
              ? null
              : Number(it.item_vat_percent) || 0,
          remark: it.remark || "",

          is_description_only: it.is_description_only ? 1 : 0,
        })),
      };

      const res = await axios.post(`${apiBase}/api/regis`, payload, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      console.log(res);

      Swal.fire({
        icon: "success",
        title: "สำเร็จ",
        text: "บันทึกงานทะเบียนสำเร็จแล้ว",
        timer: 1500,
        showConfirmButton: false,
      });

      handleFormClear();
      setIsDrawerOpen(false);

      try {
        await refreshRegisList();
      } catch (refreshErr) {
        console.error("Failed to refresh regis list:", refreshErr);
      }
    } catch (err) {
      console.error("Save error:", err);
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "เกิดข้อผิดพลาดระหว่างบันทึก";

      Swal.fire({
        icon: "error",
        title: "เกิดข้อผิดพลาด",
        text: msg,
      });

      setFormErrors([msg]);
    } finally {
      setSaving(false);
    }
  };

  const vatRateOptions = useMemo(() => {
    const set = new Set(baseVatRates);
    (lineItems || []).forEach((it) => {
      if (
        it &&
        it.item_vat_percent !== undefined &&
        it.item_vat_percent !== null
      ) {
        set.add(String(it.item_vat_percent));
      }
    });
    return Array.from(set);
  }, [lineItems]);

  const vatInputOptions = useMemo(() => {
    const set = new Set(["0", "7"]);
    vatRateOptions.forEach((v) => set.add(String(v)));
    return Array.from(set).sort((a, b) => Number(a) - Number(b));
  }, [vatRateOptions]);

  const filteredCustomerOptions = useMemo(() => {
    const keyword = (filterCustomer || "").toLowerCase().trim();
    const list = customers || [];
    if (!keyword) return list;
    return list.filter(
      (c) =>
        (c.name || "").toLowerCase().includes(keyword) ||
        (c.code || "").toLowerCase().includes(keyword)
    );
  }, [customers, filterCustomer]);

  const filteredCompanyOptions = useMemo(() => {
    const keyword = (filterCompany || "").toLowerCase().trim();
    const list = companies || [];
    if (!keyword) return list;
    return list.filter(
      (c) =>
        (c.company_name || c.name || "").toLowerCase().includes(keyword) ||
        (c.code || "").toLowerCase().includes(keyword)
    );
  }, [companies, filterCompany]);

  const handleCustomerSuggestPick = (label) => {
    setFilterCustomer(label);
    setShowCustomerList(false);
  };

  const handleCompanySuggestPick = (label) => {
    setFilterCompany(label);
    setShowCompanyList(false);
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(135deg, #f9fafb 0%, #eef2ff 100%)",
        padding: "24px",
      }}
    >
      <div className="regis-container">
        <header className="regis-header">
          <div className="regis-title">งานทะเบียน</div>
          <div className="regis-subtitle">เลือกหมวดหมู่งานทะเบียน</div>
        </header>

        {loading && (
          <div className="regis-loading">
            <div className="regis-spinner" />
            กำลังโหลดข้อมูล...
          </div>
        )}

        {!loading && error && (
          <div className="regis-error">ไม่สามารถโหลดข้อมูลได้: {error}</div>
        )}

        {!loading && !error && types.length === 0 && (
          <div className="regis-empty">ไม่พบข้อมูลประเภทรายการ</div>
        )}

        {!loading && !error && types.length > 0 && (
          <div className="regis-grid">
            {types.map((item) => (
              <div
                className={`regis-card ${
                  selectedType?.id === item.id ? "selected" : ""
                }`}
                key={item.id || item.type_code}
                onClick={() => handleSelectType(item)}
              >
                <div className="regis-name">{item.type_name || "Untitled"}</div>
              </div>
            ))}
          </div>
        )}

        {/* === สรุปงานทะเบียนทั้งหมด / ตามหมวดที่เลือก === */}
        {previewEntries.length > 0 && (
          <section className="regis-summary-section">
            <h6 className="regis-summary-title">
              {selectedType
                ? "งานทะเบียนของหมวดนี้"
                : "งานทะเบียนทั้งหมดในระบบ"}
            </h6>

            {/* ✅ Filter Section - Advanced */}
            <div
              style={{
                width: "100%",
                marginBottom: "20px",
                padding: "20px",
                background:
                  "linear-gradient(135deg, #eef2ff 0%, #e0e7ff 60%, #dbeafe 100%)",
                borderRadius: "14px",
                border: "1px solid #c7d2fe",
                boxShadow: "0 10px 30px rgba(79, 70, 229, 0.16)",
              }}
            >
              {/* Row 1: Type + Customer + OrderNo */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1.5fr 1.5fr",
                  gap: "14px",
                  marginBottom: "14px",
                }}
              >
                <div className="regis-autocomplete">
                  <label
                    style={{
                      display: "block",
                      marginBottom: "6px",
                      fontWeight: 600,
                      fontSize: "13px",
                      color: "#374151",
                    }}
                  >
                    ประเภทงาน
                  </label>
                  <select
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value)}
                    style={{
                      padding: "10px 12px",
                      border: "1px solid #d1d5db",
                      borderRadius: "8px",
                      fontSize: "13px",
                      width: "100%",
                      backgroundColor: "#ffffff",
                      boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
                    }}
                  >
                    <option value="">-- ทั้งหมด --</option>
                    {types.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.type_name || t.type_code}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="regis-autocomplete">
                  <label
                    style={{
                      display: "block",
                      marginBottom: "6px",
                      fontWeight: 600,
                      fontSize: "13px",
                      color: "#374151",
                    }}
                  >
                    🔍 ชื่อลูกค้า
                  </label>
                  <input
                    type="text"
                    placeholder="ค้นหาลูกค้า..."
                    value={filterCustomer}
                    onChange={(e) => {
                      setFilterCustomer(e.target.value);
                      setShowCustomerList(true);
                    }}
                    onFocus={() => setShowCustomerList(true)}
                    onBlur={() =>
                      setTimeout(() => setShowCustomerList(false), 120)
                    }
                    style={{
                      padding: "10px 12px",
                      border: "1px solid #d1d5db",
                      borderRadius: "8px",
                      fontSize: "13px",
                      width: "100%",
                      backgroundColor: "#ffffff",
                      boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
                    }}
                  />
                  {showCustomerList && filteredCustomerOptions.length > 0 && (
                    <div className="regis-autocomplete-menu">
                      {filteredCustomerOptions.slice(0, 20).map((c) => {
                        const label = `${c.name || ""}${
                          c.code ? ` (${c.code})` : ""
                        }`.trim();
                        return (
                          <button
                            type="button"
                            key={c.id || label}
                            className="regis-autocomplete-item"
                            onMouseDown={() =>
                              handleCustomerSuggestPick(label || c.name || "")
                            }
                          >
                            {label || c.name || "-"}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div className="regis-autocomplete">
                  <label
                    style={{
                      display: "block",
                      marginBottom: "6px",
                      fontWeight: 600,
                      fontSize: "13px",
                      color: "#374151",
                    }}
                  >
                    🔍 Order No.
                  </label>
                  <input
                    type="text"
                    placeholder="ค้นหา Order No..."
                    value={filterOrderNo}
                    onChange={(e) => setFilterOrderNo(e.target.value)}
                    style={{
                      padding: "10px 12px",
                      border: "1px solid #d1d5db",
                      borderRadius: "8px",
                      fontSize: "13px",
                      width: "100%",
                      backgroundColor: "#ffffff",
                      boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
                    }}
                  />
                </div>
              </div>

              {/* Row 2: Company + Purpose + Date Range */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1.5fr 1.5fr 1fr 1fr 0.8fr",
                  gap: "14px",
                }}
              >
                <div className="regis-autocomplete">
                  <label
                    style={{
                      display: "block",
                      marginBottom: "6px",
                      fontWeight: 600,
                      fontSize: "13px",
                      color: "#374151",
                    }}
                  >
                    🔍 บริษัท SME
                  </label>
                  <input
                    type="text"
                    placeholder="ค้นหาบริษัท..."
                    value={filterCompany}
                    onChange={(e) => {
                      setFilterCompany(e.target.value);
                      setShowCompanyList(true);
                    }}
                    onFocus={() => setShowCompanyList(true)}
                    onBlur={() =>
                      setTimeout(() => setShowCompanyList(false), 120)
                    }
                    style={{
                      padding: "10px 12px",
                      border: "1px solid #d1d5db",
                      borderRadius: "8px",
                      fontSize: "13px",
                      width: "100%",
                      backgroundColor: "#fffff",
                      boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
                    }}
                  />
                  {showCompanyList && filteredCompanyOptions.length > 0 && (
                    <div className="regis-autocomplete-menu">
                      {filteredCompanyOptions.slice(0, 20).map((c) => {
                        const label = `${c.company_name || c.name || ""}${
                          c.code ? ` (${c.code})` : ""
                        }`.trim();
                        return (
                          <button
                            type="button"
                            key={c.id || label}
                            className="regis-autocomplete-item"
                            onMouseDown={() =>
                              handleCompanySuggestPick(
                                label || c.company_name || c.name || ""
                              )
                            }
                          >
                            {label || c.company_name || c.name || "-"}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div>
                  <label
                    style={{
                      display: "block",
                      marginBottom: "6px",
                      fontWeight: 600,
                      fontSize: "13px",
                      color: "#374151",
                    }}
                  >
                    🔍 โปรเจ็กต์/งาน
                  </label>
                  <input
                    type="text"
                    placeholder="ค้นหาโปรเจ็กต์..."
                    value={filterPurpose}
                    onChange={(e) => setFilterPurpose(e.target.value)}
                    style={{
                      padding: "10px 12px",
                      border: "1px solid #d1d5db",
                      borderRadius: "8px",
                      fontSize: "13px",
                      width: "100%",
                      backgroundColor: "#ffffff",
                      boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
                    }}
                  />
                </div>
                <div>
                  <label
                    style={{
                      display: "block",
                      marginBottom: "6px",
                      fontWeight: 600,
                      fontSize: "13px",
                      color: "#374151",
                    }}
                  >
                    📅 ตั้งแต่
                  </label>
                  <input
                    type="date"
                    value={filterDateFrom}
                    onChange={(e) => setFilterDateFrom(e.target.value)}
                    style={{
                      padding: "10px 12px",
                      border: "1px solid #d1d5db",
                      borderRadius: "8px",
                      fontSize: "13px",
                      width: "100%",
                      backgroundColor: "#ffffff",
                      boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
                    }}
                  />
                </div>
                <div>
                  <label
                    style={{
                      display: "block",
                      marginBottom: "6px",
                      fontWeight: 600,
                      fontSize: "13px",
                      color: "#374151",
                    }}
                  >
                    📅 ถึง
                  </label>
                  <input
                    type="date"
                    value={filterDateTo}
                    onChange={(e) => setFilterDateTo(e.target.value)}
                    style={{
                      padding: "10px 12px",
                      border: "1px solid #d1d5db",
                      borderRadius: "8px",
                      fontSize: "13px",
                      width: "100%",
                      backgroundColor: "#ffffff",
                      boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
                    }}
                  />
                </div>
                <div style={{ display: "flex", alignItems: "center" }}>
                  <button
                    onClick={() => {
                      setFilterType("");
                      setFilterCustomer("");
                      setFilterOrderNo("");
                      setFilterCompany("");
                      setFilterPurpose("");
                      setFilterDateFrom("");
                      setFilterDateTo("");
                    }}
                    disabled={
                      filterType ||
                      filterCustomer ||
                      filterOrderNo ||
                      filterCompany ||
                      filterPurpose ||
                      filterDateFrom ||
                      filterDateTo
                        ? false
                        : true
                    }
                    style={{
                      padding: "10px 14px",
                      background:
                        filterType ||
                        filterCustomer ||
                        filterOrderNo ||
                        filterCompany ||
                        filterPurpose ||
                        filterDateFrom ||
                        filterDateTo
                          ? "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)"
                          : "#e5e7eb",
                      color:
                        filterType ||
                        filterCustomer ||
                        filterOrderNo ||
                        filterCompany ||
                        filterPurpose ||
                        filterDateFrom ||
                        filterDateTo
                          ? "#ffffff"
                          : "#9ca3af",
                      border: "none",
                      borderRadius: "8px",
                      cursor:
                        filterType ||
                        filterCustomer ||
                        filterOrderNo ||
                        filterCompany ||
                        filterPurpose ||
                        filterDateFrom ||
                        filterDateTo
                          ? "pointer"
                          : "default",
                      fontSize: "13px",
                      fontWeight: 600,
                      width: "100%",
                      boxShadow:
                        filterType ||
                        filterCustomer ||
                        filterOrderNo ||
                        filterCompany ||
                        filterPurpose ||
                        filterDateFrom ||
                        filterDateTo
                          ? "0 2px 6px rgba(239, 68, 68, 0.2)"
                          : "none",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) => {
                      if (!e.target.disabled) {
                        e.target.style.transform = "translateY(-2px)";
                        e.target.style.boxShadow =
                          "0 4px 12px rgba(239, 68, 68, 0.3)";
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!e.target.disabled) {
                        e.target.style.transform = "translateY(0)";
                        e.target.style.boxShadow =
                          "0 2px 6px rgba(239, 68, 68, 0.2)";
                      }
                    }}
                  >
                    🔄 ล้าง
                  </button>
                </div>
              </div>
            </div>

            <div className="regis-summary-grid">
              {filteredEntries.map((entry, idx) => (
                <div
                  className="regis-summary-card"
                  role="button"
                  key={entry.id || idx}
                  onClick={() => {
                    setSelectedEntry(entry);
                    setSelectedRegisId(entry.id);
                    setShowSidebar(true);
                  }}
                >
                  {/* === Badge + จำนวนรายการ === */}
                  <div className="d-flex justify-content-between align-items-center flex-wrap ms-3 me-4">
                    <div className="regis-summary-badge">
                      {entry.type?.type_name || entry.type?.type_code || "-"}
                    </div>

                    <div className="regis-summary-orderbox">
                      <div className="regis-summary-orderbox-name">
                        ผู้สร้าง: {entry.form.createdByName || "-"}
                      </div>
                      <div className="regis-summary-orderbox-name">
                        ผู้จัดทำ: {entry.form.prepare || "-"}
                      </div>
                      <div className="regis-summary-orderbox-number">
                        {entry.form.orderNo || "-"}
                      </div>
                    </div>

                    <div className="d-flex gap-2 mt-2">
                      {/* ✅ เพิ่มปุ่มสร้าง Invoice ตรงนี้ ✅ */}
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary d-flex align-items-center gap-1"
                        style={{
                          border: "1px solid #e0e7ff",
                          background: "#ffff",
                        }}
                        onClick={(e) => handleCreateInvoice(entry, e)}
                      >
                        <i className="bi bi-receipt-cutoff"></i>
                        <span>ออกบิล</span>
                      </button>

                      {/* ปุ่มลบอันเดิม */}
                      <button
                        type="button"
                        className="regis-card-close-btn delete-btn"
                        onClick={(e) => handleDeleteRegis(entry, e)}
                      >
                        <span
                          className="regis-card-close-icon"
                          aria-hidden="true"
                        >
                          <i className="bi bi-trash3-fill"></i>
                        </span>
                        <span className="regis-card-close-label">
                          ลบงานทะเบียน
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* === Block รายละเอียดเอกสาร === */}
                  <div className="regis-summary-block">
                    {/* <div className="regis-summary-row">
                      <span className="regis-summary-label">ประเภทงาน</span>
                      <span className="regis-summary-value">
                        {entry.type?.type_name || entry.type?.type_code || "-"}
                      </span>
                    </div> */}
                    <div className="regis-summary-row">
                      <span className="regis-summary-label">
                        ชื่อโปรเจ็กต์ / งาน
                      </span>
                      <span className="regis-summary-value">
                        {entry.form.purpose || "-"}
                      </span>
                    </div>

                    {/* <div className="regis-summary-row">
                      <span className="regis-summary-label">Order No.</span>
                      <span className="regis-summary-value">
                        {entry.form.orderNo || "-"}
                      </span>
                    </div> */}

                    <div className="regis-summary-row">
                      <span className="regis-summary-label">บริษัท SME</span>
                      <span className="regis-summary-value">
                        {entry.form.smeCompanyName ||
                          companies.find(
                            (c) =>
                              String(c.id) === String(entry.form.smeCompanyId)
                          )?.company_name ||
                          entry.form.smeCompanyId ||
                          "-"}
                      </span>
                    </div>

                    <div className="regis-summary-row">
                      <span className="regis-summary-label">ชื่อลูกค้า</span>
                      <span className="regis-summary-value">
                        {entry.form.customer ||
                          customers.find(
                            (c) =>
                              String(c.id) === String(entry.form.customerId)
                          )?.name ||
                          "-"}
                      </span>
                    </div>

                    <div className="regis-summary-row">
                      <span className="regis-summary-label">กำหนดวัน</span>
                      <span className="regis-summary-value">
                        {entry.form.dueDate || "-"}
                      </span>
                    </div>

                    {/* <div className="regis-summary-row">
                      <span className="regis-summary-label">
                        เลขผู้เสียภาษี
                      </span>
                      <span className="regis-summary-value">
                        {entry.form.customerTaxId || "ไม่ระบุ"}
                      </span>
                    </div> */}

                    {/* <div className="regis-summary-row">
                      <span className="regis-summary-label">ที่อยู่ลูกค้า</span>
                      <span className="regis-summary-value">
                        {entry.form.customerAddress || "ไม่ระบุ"}
                      </span>
                    </div> */}
                  </div>
                  <div className="regis-summary-block">
                    {(() => {
                      const item = entry.items?.[0];
                      if (!item) {
                        return (
                          <div className="regis-summary-chip">
                            <span className="regis-summary-label">
                              ไม่มีรายการสินค้า/บริการ
                            </span>
                          </div>
                        );
                      }

                      const amount = (item.quantity * item.unit_price).toFixed(
                        2
                      );

                      return (
                        <div className="regis-items-grid">
                          {entry.items?.map((item, index) => {
                            const amount = (
                              item.quantity * item.unit_price
                            ).toFixed(2);

                            return (
                              <div key={index} className="regis-item-box">
                                <span className="regis-item-head">
                                  {item.product_code || "-"}
                                </span>
                                <span className="regis-item-desc">
                                  {item.description || "-"}
                                </span>
                                <span className="regis-item-amount">
                                  {amount}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>

                  <div className="regis-summary-footer">
                    {(() => {
                      const s = entry.summary || {
                        subtotal: 0,
                        billDiscount: 0,
                        vat: 0,
                        wht: 0,
                        total: 0,
                      };

                      return (
                        <>
                          <div className="regis-summary-chip">
                            <span>ยอดรวม</span>
                            <strong>{s.subtotal.toFixed(2)}</strong>
                          </div>
                          <div className="regis-summary-chip">
                            <span>ส่วนลดท้ายบิล</span>
                            <strong>{s.billDiscount.toFixed(2)}</strong>
                          </div>
                          <div className="regis-summary-chip">
                            <span>VAT</span>
                            <strong>{s.vat.toFixed(2)}</strong>
                          </div>
                          <div className="regis-summary-chip">
                            <span>หัก WHT</span>
                            <strong>{s.wht.toFixed(2)}</strong>
                          </div>
                          <div className="regis-summary-chip total">
                            <span>ยอดสุทธิ</span>
                            <strong>{s.total.toFixed(2)}</strong>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </div>
              ))}

              {/* แสดง "ไม่พบข้อมูล" เมื่อ filtered ว่าง */}
              {filteredEntries.length === 0 && (
                <div
                  style={{
                    gridColumn: "1 / -1",
                    textAlign: "center",
                    padding: "24px",
                    color: "#9ca3af",
                    fontSize: "14px",
                  }}
                >
                  ไม่พบข้อมูลที่ตรงกับเงื่อนไขการค้นหา
                </div>
              )}
            </div>
          </section>
        )}

        <RegistrationSidebar
          show={showSidebar}
          onHide={() => setShowSidebar(false)}
          regisId={selectedRegisId}
          entry={selectedEntry}
          defaultTab="edit"
          onUpdate={refreshRegisList}
          onSaved={refreshRegisList}
        />

        {selectedType && (
          <>
            <div
              className={`regis-drawer-backdrop ${isDrawerOpen ? "open" : ""}`}
              onClick={handleCloseDrawer}
            />
            <aside
              className={`regis-drawer ${isDrawerOpen ? "open" : ""}`}
              style={{ maxWidth: `${drawerWidth}px` }}
            >
              <div
                className="regis-drawer-resizer"
                onMouseDown={handleResizeMouseDown}
              />

              <div className="manual-panel">
                {/* HEADER */}
                <div className="manual-header">
                  <div>
                    <h5 className="manual-title mb-1">กรอกข้อมูลงานทะเบียน</h5>
                    <div className="d-flex flex-wrap align-items-center gap-2">
                      <span className="badge bg-primary-subtle text-primary fw-semibold px-3 py-2 rounded-pill">
                        {selectedType?.type_name ||
                          selectedType?.type_code ||
                          ""}
                      </span>

                      {manualForm.orderNo && (
                        <span className="badge bg-light text-secondary fw-semibold px-3 py-2 rounded-pill">
                          Order No. : {manualForm.orderNo}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="drawer-close-btn"
                    onClick={handleCloseDrawer}
                    aria-label="Close"
                  >
                    ✕
                  </button>
                </div>

                {/* STEP INDICATOR */}
                <ol className="regis-steps">
                  <li
                    className={`regis-step ${
                      currentStep === 1 ? "active" : ""
                    }`}
                    onClick={() => goToStep(1)}
                  >
                    <span className="regis-step-index">1</span>
                    <div className="regis-step-text">
                      <div className="regis-step-title">
                        เลือกบริษัท SME & โปรเจ็กต์
                      </div>
                      <div className="regis-step-sub">ข้อมูลหัวเอกสาร</div>
                    </div>
                  </li>

                  <li
                    className={`regis-step ${
                      currentStep === 2 ? "active" : ""
                    }`}
                    onClick={() => goToStep(2)}
                  >
                    <span className="regis-step-index">2</span>
                    <div className="regis-step-text">
                      <div className="regis-step-title">ข้อมูลลูกค้า</div>
                      <div className="regis-step-sub">
                        ชื่อ / เลขผู้เสียภาษี / ที่อยู่
                      </div>
                    </div>
                  </li>

                  <li
                    className={`regis-step ${
                      currentStep === 3 ? "active" : ""
                    }`}
                    onClick={() => goToStep(3)}
                  >
                    <span className="regis-step-index">3</span>
                    <div className="regis-step-text">
                      <div className="regis-step-title">
                        รายการสินค้า/บริการ
                      </div>
                      <div className="regis-step-sub">VAT · WHT · ส่วนลด</div>
                    </div>
                  </li>
                </ol>

                {/* ERROR LIST */}
                {formErrors.length > 0 && (
                  <div className="error-list" role="alert">
                    <div className="fw-semibold mb-1">
                      กรุณาตรวจสอบข้อมูลต่อไปนี้:
                    </div>
                    <ul className="mb-0 ps-3">
                      {formErrors.slice(0, 5).map((msg, idx) => (
                        <li key={idx}>{msg}</li>
                      ))}
                      {formErrors.length > 5 && (
                        <li>...และข้อผิดพลาดอื่นๆ อีก</li>
                      )}
                    </ul>
                  </div>
                )}

                {/* ข้อมูลคำขอ / โปรเจ็กต์ */}
                <section
                  ref={step1Ref}
                  className={`regis-form-section ${
                    currentStep === 1 ? "active" : "inactive"
                  }`}
                >
                  <div className="regis-form-section-header">
                    <div>
                      <h6 className="regis-form-section-title">
                        STEP 1 · ข้อมูลคำขอ / โปรเจ็กต์
                      </h6>
                      <p className="regis-form-section-description">
                        เลือกบริษัท SME และระบุชื่อโปรเจ็กต์ของงานนี้
                      </p>
                    </div>
                  </div>

                  <div className="card shadow-sm regis-card-section">
                    <div className="card-body">
                      <div className="row g-3">
                        {/* บริษัท SME */}
                        <div className="col-md-5">
                          <label className="form-label fw-semibold small regis-label">
                            บริษัท SME
                          </label>

                          <div className="d-flex gap-2">
                            <select
                              className="form-select form-select-sm"
                              value={manualForm.smeCompanyId}
                              onChange={(e) => {
                                handleFormChange(
                                  "smeCompanyId",
                                  e.target.value
                                );
                                setLinkCompanyError("");
                              }}
                            >
                              <option value="">-- เลือกบริษัท SME --</option>
                              {companies.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.company_name}
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              className="btn btn-outline-primary btn-sm"
                              onClick={handleLinkCompany}
                              disabled={linkingCompany}
                            >
                              {linkingCompany ? "กำลังเชื่อม..." : "เชื่อม"}
                            </button>
                          </div>

                          {linkCompanyError && (
                            <div className="small text-danger mt-1">
                              {linkCompanyError}
                            </div>
                          )}
                        </div>

                        {/* ORDER NO */}
                        <div className="col-md-4">
                          <label className="form-label fw-semibold small">
                            Order No.
                          </label>
                          <input
                            className="form-control form-control-sm"
                            value={manualForm.orderNo}
                            disabled
                          />
                        </div>

                        {/* ✅ Prepared By (Dropdown) */}
                        <div className="col-md-3">
                          <label className="form-label fw-semibold small regis-label">
                            Prepared By
                          </label>
                          <select
                            className="form-select form-select-sm"
                            value={manualForm.prepared}
                            onChange={(e) =>
                              handleFormChange("prepared", e.target.value)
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

                        {/* ชื่อโปรเจ็กต์ / งาน */}
                        <div className="col-md-8">
                          <label className="form-label fw-semibold small regis-label-required">
                            ชื่อโปรเจ็กต์ / งาน
                          </label>
                          <input
                            className="form-control form-control-sm"
                            value={manualForm.purpose}
                            onChange={(e) =>
                              handleFormChange("purpose", e.target.value)
                            }
                            placeholder="เช่น ต่ออายุ / ยื่นขอใหม่ / จดทะเบียน ฯลฯ"
                          />
                        </div>

                        {/* กำหนดวันแล้วเสร็จ */}
                        <div className="col-md-4">
                          <label className="form-label fw-semibold small">
                            กำหนดวันแล้วเสร็จ
                          </label>
                          <input
                            type="date"
                            className="form-control form-control-sm"
                            value={manualForm.dueDate}
                            onChange={(e) =>
                              handleFormChange("dueDate", e.target.value)
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </section>

                {/* ข้อมูลลูกค้า */}
                <section
                  ref={step2Ref}
                  className={`regis-form-section ${
                    currentStep === 2 ? "active" : "inactive"
                  }`}
                >
                  <div className="regis-form-section-header">
                    <div>
                      <h6 className="regis-form-section-title">
                        STEP 2 · ข้อมูลลูกค้า
                      </h6>
                      <p className="regis-form-section-description">
                        เลือกชื่อลูกค้า
                        ระบบจะเติมที่อยู่และเลขผู้เสียภาษีอัตโนมัติ
                      </p>
                    </div>
                  </div>

                  <div className="card shadow-sm regis-card-section">
                    <div className="card-body">
                      <div className="row g-3">
                        {/* ลูกค้า */}
                        <div className="col-md-5">
                          <label className="form-label fw-semibold small regis-label-required">
                            ลูกค้า
                          </label>
                          <select
                            className="form-select form-select-sm"
                            value={manualForm.customerId}
                            onChange={(e) =>
                              handleCustomerSelect(e.target.value)
                            }
                          >
                            <option value="">เลือกจากรายชื่อ</option>
                            {customers.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} {c.code ? `(${c.code})` : ""}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* เลขผู้เสียภาษี */}
                        <div className="col-md-3">
                          <label className="form-label fw-semibold small">
                            เลขผู้เสียภาษี
                          </label>
                          <input
                            className="form-control form-control-sm"
                            value={manualForm.customerTaxId}
                            onChange={(e) =>
                              handleFormChange("customerTaxId", e.target.value)
                            }
                          />
                        </div>
                      </div>

                      {/* ที่อยู่ */}
                      <div className="mt-3">
                        <label className="form-label fw-semibold small">
                          ที่อยู่ลูกค้า
                        </label>
                        <textarea
                          rows={2}
                          className="form-control form-control-sm"
                          value={manualForm.customerAddress}
                          onChange={(e) =>
                            handleFormChange("customerAddress", e.target.value)
                          }
                          placeholder="เลขที่ / แขวง / อำเภอ / จังหวัด / รหัสไปรษณีย์"
                        />
                      </div>
                    </div>
                  </div>
                </section>

                {/* รายการสินค้า/บริการ */}
                <section
                  ref={step3Ref}
                  className={`regis-form-section ${
                    currentStep === 3 ? "active" : "inactive"
                  }`}
                >
                  <div className="regis-form-section-header">
                    <div>
                      <h6 className="regis-form-section-title">
                        STEP 3 · รายการสินค้า/บริการ
                      </h6>
                      <p className="regis-form-section-description">
                        ระบุรายการ ค่าบริการ VAT WHT และส่วนลดแต่ละรายการ
                      </p>
                    </div>

                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0"
                      onClick={handleAddRow}
                    >
                      + เพิ่มแถว
                    </button>
                  </div>

                  <div className="card shadow-sm regis-card-section">
                    <div className="card-body p-2 p-md-3">
                      <div className="table-responsive regis-items-table-wrapper">
                        <table className="table table-sm table-bordered align-middle mb-2 regis-items-table">
                          <thead className="table-light text-center align-middle">
                            <tr>
                              <th>#</th>
                              <th>รหัสสินค้า/บัญชี</th>
                              <th>จำนวน</th>
                              <th>ราคา/หน่วย</th>
                              <th>ส่วนลด</th>
                              <th>WHT</th>
                              <th>WHT ค่า</th>
                              <th style={{ minWidth: "80px" }}>VAT</th>
                              <th>หมายเหตุ</th>
                              <th>ลบ</th>
                            </tr>
                          </thead>

                          <tbody>
                            {(lineItems.length > 0
                              ? lineItems
                              : [normalizeLineItem()]
                            ).map((row, idx, arr) => {
                              // ถ้าเป็นแถว description-only → แสดงเฉพาะ textarea สำหรับรายละเอียด
                              if (row.is_description_only) {
                                return (
                                  <tr key={idx}>
                                    <td colSpan={9}>
                                      <textarea
                                        className="form-control form-control-sm"
                                        placeholder="กรอกรายละเอียดเพิ่มเติม..."
                                        value={row.description}
                                        onChange={(e) =>
                                          handleLineChange(
                                            idx,
                                            "description",
                                            e.target.value
                                          )
                                        }
                                        style={{ minHeight: "60px" }}
                                      />
                                    </td>

                                    {/* DELETE BUTTON */}
                                    <td className="text-center">
                                      <button
                                        type="button"
                                        className="btn btn-outline-danger btn-sm"
                                        onClick={() => handleRemoveRow(idx)}
                                      >
                                        <i className="bi bi-trash"></i>
                                      </button>
                                    </td>
                                  </tr>
                                );
                              }

                              // ถ้าไม่ใช่ description-only → แสดงข้อมูลสินค้าปกติในตาราง
                              return (
                                <tr key={idx}>
                                  <td className="text-center small">
                                    {idx + 1}
                                  </td>

                                  {/* PRODUCT */}
                                  <td>
                                    <select
                                      className="form-select form-select-sm mb-1"
                                      value={row.product_code}
                                      onChange={(e) =>
                                        handleSelectCatalog(idx, e.target.value)
                                      }
                                    >
                                      <option value="">
                                        เลือกสินค้า/บริการ
                                      </option>
                                      {itemCatalog.map((it) => (
                                        <option key={it.code} value={it.code}>
                                          {it.code}{" "}
                                          {it.name ? `- ${it.name}` : ""}
                                        </option>
                                      ))}
                                    </select>

                                    <textarea
                                      rows={2}
                                      className="form-control form-control-sm"
                                      value={row.description}
                                      onChange={(e) =>
                                        handleLineChange(
                                          idx,
                                          "description",
                                          e.target.value
                                        )
                                      }
                                      placeholder="รายละเอียด..."
                                    />
                                  </td>

                                  {/* QTY */}
                                  <td>
                                    <input
                                      type="number"
                                      className="form-control form-control-sm text-end"
                                      value={displayValue(
                                        idx,
                                        "quantity",
                                        row.quantity
                                      )}
                                      onChange={(e) =>
                                        handleLineChange(
                                          idx,
                                          "quantity",
                                          Number(e.target.value)
                                        )
                                      }
                                      onFocus={(e) =>
                                        handleNumericFocus(
                                          idx,
                                          "quantity",
                                          row.quantity,
                                          e
                                        )
                                      }
                                      onBlur={handleNumericBlur}
                                    />
                                  </td>

                                  {/* PRICE */}
                                  <td>
                                    <input
                                      type="number"
                                      className="form-control form-control-sm text-end"
                                      value={displayValue(
                                        idx,
                                        "unit_price",
                                        row.unit_price
                                      )}
                                      onChange={(e) =>
                                        handleLineChange(
                                          idx,
                                          "unit_price",
                                          Number(e.target.value)
                                        )
                                      }
                                      onFocus={(e) =>
                                        handleNumericFocus(
                                          idx,
                                          "unit_price",
                                          row.unit_price,
                                          e
                                        )
                                      }
                                      onBlur={handleNumericBlur}
                                    />
                                  </td>

                                  {/* DISCOUNT */}
                                  <td>
                                    <input
                                      type="number"
                                      className="form-control form-control-sm text-end"
                                      value={displayValue(
                                        idx,
                                        "item_discount",
                                        row.item_discount
                                      )}
                                      onChange={(e) =>
                                        handleLineChange(
                                          idx,
                                          "item_discount",
                                          Number(e.target.value)
                                        )
                                      }
                                      onFocus={(e) =>
                                        handleNumericFocus(
                                          idx,
                                          "item_discount",
                                          row.item_discount,
                                          e
                                        )
                                      }
                                      onBlur={handleNumericBlur}
                                    />
                                  </td>

                                  {/* WHT MODE */}
                                  <td>
                                    <select
                                      className="form-select form-select-sm"
                                      value={row.item_wht_mode}
                                      onChange={(e) =>
                                        handleLineChange(
                                          idx,
                                          "item_wht_mode",
                                          e.target.value
                                        )
                                      }
                                    >
                                      <option value="none">ไม่มี</option>
                                      <option value="percent">%</option>
                                      <option value="amount">จำนวนเงิน</option>
                                    </select>
                                  </td>

                                  {/* WHT VALUE */}
                                  <td>
                                    <input
                                      type="number"
                                      className="form-control form-control-sm text-end"
                                      value={displayValue(
                                        idx,
                                        "item_wht_value",
                                        row.item_wht_value
                                      )}
                                      onChange={(e) =>
                                        handleLineChange(
                                          idx,
                                          "item_wht_value",
                                          Number(e.target.value)
                                        )
                                      }
                                      disabled={row.item_wht_mode === "none"}
                                      onFocus={(e) =>
                                        handleNumericFocus(
                                          idx,
                                          "item_wht_value",
                                          row.item_wht_value,
                                          e
                                        )
                                      }
                                      onBlur={handleNumericBlur}
                                    />
                                  </td>

                                  {/* VAT */}
                                  <td>
                                    <select
                                      className="form-select form-select-sm vat-select"
                                      value={
                                        row.item_vat_percent === null ||
                                        row.item_vat_percent === undefined
                                          ? ""
                                          : String(row.item_vat_percent)
                                      }
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        const next =
                                          val === "" ? null : Number(val);
                                        handleLineChange(
                                          idx,
                                          "item_vat_percent",
                                          next
                                        );
                                      }}
                                    >
                                      <option value="">-</option>
                                      {vatInputOptions.map((v) => (
                                        <option key={v} value={v}>
                                          {v}%
                                        </option>
                                      ))}
                                    </select>
                                  </td>

                                  {/* REMARK */}
                                  <td>
                                    <input
                                      type="text"
                                      className="form-control form-control-sm"
                                      value={row.remark}
                                      onChange={(e) =>
                                        handleLineChange(
                                          idx,
                                          "remark",
                                          e.target.value
                                        )
                                      }
                                    />
                                  </td>

                                  {/* DELETE */}
                                  <td className="text-center">
                                    {arr.length > 1 && (
                                      <button
                                        type="button"
                                        className="btn btn-outline-danger btn-sm"
                                        onClick={() =>
                                          confirmDelete().then(
                                            (ok) => ok && handleRemoveRow(idx)
                                          )
                                        }
                                      >
                                        <i className="bi bi-trash" />
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                        <div className="mt-2 d-flex gap-2">
                          <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            onClick={handleAddRow}
                          >
                            + เพิ่มแถว (สินค้า)
                          </button>

                          <button
                            type="button"
                            className="btn btn-outline-primary btn-sm"
                            onClick={handleAddDescriptionOnly}
                          >
                            + เพิ่มรายละเอียด (ข้อความ)
                          </button>
                        </div>

                        <datalist id="vat-options-list">
                          <option value="" label="-" />
                          {vatInputOptions.map((v) => (
                            <option key={v} value={v} />
                          ))}
                        </datalist>
                      </div>

                      {/* SUMMARY */}
                      <div className="row g-2 mt-2 regis-summary-row-inline">
                        <div className="col-md-3">
                          <div className="input-group input-group-sm">
                            <span className="input-group-text">
                              ส่วนลดทั้งบิล
                            </span>
                            <input
                              type="number"
                              className="form-control text-end"
                              value={billDiscount}
                              onChange={(e) =>
                                setBillDiscount(Number(e.target.value))
                              }
                            />
                          </div>
                        </div>

                        <div className="col-md-2">
                          <div className="summary-box">
                            <span>รวมเงิน</span>
                            <strong>{summary.subtotal.toFixed(2)}</strong>
                          </div>
                        </div>

                        <div className="col-md-2">
                          <div className="summary-box">
                            <span>VAT</span>
                            <strong>{summary.vat.toFixed(2)}</strong>
                          </div>
                        </div>

                        <div className="col-md-2">
                          <div className="summary-box">
                            <span>WHT</span>
                            <strong>{summary.wht.toFixed(2)}</strong>
                          </div>
                        </div>

                        <div className="col-md-3">
                          <div className="summary-box summary-highlight">
                            <span>ยอดสุทธิ</span>
                            <strong>{summary.total.toFixed(2)}</strong>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>

                {/* ===== ACTION BAR STICKY ===== */}
                <div className="regis-actions-bar">
                  <div className="regis-actions-bar-inner">
                    <div className="regis-actions-info">
                      <span className="regis-actions-label">ยอดสุทธิ</span>
                      <span className="regis-actions-amount">
                        {summary.total.toFixed(2)} บาท
                      </span>
                    </div>

                    <div className="regis-actions-buttons">
                      <button
                        className="btn btn-outline-secondary btn-sm"
                        type="button"
                        onClick={handleFormClear}
                        disabled={saving}
                      >
                        เคลียร์ฟอร์ม
                      </button>
                      <button
                        className="btn btn-primary btn-sm"
                        type="button"
                        onClick={handleFormSave}
                        disabled={saving}
                      >
                        {saving ? "กำลังบันทึก..." : "บันทึกงานทะเบียน"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </aside>
          </>
        )}
      </div>
    </div>
  );
}
