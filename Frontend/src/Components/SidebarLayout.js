import React from 'react';
import Sidebar from './Sidebar';

/**
 * Provides a shared application layout that renders the persistent Sidebar once
 * and exposes a flex container for page level content.
 */
export default function SidebarLayout({ children }) {
  return (
    <div className="sidebar-layout">
      <Sidebar />
      <div className="sidebar-layout__content">{children}</div>
    </div>
  );
}
