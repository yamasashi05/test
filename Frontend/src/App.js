// React & Router
import React from "react";
import {
  useNavigate,
  useLocation,
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

// CSS
import "./App.css";

// Components - General
import Dashboard from "./Accounting/Dashboard";
import Login from "./Components/AuthForm";
import Logout from "./Components/Logout";
import OCRDropzone from "./OCR/OCRDropzone";
import OCRResults from "./OCR/OcrResultsPage";
import OcrResultTaxCert from "./OCR/OcrResultTaxCert";
import OcrResultDocs from "./OCR/OcrResultDocs";
import Employee from "./Components/Employee";
import ComparePage from "./Components/ComparePage";
import AdminUserPage from "./Setting/AdminUserPage";
import OcrCreditTransactionsPage from "./OCR/OcrCreditTransactionsPage";
import AdminChat from "./Components/AdminChat";
import OCRUploader from "./OCR/OCRUploader";
import HistoryBank from "./OCR/HistoryBank";
import DashboardForMonth from "./Accounting/DashboardForMonth";
import ServiceContract from "./Setting/ServiceContract";
import UploadPreviewExcel from "./Components/UploadPreviewExcel";
import VerifyEmailPage from "./Components/VerifyEmailPage"; // หรือที่คุณเก็บไว้
import ResetPasswordPage from "./Components/ResetPasswordPage";
import MyTimesheetPage from "./Report/MyTimesheetPage";
import TimesheetDashboard from './Report/TimesheetDashboard';
import NotFound from './Components/NotFound';
import SettingsPage from './Setting/SettingsPage';
import UserProfilePage from './Setting/UserProfilePage';
import SidebarLayout from './Components/SidebarLayout';
import { isPathAllowedForRole } from './Components/accessControl';
import { syncInternAccessCache } from './Components/internAccessClient';
import RegistrationWork from "./Setting/RegistrationWork";
import RegistrationPaperPage from "./Accounting/RegistrationPaperPage";
import AiAnalyzeExcel from "./Ai/AiAnalyzeExcel";



// Sme Components
import Dashboardsme from './Setting/Dashboardsme';
import ChartOfAccounts from './Setting/ChartOfAccounts';
import ChartOfAccountSub from './Setting/ChartOfAccountSub';
import CRUDSMECompany from './Setting/CRUDSMECompany';
import CustomerCRUD from './Setting/CustomerCRUD';
import LogViewer from './Setting/LogViewer'; // Assuming you have a LogViewer component  
import CompanyDashboard from './Finance/CompanyDashboard'; // Assuming you have a CompanyDashboard component
import TeamUsers from './Setting/TeamUsers'; // Assuming you have a TeamUsers component
import NavDashboard from './Finance/TabNavigation '; // Assuming you have a NavbarWithSidebar component
import TeamDashboard from './Sme/TeamDashboard'; // Assuming you have a TeamDashboard component
import InternAccessControl from './Setting/InternAccessControl';

//Registration
import Registration from "./Accounting/Registration";

// Experience
import AIAgent from "./Ai/AIAgent";

// Sales Pages
import QuotationPage from "./Finance/QuotationPage";
import InvoicePage from "./Finance/InvoicePage";
import ReceiptPage from "./Finance/ReceiptPage";
import CreditNotePage from "./Finance/CreditNotePage";
import QuotationPaperPage from "./Finance/QuotationPaperPage";
import InvoicePaperPage from "./Finance/InvoicePaperPage";
import ReceiptPaperPage from "./Finance/ReceiptPaperPage";
import CreditNotePaperPage from "./Finance/CreditNotePaperPage";
import CustomersPage from "./Finance/CustomersPage";
import LineGroup from "./Line/LineGroup"; // Assuming you have a LineGroup component
import AIAssistantPage from "./Ai/AIAssistantPage";
import BugTracking from "./Tracking/BugTracking";
import ReportBug from "./Tracking/ReportBug";
import InternDashboard from './InternDashboard/InternDashboard';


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
  '/verify-email',
  '/reset-password',
  '/invoice',
  '/quotation',
  '/receipt',
  '/credit-note',
  '/intern-access',
];

