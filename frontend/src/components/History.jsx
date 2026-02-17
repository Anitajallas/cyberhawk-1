import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Search, MoreVertical, Eye, Trash2, Loader2, Download } from 'lucide-react';
import Modal from './Modal';

const History = () => {
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    const navigate = useNavigate();

    // UI State
    const [activeMenuId, setActiveMenuId] = useState(null);
    const menuRef = useRef(null);

    // Modal State
    const [deleteModal, setDeleteModal] = useState({ isOpen: false, id: null });

    // Click outside to close menu
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                setActiveMenuId(null);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const fetchHistory = async () => {
        try {
            const token = localStorage.getItem('cyberhawk_token');
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/history`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setHistory(response.data);
        } catch (err) {
            console.error("Failed to fetch history");
        } finally {
            setLoading(false);
        }
    };

    // Polling for updates every 5 seconds
    useEffect(() => {
        fetchHistory();
        const interval = setInterval(fetchHistory, 5000);
        return () => clearInterval(interval);
    }, []);

    // Actions
    const handleDeleteClick = (id) => {
        setDeleteModal({ isOpen: true, id });
        setActiveMenuId(null);
    };

    const handleViewDetails = (item) => {
        navigate(`/investigations/${item.id}`);
    };

    const confirmDelete = async () => {
        const id = deleteModal.id;
        setDeleteModal({ isOpen: false, id: null });
        try {
            const token = localStorage.getItem('cyberhawk_token');
            await axios.delete(`${import.meta.env.VITE_API_URL}/api/investigations/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setHistory(history.filter(item => item.id !== id));
        } catch (err) {
            alert("Failed to record.");
        }
    };

    const handleExport = () => {
        const headers = ["Timestamp", "Target Identifier", "Type", "Status"];
        const rows = filteredHistory.map(item => [
            new Date(item.created_at).toLocaleString(),
            item.query_value,
            item.query_type,
            item.status
        ]);

        const csvContent = [
            headers.join(","),
            ...rows.map(row => row.map(cell => `"${(cell || '').replace(/"/g, '""')}"`).join(","))
        ].join("\n");

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `investigation_logs_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const filteredHistory = history.filter(item =>
        (item.query_value || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.query_type || '').toLowerCase().includes(searchTerm.toLowerCase())
    );

    const getStatusStyle = (status) => {
        switch (status) {
            case 'COMPLETED': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
            case 'PROCESSING': return 'bg-blue-500/10 text-blue-400 border-blue-500/20 animate-pulse';
            case 'QUEUED': return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
            case 'FAILED': return 'bg-red-500/10 text-red-400 border-red-500/20';
            default: return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
        }
    };

    return (
        <div className="space-y-6 animate-fade-in-up">
            {/* Delete Confirmation Modal */}
            <Modal
                isOpen={deleteModal.isOpen}
                onClose={() => setDeleteModal({ isOpen: false, id: null })}
                title="Delete Record"
                confirmText="Delete"
                cancelText="Cancel"
                onConfirm={confirmDelete}
                type="danger"
            >
                <p className="text-white">Are you sure you want to remove this investigation log? This action is irreversible.</p>
            </Modal>

            <div className="flex justify-between items-center pb-6 border-b border-white/5">
                <div>
                    <h2 className="text-2xl font-bold text-white tracking-wide">Investigation Logs</h2>
                    <p className="text-slate-400 text-sm mt-1">Audit trail of all target acquisitions</p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={handleExport}
                        className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 border border-white/5"
                        title="Export to CSV"
                    >
                        <Download className="w-4 h-4" />
                        Export
                    </button>
                    <div className="relative">
                        <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                        <input
                            type="text"
                            placeholder="Filter logs..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="bg-slate-900 border border-white/10 rounded-lg pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-cyan-500/50 w-64"
                        />
                    </div>
                </div>
            </div>

            <div className="glass-panel rounded-xl overflow-hidden border border-white/5 min-h-[400px]">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-slate-900/50 border-b border-white/5">
                            <th className="p-4 text-xs font-mono text-slate-400 uppercase tracking-wider pl-6">Timestamp</th>
                            <th className="p-4 text-xs font-mono text-slate-400 uppercase tracking-wider">Target Identifier</th>
                            <th className="p-4 text-xs font-mono text-slate-400 uppercase tracking-wider">Type</th>
                            <th className="p-4 text-xs font-mono text-slate-400 uppercase tracking-wider">Status</th>
                            <th className="p-4 text-xs font-mono text-slate-400 uppercase tracking-wider text-right pr-6">Action</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {loading ? (
                            <tr><td colSpan="5" className="p-12 text-center text-slate-500"><Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />Loading Intelligence Data...</td></tr>
                        ) : filteredHistory.length === 0 ? (
                            <tr><td colSpan="5" className="p-12 text-center text-slate-500">No records found matching your filter.</td></tr>
                        ) : (
                            filteredHistory.map((item) => (
                                <tr
                                    key={item.id}
                                    onClick={() => handleViewDetails(item)}
                                    className="hover:bg-white/5 transition-colors group cursor-pointer"
                                >
                                    <td className="p-4 text-sm text-slate-300 font-mono pl-6">
                                        {new Date(item.created_at).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                    </td>
                                    <td className="p-4 text-sm text-white font-medium">{item.query_value}</td>
                                    <td className="p-4">
                                        <span className="px-2 py-1 rounded text-[10px] font-mono uppercase bg-slate-800 text-slate-300 border border-white/10">
                                            {item.query_type}
                                        </span>
                                    </td>
                                    <td className="p-4">
                                        <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wide border ${getStatusStyle(item.status)}`}>
                                            {item.status}
                                        </span>
                                    </td>
                                    <td className="p-4 text-right pr-6 relative">
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setActiveMenuId(activeMenuId === item.id ? null : item.id);
                                            }}
                                            className="text-slate-500 hover:text-white p-2 hover:bg-white/10 rounded-lg transition-colors"
                                        >
                                            <MoreVertical className="w-4 h-4" />
                                        </button>

                                        {/* Dropdown Menu */}
                                        {activeMenuId === item.id && (
                                            <div
                                                ref={menuRef}
                                                className="absolute right-8 top-12 w-48 bg-slate-900 border border-white/10 rounded-xl shadow-xl z-50 overflow-hidden animate-fade-in-up"
                                            >
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); handleViewDetails(item); }}
                                                    className="w-full text-left px-4 py-3 text-sm text-slate-300 hover:text-white hover:bg-white/5 flex items-center gap-2 border-b border-white/5"
                                                >
                                                    <Eye className="w-4 h-4" />
                                                    View Details
                                                </button>
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); handleDeleteClick(item.id); }}
                                                    className="w-full text-left px-4 py-3 text-sm text-red-400 hover:text-red-300 hover:bg-red-500/10 flex items-center gap-2"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                    Delete Log
                                                </button>
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default History;
