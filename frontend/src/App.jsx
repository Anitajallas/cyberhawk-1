import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import MainLayout from './components/layout/MainLayout';
import Dashboard from './components/Dashboard';
import Watchlist from './components/Watchlist';
import Login from './components/Login';
import History from './components/History';
import Cases from './components/Cases';
import CaseDetails from './components/CaseDetails';
import Settings from './components/Settings';
import InvestigationDetails from './components/InvestigationDetails';
import Forensics from './components/Forensics';
import Team from './components/Team';
import AuditLogs from './components/AuditLogs';
import CaseManagement from './components/CaseManagement';
import Analytics from './components/Analytics';
import setupAxiosInterceptors from './utils/axiosConfig';

// A simple simulated Auth Guard
const ProtectedRoute = ({ children }) => {
    const token = localStorage.getItem('cyberhawk_token');
    if (!token) {
        return <Navigate to="/login" replace />;
    }
    return children;
};

// Wrapper to use hooks outside of Router? No, App is inside browser router in main.jsx usually?
// Checking main.jsx.... NO. main.jsx renders <App />. App renders <BrowserRouter>.
// So we cannot use useNavigate in App check.
// We must put the interceptor inside a child component OR just use window.location.href in the interceptor (which we did).
// So just calling it outside or in useEffect in App is fine.

function App() {
    useEffect(() => {
        setupAxiosInterceptors();
    }, []);

    return (
        <BrowserRouter>
            <Routes>
                <Route path="/login" element={<Login />} />

                <Route path="/" element={
                    <ProtectedRoute>
                        <MainLayout />
                    </ProtectedRoute>
                }>
                    <Route index element={<Dashboard />} />
                    <Route path="watchlist" element={<Watchlist />} />
                    <Route path="forensics" element={<Forensics />} />
                    <Route path="history" element={<History />} />
                    <Route path="investigations/:id" element={<InvestigationDetails />} />
                    <Route path="cases" element={<Cases />} />
                    <Route path="cases/:id" element={<CaseDetails />} />
                    <Route path="team" element={<Team />} />
                    <Route path="audit-logs" element={<AuditLogs />} />
                    <Route path="case-management" element={<CaseManagement />} />
                    <Route path="analytics" element={<Analytics />} />
                    <Route path="settings" element={<Settings />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </BrowserRouter>
    );
}

export default App;
