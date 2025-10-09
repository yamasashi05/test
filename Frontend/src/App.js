// React & Router
import React from 'react';
import { useNavigate, useLocation, BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';

// CSS & Bootstrap
import 'bootstrap/dist/css/bootstrap.min.css';
import './App.css';
import './index.css'; // หรือ App.css ที่มี dark-mode styles

// Components - General
import Dashboard from './Accounting/Dashboard';
import Login from './Components/AuthForm';
import Logout from './Components/Logout';
import OCRDropzone from './OCR/OCRDropzone';
import OCRResults from './OCR/OcrResultsPage';
import OcrResultTaxCert from './OCR/OcrResultTaxCert';
import OcrResultDocs from './OCR/OcrResultDocs';
import Employee from './Components/Employee';
import ComparePage from './Components/ComparePage';
import AdminUserPage from './Components/AdminUserPage';
import OcrCreditTransactionsPage from './OCR/OcrCreditTransactionsPage';
import AdminChat from './Components/AdminChat';
import OCRUploader from './OCR/OCRUploader';
import HistoryBank from './OCR/HistoryBank';
import DashboardForMonth from './Accounting/DashboardForMonth';
import ServiceContract from './Accounting/ServiceContract';
import UploadPreviewExcel from './Components/UploadPreviewExcel';
import VerifyEmailPage from './Components/VerifyEmailPage'; // หรือที่คุณเก็บไว้
import ResetPasswordPage from './Components/ResetPasswordPage';
import MyTimesheetPage from "./Report/MyTimesheetPage";
import TimesheetDashboard from './Report/TimesheetDashboard';
import NotFound from './Components/NotFound';
import SettingsPage from './Setting/SettingsPage';
import UserProfilePage from './Setting/UserProfilePage';

// Sme Components
import Dashboardsme from './Sme/Dashboardsme';
import ChartOfAccounts from './Sme/ChartOfAccounts';
import ChartOfAccountSub from './Sme/ChartOfAccountSub';
import CRUDSMECompany from './Sme/CRUDSMECompany';
import CustomerCRUD from './Sme/CustomerCRUD';
import LogViewer from './Sme/LogViewer'; // Assuming you have a LogViewer component  
import CompanyDashboard from './Sme/CompanyDashboard'; // Assuming you have a CompanyDashboard component
import TeamUsers from './Sme/TeamUsers'; // Assuming you have a TeamUsers component
import NavDashboard from './Dev/TabNavigation '; // Assuming you have a NavbarWithSidebar component
import TeamDashboard from './Sme/TeamDashboard'; // Assuming you have a TeamDashboard component

//Registration
import Registration from './Accounting/Registration'

// Experience
<<<<<<< HEAD
import AIAgent from './Components/AIAgent';
=======
import AIAgentButton from './Components/AIAgentButton';
>>>>>>> parent of 59019dd (Revert "Merge remote-tracking branch 'origin/feature/prefix-frontend' into feature/financeemail")

// Sales Pages
import QuotationPage from './pages/sales/QuotationPage';
import InvoicePage from './pages/sales/InvoicePage';
import ReceiptPage from './pages/sales/ReceiptPage';
import CreditNotePage from './pages/sales/CreditNotePage';
import QuotationPaperPage from './pages/sales/QuotationPaperPage';
import InvoicePaperPage from './pages/sales/InvoicePaperPage';
import ReceiptPaperPage from './pages/sales/ReceiptPaperPage';
import CreditNotePaperPage from './pages/sales/CreditNotePaperPage';
import CustomersPage from './pages/sales/CustomersPage';
import LineGroup from './pages/sales/LineGroup'; // Assuming you have a LineGroup component
import AIAssistantPage from './pages/AIAssistantPage';

const HIDE_AI_AGENT_PATHS = [
  '/login',
  '/logout',
  '/settings',
  '/user-profile',
  '/team-management',
  '/CRUDSMECompany',
  '/ChartOfAccounts',
  '/ChartOfAccountSub',
  '/CustomerCRUD',
  '/logsviewer',
  '/manage-users',
  '/ai-assistant',
];


// import Sidebar from './Components/Sidebar';
// import InvoicePage from './pages/sales/InvoicePage';
// import ReceiptPage from './pages/sales/ReceiptPage';
// import CreditNotePage from './pages/sales/CreditNotePage';
// import CustomerPage from './pages/sales/CustomerPage';

function App() {
  const token = localStorage.getItem('token');
  const role = localStorage.getItem('role');
  const navigate = useNavigate();
  const location = useLocation();

  const shouldShowAIAgent = React.useMemo(() => {
    const currentPath = location.pathname || '';
    return !HIDE_AI_AGENT_PATHS.some((path) =>
      currentPath === path || currentPath.startsWith(`${path}/`)
    );
  }, [location.pathname]);



  return (
    <div className="container-fluid py-3">
      {/* <Sidebar /> */}

      <div className="d-flex justify-content-between align-items-center px-3 mb-3">
        {/* <h4 className="mb-0">📊 ระบบติดตามและ OCR</h4> */}
        {/* {token && <Logout />} */}
        {/* <h1>helloworld</h1> */}
      </div>

      <Routes>
        {/* Auth & Main */}
        <Route path="/login" element={<Login onAuthSuccess={() => navigate('/my-timesheet')} />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/" element={<Navigate to="/my-timesheet" />} />
        <Route path="/logout" element={<Logout />} />
        <Route path="/ai-assistant" element={token ? <AIAssistantPage /> : <Navigate to="/login" />} />
        <Route path="*" element={<NotFound />} />

        {/* Dashboard & SME */}
        <Route path="/dashboard/:year" element={token ? (role === 'admin' ? <Dashboard /> : <Employee />) : <Navigate to="/login" />} />
        <Route path="/dashboardformonth" element={token ? <DashboardForMonth /> : <Navigate to="/login" />} />
        <Route path="/service-contract" element={token ? <ServiceContract /> : <Navigate to="/login" />} />
        <Route path="/team-management" element={token ? <Dashboardsme /> : <Navigate to="/login" />} />
        <Route path="/ChartOfAccounts" element={token ? <ChartOfAccounts /> : <Navigate to="/login" />} />
        <Route path="/ChartOfAccountSub" element={token ? <ChartOfAccountSub /> : <Navigate to="/login" />} />
        <Route path="/CRUDSMECompany" element={token ? <CRUDSMECompany /> : <Navigate to="/login" />} />
        <Route path="/CustomerCRUD" element={token ? <CustomerCRUD /> : <Navigate to="/login" />} />
        <Route path="/:companyId/sme-dashboard" element={<CompanyDashboard />} />
        <Route path="/team-users" element={token ? <TeamUsers /> : <Navigate to="/login" />} />
        <Route path="/manage-users" element={token ? <AdminUserPage /> : <Navigate to="/login" />} />
        <Route path="/logsviewer" element={token ? <LogViewer /> : <Navigate to="/login" />} />
        <Route path="/adminchat" element={token ? <AdminChat /> : <Navigate to="/login" />} />
        <Route path="/:companyId/navdashboard" element={<NavDashboard />} />
        <Route path="/teams/dashboardt" element={<TeamDashboard />} />
        <Route path="/my-timesheet" element={token ? <MyTimesheetPage /> : <Navigate to="/login" />} />
        <Route path="/timesheet-dashboard" element={token ? <TimesheetDashboard /> : <Navigate to="/login" />} />
        <Route path="/registration" element={token ? <Registration /> : <Navigate to="/login" />} />
        <Route path="/settings" element={token ? <SettingsPage /> : <Navigate to="/login" />} />
        <Route path="/user-profile" element={token ? <UserProfilePage /> : <Navigate to="/login" />} />
        {/* OCR & Compare */}
        <Route path="/ocr" element={token ? <OCRDropzone /> : <Navigate to="/login" />} />
        <Route path="/ocr-results" element={token ? <OCRResults /> : <Navigate to="/login" />} />
        <Route path="/ocr-results-taxcert" element={token ? <OcrResultTaxCert /> : <Navigate to="/login" />} />
        <Route path="/ocr-results-doc" element={token ? <OcrResultDocs /> : <Navigate to="/login" />} />
        <Route path="/comparepage" element={token ? <ComparePage /> : <Navigate to="/login" />} />
        <Route path="/credit" element={token ? <OcrCreditTransactionsPage /> : <Navigate to="/login" />} />
        <Route path="/reconcile" element={token ? <UploadPreviewExcel /> : <Navigate to="/login" />} />
        <Route path="/bankstatement" element={token ? <OCRUploader /> : <Navigate to="/login" />} />
        <Route path="/history/:bankType" element={token ? <HistoryBank /> : <Navigate to="/login" />} />


        {/* Sales Pages */}
        <Route path="/:companyId/sales/quotations" element={token ? <QuotationPage /> : <Navigate to="/login" />} />
        <Route path="/:companyId/sales/invoices" element={token ? <InvoicePage /> : <Navigate to="/login" />} />
        <Route path="/:companyId/sales/receipts" element={token ? <ReceiptPage /> : <Navigate to="/login" />} />
        <Route path="/:companyId/sales/credit-notes" element={token ? <CreditNotePage /> : <Navigate to="/login" />} />
        <Route path="/:companyId/sales/customers" element={token ? <CustomersPage /> : <Navigate to="/login" />} />
        <Route path="/quotation/:id/print" element={<QuotationPaperPage />} />
        <Route path="/invoice/:id/print" element={<InvoicePaperPage />} />
        <Route path="/receipt/:id/print" element={<ReceiptPaperPage />} />
        <Route path="/credit-note/:id/print" element={<CreditNotePaperPage />} />

        {/* {LineGroup} */}
        <Route path="/linegroup" element={token ? <LineGroup /> : <Navigate to="/login" />} />


        {/*
        <Route path="/:id/sales/invoices" element={token ? <InvoicePage /> : <Navigate to="/login" />} />
        <Route path="/:id/sales/receipts" element={token ? <ReceiptPage /> : <Navigate to="/login" />} />
        <Route path="/:id/sales/credit-notes" element={token ? <CreditNotePage /> : <Navigate to="/login" />} />
        <Route path="/:id/sales/customers" element={token ? <CustomerPage /> : <Navigate to="/login" />} />
        */}
      </Routes>
<<<<<<< HEAD
      {shouldShowAIAgent && <AIAgent />}
=======
      <AIAgentButton />
>>>>>>> parent of 59019dd (Revert "Merge remote-tracking branch 'origin/feature/prefix-frontend' into feature/financeemail")
    </div>
  );
  // return (
  //     <Dashboard/>
  // )
}

export default App;
