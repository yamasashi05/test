import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AiOutlineTeam
} from "react-icons/ai";
import { FaRegBuilding, FaChartBar, FaUserFriends, FaClipboardList, FaUsersCog } from "react-icons/fa";
import { TbChartRadar } from "react-icons/tb";
import { BsChevronRight } from "react-icons/bs";
import "../Setting/SettingsSideNav.css";

export default function SettingsSideNav() {
  const navigate = useNavigate();
  const location = useLocation();

  // Track UI language (sync with Sidebar language toggle)
  const [language, setLanguage] = useState(() => localStorage.getItem("language") || "th");

  useEffect(() => {
    const onLangEvt = (e) => setLanguage(e.detail || localStorage.getItem("language") || "th");
    const onStorage = (e) => { if (e.key === "language") setLanguage(e.newValue || "th"); };
    window.addEventListener("language-changed", onLangEvt);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("language-changed", onLangEvt);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const STR = useMemo(() => ({
    en: {
      header: "Settings",
      team: "Team Management",
      company: "Company Management",
      coa: "Chart of Accounts",
      coasub: "Chart of Account Sub",
      customer: "Customer",
      logs: "Logs",
      role: "Role Permission",
    },
    th: {
      header: "ตั้งค่า",
      team: "จัดการทีม",
      company: "จัดการบริษัท",
      coa: "ผังบัญชี",
      coasub: "ผังบัญชีย่อย",
      customer: "ลูกค้า",
      logs: "บันทึกระบบ",
      role: "สิทธิ์การใช้งาน",
    },
  }), []);

  const items = useMemo(() => ([
    { key: "team", label: STR[language]?.team || STR.en.team, icon: <AiOutlineTeam />, path: "/dashboardsme" },
    { key: "company", label: STR[language]?.company || STR.en.company, icon: <FaRegBuilding />, path: "/CRUDSMECompany" },
    { key: "coa", label: STR[language]?.coa || STR.en.coa, icon: <TbChartRadar />, path: "/ChartOfAccounts" },
    { key: "coasub", label: STR[language]?.coasub || STR.en.coasub, icon: <FaChartBar />, path: "/ChartOfAccountSub" },
    { key: "customer", label: STR[language]?.customer || STR.en.customer, icon: <FaUserFriends />, path: "/CustomerCRUD" },
    { key: "logs", label: STR[language]?.logs || STR.en.logs, icon: <FaClipboardList />, path: "/logsviewer" },
    { key: "role", label: STR[language]?.role || STR.en.role, icon: <FaUsersCog />, path: "/adminpage" },
  ]), [STR, language]);

  const isActive = (p) => location.pathname === p;

  return (
    <aside className="settings-side-nav">
      <div className="ssn-header">{STR[language]?.header || STR.en.header}</div>
      <ul className="ssn-list">
        {items.map((it) => (
          <li key={it.key}>
            <button
              type="button"
              className={`ssn-item ${isActive(it.path) ? "active" : ""}`}
              onClick={() => {
                navigate(it.path);
                if (typeof window !== 'undefined' && window.innerWidth <= 992) {
                  window.dispatchEvent(new CustomEvent('settings-nav-close'));
                }
              }}
            >
              <span className="icon">{it.icon}</span>
              <span className="label">{it.label}</span>
              <BsChevronRight className="chev" />
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
