import React, { useMemo } from "react";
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

  const items = useMemo(() => ([
    { key: "team", label: "Team Management", icon: <AiOutlineTeam />, path: "/dashboardsme" },
    { key: "company", label: "Company Management", icon: <FaRegBuilding />, path: "/CRUDSMECompany" },
    { key: "coa", label: "Chart of Accounts", icon: <TbChartRadar />, path: "/ChartOfAccounts" },
    { key: "coasub", label: "Chart of Account Sub", icon: <FaChartBar />, path: "/ChartOfAccountSub" },
    { key: "customer", label: "Customer", icon: <FaUserFriends />, path: "/CustomerCRUD" },
    { key: "logs", label: "Logs", icon: <FaClipboardList />, path: "/logsviewer" },
    { key: "role", label: "Role Permission", icon: <FaUsersCog />, path: "/adminpage" },
  ]), []);

  const isActive = (p) => location.pathname === p;

  return (
    <aside className="settings-side-nav">
      <div className="ssn-header">Settings</div>
      <ul className="ssn-list">
        {items.map((it) => (
          <li key={it.key}>
            <button
              type="button"
              className={`ssn-item ${isActive(it.path) ? "active" : ""}`}
              onClick={() => navigate(it.path)}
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
