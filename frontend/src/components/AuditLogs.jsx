import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Shield, Clock, Search, Globe, User as UserIcon, AlertCircle, ChevronDown, ChevronUp, FileText } from 'lucide-react';
import Toast from './Toast';

const AuditLogs = () => {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isAdmin, setIsAdmin] = useState(false);
    const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
    const [expandedRow, setExpandedRow] = useState(null);

    useEffect(() => {
        const token = localStorage.getItem('cyberhawk_token');
        if (token) {
            try {
                const base64Url = token.split('.')[1];
                const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
                const jsonPayload = decodeURIComponent(window.atob(base64).split('').map(function (c) {
                    return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
                }).join(''));

                const payload = JSON.parse(jsonPayload);
                const role = payload.role || 'Analyst';
                const adminStatus = role.toUpperCase().includes('ADMIN');
                setIsAdmin(adminStatus);

                if (adminStatus) {
                    fetchLogs();
                } else {
                    setLoading(false);
                }
            } catch (e) {
                console.error("Failed to decode token", e);
                setLoading(false);
            }
        }
    }, []);

    const fetchLogs = async () => {
        try {
            const token = localStorage.getItem('cyberhawk_token');
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/admin/audit-logs`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setLogs(response.data);
            setLoading(false);
        } catch (err) {
            console.error("Failed to fetch audit logs", err);
            setToast({ show: true, message: 'Failed to authorize audit access', type: 'error' });
            setLoading(false);
        }
    };

    const toggleRow = (id) => {
        setExpandedRow(expandedRow === id ? null : id);
    };

    const getActionColor = (action) => {
        if (action.includes('DELETE')) return 'text-red-400 bg-red-500/10 border-red-500/20';
        if (action.includes('CREATE') || action.includes('ADD') || action.includes('LINK') || action.includes('TRIGGER')) return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
        if (action.includes('LOGIN')) return 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20';
        if (action.includes('VIEW')) return 'text-blue-400 bg-blue-500/10 border-blue-500/20';
        return 'text-slate-400 bg-slate-500/10 border-slate-500/20';
    };

    if (!isAdmin && !loading) {
        return (
            <div className="flex flex-col items-center justify-center p-12 glass-panel border border-white/10 rounded-xl space-y-4">
                <AlertCircle className="w-16 h-16 text-amber-500 animate-pulse" />
                <h2 className="text-2xl font-bold text-white">Access Restricted</h2>
                <p className="text-slate-400 text-center max-w-md">
                    You do not have the required security clearing (Administrator) to view system audit logs. This incident has been recorded.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-6 animate-fade-in-up">
            {toast.show && (
                <Toast
                    message={toast.message}
                    type={toast.type}
                    onClose={() => setToast({ ...toast, show: false })}
                />
            )}

            <div className="flex justify-between items-center pb-6 border-b border-white/5">
                <div>
                    <h2 className="text-2xl font-bold text-white tracking-wide flex items-center gap-3">
                        <Shield className="w-8 h-8 text-indigo-500" />
                        System Audit Logs
                    </h2>
                    <p className="text-slate-400 text-sm mt-1 ml-11">Complete chain of custody and activity tracking</p>
                </div>
            </div>

            <div className="glass-panel border border-white/10 rounded-xl overflow-hidden">
                {loading ? (
                    <div className="p-12 flex justify-center items-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500"></div>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-white/10 bg-slate-900/50">
                                    <th className="p-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Time</th>
                                    <th className="p-4 text-xs font-bold text-slate-400 uppercase tracking-wider">User</th>
                                    <th className="p-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Action</th>
                                    <th className="p-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Resource</th>
                                    <th className="p-4 text-xs font-bold text-slate-400 uppercase tracking-wider">IP Address</th>
                                    <th className="p-4"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {logs.map((log) => (
                                    <React.Fragment key={log.id}>
                                        <tr className="hover:bg-white/5 transition-colors cursor-pointer" onClick={() => toggleRow(log.id)}>
                                            <td className="p-4 whitespace-nowrap">
                                                <div className="flex items-center gap-2 text-slate-300">
                                                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                                                    <span className="text-sm font-mono">
                                                        {new Date(log.timestamp).toLocaleString()}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="p-4">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-6 h-6 rounded-full bg-slate-800 flex items-center justify-center">
                                                        <UserIcon className="w-3 h-3 text-slate-400" />
                                                    </div>
                                                    <span className="text-sm text-white">{log.user_email}</span>
                                                </div>
                                            </td>
                                            <td className="p-4">
                                                <span className={`text-[10px] font-bold px-2 py-1 rounded border uppercase tracking-widest ${getActionColor(log.action)}`}>
                                                    {log.action}
                                                </span>
                                            </td>
                                            <td className="p-4">
                                                <div className="flex items-center gap-2">
                                                    <FileText className="w-3.5 h-3.5 text-slate-500" />
                                                    <span className="text-sm text-slate-300 capitalize">
                                                        {log.resource_type || '-'}: {log.resource_id?.slice(0, 8) || '-'}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="p-4">
                                                <div className="flex items-center gap-2 text-slate-500">
                                                    <Globe className="w-3.5 h-3.5" />
                                                    <span className="text-sm font-mono">{log.ip_address}</span>
                                                </div>
                                            </td>
                                            <td className="p-4 text-right">
                                                {expandedRow === log.id ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                                            </td>
                                        </tr>
                                        {expandedRow === log.id && (
                                            <tr className="bg-slate-900/40">
                                                <td colSpan="6" className="p-4 border-l-4 border-indigo-500">
                                                    <div className="space-y-2">
                                                        <h4 className="text-xs font-bold text-indigo-400 uppercase tracking-widest">Metadata / Parameters</h4>
                                                        <pre className="text-xs text-slate-400 bg-slate-950 p-3 rounded-lg overflow-x-auto font-mono">
                                                            {JSON.stringify(log.details, null, 2)}
                                                        </pre>
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                    </React.Fragment>
                                ))}
                                {logs.length === 0 && (
                                    <tr>
                                        <td colSpan="6" className="p-12 text-center text-slate-500 italic">
                                            No audit logs found. System activities will appear here as they occur.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};

export default AuditLogs;