// import Sidebar from './Components/Sidebar';
// import InvoicePage from './pages/sales/InvoicePage';
// import ReceiptPage from './pages/sales/ReceiptPage';
// import CreditNotePage from './pages/sales/CreditNotePage';
// import CustomerPage from './pages/sales/CustomerPage';

function App() {
  const token = localStorage.getItem('token');
  const role = (localStorage.getItem('role') || '').trim().toLowerCase();
  const navigate = useNavigate();
  const location = useLocation();

  const shouldShowAIAgent = React.useMemo(() => {
    const currentPath = location.pathname || "";
    return !HIDE_AI_AGENT_PATHS.some(
      (path) => currentPath === path || currentPath.startsWith(`${path}/`)
    );
  }, [location.pathname]);

  React.useEffect(() => {
    if (!token) return;
    if (role !== 'intern') return;
    const username = localStorage.getItem('username') || '';
    syncInternAccessCache({ token, username }).catch((err) => {
      console.warn('Failed to refresh intern access cache', err);
    });
  }, [token, role]);


  const renderProtected = (element, options = {}) => {
    const { includeSidebar = true } = options;
    if (!token) {
      return <Navigate to="/login" replace />;
    }
    // Role-based path access guard
    const currentPath = location.pathname || '/';
    if (!isPathAllowedForRole(role, currentPath)) {
      return <Navigate to="/my-timesheet" replace />;
    }

    return includeSidebar ? <SidebarLayout>{element}</SidebarLayout> : element;
  };

  return (
    <main className="app-shell container-fluid">
      <Routes>
        {/* Auth & Main */}
        <Route path="/" element={<Navigate to="/my-timesheet" />} />
        <Route path="*" element={<NotFound />} />
        <Route
          path="/login"
          element={<Login onAuthSuccess={() => navigate("/my-timesheet")} />}
        />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/logout" element={<Logout />} />

        {/* Accounting */}
        <Route
          path="/registration"
          element={renderProtected(<Registration />)}
        />

        <Route
          path="/dashboardformonth"
          element={renderProtected(<DashboardForMonth />)}
        />
        <Route
          path="/dashboard/:year"
          element={renderProtected((role === 'admin' || role === 'head') ? <Dashboard /> : <Employee />)}
        />
        <Route
          path="/registration-paper/:id"
          element={<RegistrationPaperPage />}
        />



        {/* AI */}
        <Route
          path="/ai-assistant"
          element={renderProtected(<AIAssistantPage />)}
        />

        <Route 
        path="/AiAnalyzeExcel"
        element={renderProtected(<AiAnalyzeExcel />)} />

        {/*Settings */}
        <Route
          path="/service-contract"
          element={renderProtected(<ServiceContract />)}
        />
        <Route path="/settings" element={renderProtected(<SettingsPage />)} />
        <Route
          path="/user-profile"
          element={renderProtected(<UserProfilePage />)}
        />
        <Route
          path="/manage-users"
          element={renderProtected((role === 'admin') ? <AdminUserPage /> : <Navigate to="/" replace />)}
        />
        <Route
          path="/intern-access"
          element={renderProtected((role === 'admin' || role === 'head') ? <InternAccessControl /> : <Navigate to="/" replace />)}
        />
        <Route path="/logsviewer" element={renderProtected(<LogViewer />)} />
        <Route
          path="/ChartOfAccounts"
          element={renderProtected(<ChartOfAccounts />)}
        />
        <Route
          path="/ChartOfAccountSub"
          element={renderProtected(<ChartOfAccountSub />)}
        />
        <Route
          path="/CRUDSMECompany"
          element={renderProtected(<CRUDSMECompany />)}
        />
        <Route
          path="/CustomerCRUD"
          element={renderProtected(<CustomerCRUD />)}
        />
        <Route
          path="/team-management"
          element={renderProtected(<Dashboardsme />)}
        />
        <Route
          path="/registration-work"
          element={renderProtected(<RegistrationWork />)}
        />

        {/* Report */}
        <Route
          path="/my-timesheet"
          element={renderProtected(<MyTimesheetPage />)}
        />
        <Route
          path="/timesheet-dashboard"
          element={renderProtected(<TimesheetDashboard />)}
        />

        {/* OCR */}
        <Route path="/ocr" element={renderProtected(<OCRDropzone />)} />
        <Route path="/ocr-results" element={renderProtected(<OCRResults />)} />
        <Route
          path="/ocr-results-taxcert"
          element={renderProtected(<OcrResultTaxCert />)}
        />
        <Route
          path="/ocr-results-doc"
          element={renderProtected(<OcrResultDocs />)}
        />
        <Route path="/comparepage" element={renderProtected(<ComparePage />)} />
        <Route
          path="/credit"
          element={renderProtected(<OcrCreditTransactionsPage />)}
        />
        <Route
          path="/reconcile"
          element={renderProtected(<UploadPreviewExcel />)}
        />
        <Route
          path="/bankstatement"
          element={renderProtected(<OCRUploader />)}
        />
        <Route
          path="/history/:bankType"
          element={renderProtected(<HistoryBank />)}
        />

        {/* Finance */}
        <Route path="/:companyId/navdashboard" element={<NavDashboard />} />
        <Route
          path="/:companyId/sme-dashboard"
          element={<CompanyDashboard />}
        />
        <Route
          path="/:companyId/sales/quotations"
          element={renderProtected(<QuotationPage />, {
            includeSidebar: false,
          })}
        />
        <Route
          path="/:companyId/sales/invoices"
          element={renderProtected(<InvoicePage />, { includeSidebar: false })}
        />
        <Route
          path="/:companyId/sales/receipts"
          element={renderProtected(<ReceiptPage />, { includeSidebar: false })}
        />
        <Route
          path="/:companyId/sales/credit-notes"
          element={renderProtected(<CreditNotePage />, {
            includeSidebar: false,
          })}
        />
        <Route
          path="/:companyId/sales/customers"
          element={renderProtected(<CustomersPage />, {
            includeSidebar: false,
          })}
        />
        <Route path="/quotation/:id/print" element={<QuotationPaperPage />} />
        <Route path="/invoice/:id/print" element={<InvoicePaperPage />} />
        <Route path="/receipt/:id/print" element={<ReceiptPaperPage />} />
        <Route
          path="/credit-note/:id/print"
          element={<CreditNotePaperPage />}
        />

        {/* Line */}
        <Route path="/linegroup" element={renderProtected(<LineGroup />)} />

        {/*Teams*/}
        <Route path="/team-users" element={renderProtected(<TeamUsers />)} />
        <Route path="/adminchat" element={renderProtected(<AdminChat />)} />
        <Route
          path="/teams/dashboardt"
          element={renderProtected(<TeamDashboard />)}
        />
        {/* Intern Dashboard */}
        <Route
          path="/intern-dashboard"
          element={renderProtected(<InternDashboard />)}
        />


        {/* Bug Tracking */}
        <Route path="/bugtracking" element={renderProtected(<BugTracking />)} />
        <Route path="/reportbug" element={renderProtected(<ReportBug />)} />

        {/*
        <Route path="/:id/sales/invoices" element={token ? <InvoicePage /> : <Navigate to="/login" />} />
        <Route path="/:id/sales/receipts" element={token ? <ReceiptPage /> : <Navigate to="/login" />} />
        <Route path="/:id/sales/credit-notes" element={token ? <CreditNotePage /> : <Navigate to="/login" />} />
        <Route path="/:id/sales/customers" element={token ? <CustomerPage /> : <Navigate to="/login" />} />
        */}
      </Routes>
      {/*shouldShowAIAgent && <AIAgent />*/}
    </main>
  );
  // return (
  //     <Dashboard/>
  // )
}

export default App;
