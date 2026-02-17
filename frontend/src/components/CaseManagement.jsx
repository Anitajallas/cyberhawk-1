import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Users, UserCheck, Search, Loader2, CheckCircle } from 'lucide-react';
import Toast from './Toast';
import { isAdmin } from '../utils/auth';

const CaseManagement = () => {
    const [cases, setCases] = useState([]);
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

    useEffect(() => {
        // Redirect if not admin
        if (!isAdmin()) {
            window.location.href = '/';
            return;
        }
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const token = localStorage.getItem('cyberhawk_token');
            const [casesRes, usersRes] = await Promise.all([
                axios.get(`${import.meta.env.VITE_API_URL}/api/admin/cases`, {
                    headers: { Authorization: `Bearer ${token}` }
                }),
                axios.get(`${import.meta.env.VITE_API_URL}/api/admin/users`, {
                    headers: { Authorization: `Bearer ${token}` }
                })
            ]);
            setCases(casesRes.data);
            setUsers(usersRes.data);
        } catch (err) {
            console.error("Failed to fetch data", err);
            showToast("Failed to load data", "error");
        } finally {
            setLoading(false);
        }
    };

    const handleAssign = async (caseId, userId) => {
        try {
            const token = localStorage.getItem('cyberhawk_token');
            await axios.patch(
                `${import.meta.env.VITE_API_URL}/api/admin/cases/${caseId}/assign`,
                { assigned_to: userId || null },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            showToast("Case assignment updated", "success");
            fetchData(); // Refresh
        } catch (err) {
            console.error("Assignment failed", err);
            showToast("Failed to assign case", "error");
        }
    };

    const showToast = (message, type = 'success') => {
        setToast({ show: true, message, type });
        setTimeout(() => setToast({ ...toast, show: false }), 3000);
    };

    const filteredCases = cases.filter(c =>
        c.case_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.primary_subject.toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (loading) {
        return (
            <div className="flex items-center justify-center h-96">
                <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
            </div>
        );
    }

    return (
        <div className="p-6">
            <Toast {...toast} />

            {/* Header */}
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-white flex items-center gap-3">
                    <Users className="w-7 h-7 text-cyan-400" />
                    Case Assignment Management
                </h1>
                <p className="text-slate-400 text-sm mt-1">Assign cases to analysts across the team</p>
            </div>

            {/* Search */}
            <div className="mb-4 relative">
                <Search className="absolute left-3 top-2.5 w-5 h-5 text-slate-500" />
                <input
                    type="text"
                    placeholder="Search cases by number, title, or subject..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-12 glass-input"
                />
            </div>

            {/* Cases Table */}
            <div className="glass-panel rounded-xl border border-white/10 overflow-hidden">
                <table className="w-full">
                    <thead className="bg-white/5">
                        <tr>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Case #</th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Title</th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Subject</th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Creator</th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Assigned To</th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Status</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {filteredCases.map((caseItem) => (
                            <tr key={caseItem.id} className="hover:bg-white/5 transition-colors">
                                <td className="px-4 py-3 text-sm font-mono text-cyan-400">{caseItem.case_number}</td>
                                <td className="px-4 py-3 text-sm text-white">{caseItem.title}</td>
                                <td className="px-4 py-3 text-sm text-slate-300">{caseItem.primary_subject}</td>
                                <td className="px-4 py-3 text-sm text-slate-400">{caseItem.creator_email}</td>
                                <td className="px-4 py-3">
                                    <select
                                        value={caseItem.assigned_to || ''}
                                        onChange={(e) => handleAssign(caseItem.id, e.target.value ? parseInt(e.target.value) : null)}
                                        className="glass-input text-sm py-1.5"
                                    >
                                        <option value="">Unassigned</option>
                                        {users.map(user => (
                                            <option key={user.id} value={user.id}>
                                                {user.email}
                                            </option>
                                        ))}
                                    </select>
                                </td>
                                <td className="px-4 py-3">
                                    <span className={`px-2 py-1 rounded text-xs font-medium ${caseItem.status === 'OPEN' ? 'bg-green-500/20 text-green-400' :
                                            caseItem.status === 'CLOSED' ? 'bg-slate-500/20 text-slate-400' :
                                                'bg-amber-500/20 text-amber-400'
                                        }`}>
                                        {caseItem.status}
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                {filteredCases.length === 0 && (
                    <div className="p-8 text-center text-slate-500">
                        No cases found
                    </div>
                )}
            </div>
        </div>
    );
};

export default CaseManagement;
