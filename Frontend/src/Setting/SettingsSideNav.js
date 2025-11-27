import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AiOutlineTeam
} from "react-icons/ai";
import { FaRegBuilding, FaChartBar, FaUserFriends, FaClipboardList, FaUsersCog, FaUserPlus, FaUserEdit, FaUserShield } from "react-icons/fa";
import { TbChartRadar, TbContract } from "react-icons/tb";
import { BsChevronRight, BsChevronDown } from "react-icons/bs";
import "../Setting/SettingsSideNav.css";
import { isPathAllowedForRole } from "../Components/accessControl";
import { FaFileSignature } from "react-icons/fa";

export default function SettingsSideNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const role = (typeof window !== 'undefined' && window.localStorage && localStorage.getItem('role')) || '';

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
      serviceContract: "Service Contract",
      team: "Team Management",
      company: "Company Management",
      coa: "Chart of Accounts",
      coasub: "Chart of Account Sub",
      customer: "Customer",
      logs: "Logs",
      role: "User Settings",
      manageUsers: "Manage Users",
      userProfile: "User Profile",
      registrationWork: "Registration Works",
    },
    th: {
      header: "ตั้งค่า",
      serviceContract: "สัญญาการบริการ",
      team: "จัดการทีม",
      company: "จัดการบริษัท",
      coa: "ผังบัญชี",
      coasub: "ผังบัญชีย่อย",
      customer: "ลูกค้า",
      logs: "บันทึกระบบ",
      role: "สิทธิ์การใช้งาน",
      manageUsers: "จัดการผู้ใช้",
      userProfile: "โปรไฟล์ผู้ใช้",
      registrationWork: "จัดการงานทะเบียน",
    },
  }), []);

  const items = useMemo(() => {
    const roleLc = (role || '').trim().toLowerCase();
    const base = [
      { key: "serviceContract", label: STR[language]?.serviceContract || STR.en.serviceContract, icon: <TbContract />, path: "/service-contract" },
      { key: "team", label: STR[language]?.team || STR.en.team, icon: <AiOutlineTeam />, path: "/team-management" },
      { key: "company", label: STR[language]?.company || STR.en.company, icon: <FaRegBuilding />, path: "/CRUDSMECompany" },
      { key: "coa", label: STR[language]?.coa || STR.en.coa, icon: <TbChartRadar />, path: "/ChartOfAccounts" },
      { key: "coasub", label: STR[language]?.coasub || STR.en.coasub, icon: <FaChartBar />, path: "/ChartOfAccountSub" },
      { key: "customer", label: STR[language]?.customer || STR.en.customer, icon: <FaUserFriends />, path: "/CustomerCRUD" },
      { key: "logs", label: STR[language]?.logs || STR.en.logs, icon: <FaClipboardList />, path: "/logsviewer" },
      {
        key: "registration-work",
        label: STR[language]?.registrationWork || STR.en.registrationWork,
        icon: <FaFileSignature />,
        path: "/registration-work"
      },
    ].filter((it) => isPathAllowedForRole(roleLc, it.path));

    const roleChildrenAll = [
      // Show User Profile here for non-member roles (members see it in profile panel)
      ...(roleLc !== 'member' ? [
        { key: "user-profile", label: STR[language]?.userProfile || STR.en.userProfile, icon: <FaUserEdit />, path: "/user-profile" },
      ] : []),
      // Admin/Head-only: Intern Access Control page
      ...((roleLc === 'admin' || roleLc === 'head') ? [
        { key: "intern-access", label: 'Intern Access', icon: <FaUserShield />, path: "/intern-access" },
      ] : []),
      { key: "manage-users", label: STR[language]?.manageUsers || STR.en.manageUsers, icon: <FaUserPlus />, path: "/manage-users" },
    ];
    const roleChildren = roleChildrenAll
      .filter((child) => (child.key === 'manage-users' ? roleLc === 'admin' : true))
      .filter((child) => isPathAllowedForRole(roleLc, child.path));

    if (roleChildren.length > 0) {
      base.push({ key: "role", label: STR[language]?.role || STR.en.role, icon: <FaUsersCog />, children: roleChildren });
    }
    return base;
  }, [STR, language, role]);

  const isActive = (p) => location.pathname === p;
  const [openKeys, setOpenKeys] = useState({ role: false });

  // Ensure User Settings collapses on these routes
  useEffect(() => {
    if (location.pathname === '/user-profile' || location.pathname === '/manage-users') {
      setOpenKeys((s) => ({ ...s, role: false }));
    }
  }, [location.pathname]);

  return (
    <aside className="settings-side-nav">
      <div className="ssn-header">{STR[language]?.header || STR.en.header}</div>
      <ul className="ssn-list">
        {items.map((it) => (
          <li key={it.key}>
            {it.children ? (
              <>
                <button
                  type="button"
                  className={`ssn-item ${openKeys[it.key] ? "active" : ""}`}
                  onClick={() => setOpenKeys((s) => ({ ...s, [it.key]: !s[it.key] }))}
                >
                  <span className="icon">{it.icon}</span>
                  <span className="label">{it.label}</span>
                  <BsChevronDown className={`chev ${openKeys[it.key] ? 'open' : ''}`} />
                </button>
                {openKeys[it.key] && (
                  <ul className="ssn-sublist">
                    {it.children.map((child) => (
                      <li key={child.key}>
                        <button
                          type="button"
                          className={`ssn-item ${isActive(child.path) ? "active" : ""}`}
                          onClick={() => {
                            navigate(child.path);
                            // Collapse the dropdown after navigation
                            setOpenKeys((s) => ({ ...s, [it.key]: false }));
                            if (typeof window !== 'undefined' && window.innerWidth <= 992) {
                              window.dispatchEvent(new CustomEvent('settings-nav-close'));
                            }
                          }}
                        >
                          <span className="icon">{child.icon}</span>
                          <span className="label">{child.label}</span>
                          <BsChevronRight className="chev" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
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
            )}
          </li>
        ))}
      </ul>
    </aside>
  );
}
