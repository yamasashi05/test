// App.js
import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Dashboard from './Components/Dashboard';
import Login from './Components/AuthForm';
import Logout from './Components/Logout';
import OCRDropzone from './Components/OCRDropzone';
import OCRResults from './Components/OcrResultsPage';
import Employee from './Components/Employee';
import { useNavigate } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import VerifyEmailPage from './Components/VerifyEmailPage'; // หรือที่คุณเก็บไว้
import ResetPasswordPage from './Components/ResetPasswordPage';
import OcrResultDocs from './Components/OcrResultDocs';
import './App.css';
import OcrResultTaxCert from './Components/OcrResultTaxCert';
import ComparePage from './Components/ComparePage';
import AdminUserPage from './Components/AdminUserPage';
import OcrCreditTransactionsPage from './Components/OcrCreditTransactionsPage';
import AdminChat from './Components/AdminChat';
import KBankOCRUploader from './Components/KBankOCRUploader';
import DashboardForMonth from './Components/DashboardForMonth';
import UploadPreviewExcel from './Components/UploadPreviewExcel';
// import Sidebar from './Components/Sidebar';
import './index.css'; // หรือ App.css ที่มี dark-mode styles
import Dashboardsme from './Sme/Dashboardsme';

function App() {
  const token = localStorage.getItem('token');
  const role = localStorage.getItem('role');
  const navigate = useNavigate();


  return (

    <div className="container-fluid py-3">
      {/* <Sidebar /> */}
      <div className="stars"></div>

      <div className="d-flex justify-content-between align-items-center px-3 mb-3">
        {/* <h4 className="mb-0">📊 ระบบติดตามและ OCR</h4> */}
        {/* {token && <Logout />} */}
        {/* <h1>helloworld</h1> */}
      </div>

      <Routes>
        <Route
          path="/login"
          element={<Login onAuthSuccess={() => navigate('/dashboard')} />}
        />

        <Route
          path="/dashboard/:year"
          element={
            token ? (
              role === 'admin' ? <Dashboard /> : <Employee />
            ) : (
              <Navigate to="/login" />
            )
          }
        />
        <Route
          path="/ocr"
          element={token ? <OCRDropzone /> : <Navigate to="/login" />}
        />
        <Route
          path="/ocr-results"
          element={token ? <OCRResults /> : <Navigate to="/login" />}
        />
        <Route
          path="/ocr-results-taxcert"
          element={token ? <OcrResultTaxCert /> : <Navigate to="/login" />}
        />
        <Route
          path="/comparepage"
          element={token ? <ComparePage /> : <Navigate to="/login" />}
        />
        <Route
          path="/adminpage"
          element={token ? <AdminUserPage /> : <Navigate to="/login" />}
        />
        <Route
          path="/dashboardsme"
          element={token ? <Dashboardsme /> : <Navigate to="/login" />}
        />
        <Route
          path="/credit"
          element={token ? <OcrCreditTransactionsPage /> : <Navigate to="/login" />}
        />
        <Route
          path="/adminchat"
          element={token ? <AdminChat /> : <Navigate to="/login" />}
        />
        <Route
          path="/reconcile"
          element={token ? <UploadPreviewExcel /> : <Navigate to="/login" />}
        />
        <Route
          path="/bankstatement"
          element={token ? <KBankOCRUploader /> : <Navigate to="/login" />}
        />
        <Route
          path="/dashboardformonth"
          element={token ? <DashboardForMonth /> : <Navigate to="/login" />}
        />
        <Route path="/ocr-results-doc" element={token ? <OcrResultDocs /> : <Navigate to="/login" />} />
        <Route path="/" element={<Navigate to="/dashboard/2024" />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

      </Routes>
    </div>

  );
  // return (
  //     <Dashboard/>
  // )
}

export default App;