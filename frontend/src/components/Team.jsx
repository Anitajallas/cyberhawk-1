
import React, { useState, useEffect } from 'react';
import { Users, Shield, UserPlus, MoreVertical, Edit2, Lock, AlertTriangle } from 'lucide-react';
import Toast from './Toast';

const Team = () => {
    const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
    const [currentUser, setCurrentUser] = useState({ role: 'Analyst' });
    const [isAdmin, setIsAdmin] = useState(false);

    useEffect(() => {
        // Check current user role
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
                setCurrentUser({ role });
                setIsAdmin(role.toUpperCase().includes('ADMIN'));
            } catch (e) {
                console.error("Failed to decode token", e);
            }
        }
    }, []);

    // Mock Data
    const [users] = useState([
        { id: 1, name: 'Anitajallas 24', email: 'anitajallas+24@gmail.com', role: 'Senior Analyst', clearance: 'L3-ALPHA', status: 'Active', lastActive: 'Now' },
        { id: 2, name: 'David Miller', email: 'd.miller@police.gov.ng', role: 'Field Agent', clearance: 'L2-BRAVO', status: 'Active', lastActive: '2h ago' },
        { id: 3, name: 'Sarah Connor', email: 's.connor@police.gov.ng', role: 'Forensics Lead', clearance: 'L4-ECHO', status: 'In Mission', lastActive: '1d ago' },
        { id: 4, name: 'System Admin', email: 'admin@police.gov.ng', role: 'Administrator', clearance: 'L5-OMEGA', status: 'Active', lastActive: '5m ago' },
    ]);

    const handleEdit = () => {
        if (!isAdmin) {
            setToast({ show: true, message: 'Access Denied: Administrative privileges required', type: 'error' });
            return;
        }
        setToast({ show: true, message: 'User management workflow coming soon', type: 'info' });
    };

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
                        <Users className="w-8 h-8 text-cyan-500" />
                        Bureau Personnel
                    </h2>
                    <p className="text-slate-400 text-sm mt-1 ml-11">Manage agents, roles, and clearance levels</p>
                </div>
                {isAdmin ? (
                    <button
                        onClick={handleEdit}
                        className="bg-cyan-600 hover:bg-cyan-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 shadow-lg shadow-cyan-500/20"
                    >
                        <UserPlus className="w-4 h-4" />
                        Add Agent
                    </button>
                ) : (
                    <div className="flex items-center gap-2 px-3 py-1 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-full text-xs font-mono uppercase tracking-wider h-fit">
                        <Lock className="w-3 h-3" />
                        Read Only
                    </div>
                )}
            </div>

            <div className="glass-panel border border-white/10 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-white/10 bg-slate-900/50">
                                <th className="p-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Agent</th>
                                <th className="p-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Role</th>
                                <th className="p-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Clearance</th>
                                <th className="p-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Status</th>
                                {isAdmin && <th className="p-4 text-xs font-bold text-slate-400 uppercase tracking-wider text-right">Actions</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {users.map((user) => (
                                <tr key={user.id} className="hover:bg-white/5 transition-colors group">
                                    <td className="p-4">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-full bg-cyan-900/30 border border-cyan-500/20 flex items-center justify-center text-xs font-bold text-cyan-400 font-mono">
                                                {user.name.substring(0, 2).toUpperCase()}
                                            </div>
                                            <div>
                                                <p className="text-sm font-medium text-white">{user.name}</p>
                                                <p className="text-xs text-slate-500">{user.email}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="p-4">
                                        <span className="text-sm text-slate-300 bg-slate-800 px-2 py-1 rounded border border-white/5">
                                            {user.role}
                                        </span>
                                    </td>
                                    <td className="p-4">
                                        <div className="flex items-center gap-1.5">
                                            <Shield className="w-3 h-3 text-emerald-400" />
                                            <span className="text-sm font-mono text-emerald-400">{user.clearance}</span>
                                        </div>
                                    </td>
                                    <td className="p-4">
                                        <div className="flex items-center gap-2">
                                            <span className={`w-1.5 h-1.5 rounded-full ${user.status === 'Active' ? 'bg-emerald-400 animate-pulse' :
                                                    user.status === 'In Mission' ? 'bg-amber-400' : 'bg-slate-500'
                                                }`}></span>
                                            <span className="text-sm text-slate-400">{user.status}</span>
                                        </div>
                                    </td>
                                    {isAdmin && (
                                        <td className="p-4 text-right">
                                            <button
                                                onClick={handleEdit}
                                                className="p-2 hover:bg-slate-700 rounded text-slate-400 hover:text-white transition-colors"
                                            >
                                                <MoreVertical className="w-4 h-4" />
                                            </button>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Placeholder for Role Matrix or Audit Log */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="glass-panel p-6 rounded-xl border border-white/10 opacity-60">
                    <div className="flex items-center gap-3 mb-4">
                        <Lock className="w-5 h-5 text-slate-400" />
                        <h3 className="text-lg font-bold text-white">Access Control Matrix</h3>
                    </div>
                    <p className="text-sm text-slate-500">
                        Configure granular permissions for investigations, evidence access, and report generation based on clearance levels.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default Team;
