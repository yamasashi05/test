import React from "react";
import Sidebar from "../Components/Sidebar";

export default function SettingsPage() {
  return (
    <div className="container py-4" style={{ maxWidth: 1100, marginTop: 80 }}>
      <Sidebar />
      {/* Intentional: page hosts only the SettingsSideNav beside main Sidebar */}
    </div>
  );
}

