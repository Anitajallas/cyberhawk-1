import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
    FolderOpen, FileText, Plus, Loader2, Trash2, Eye,
    AlertTriangle, Database, Calendar, User as UserIcon, Edit3,
    GitMerge, CheckSquare, Square, Info, Search, Download
} from 'lucide-react';
import Modal from './Modal';
import Toast from './Toast';

const Cases = () => {
    const navigate = useNavigate();
    const [cases, setCases] = useState([]);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(null);
    const [confirmModal, setConfirmModal] = useState({ isOpen: false, id: null });
    const [createModal, setCreateModal] = useState(false);
    const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

    // Multi-Case Correlation State
    const [selectedCases, setSelectedCases] = useState([]);
    const [correlationModal, setCorrelationModal] = useState(false);

    // Search State
    const [searchTerm, setSearchTerm] = useState('');

    // New Case Form State
    const [newCase, setNewCase] = useState({
        title: '',
        description: '',
        primary_subject: ''
    });

    useEffect(() => {
        fetchCases();
    }, []);

    const fetchCases = async () => {
        try {
            const token = localStorage.getItem('cyberhawk_token');
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/cases`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setCases(response.data);
        } catch (err) {
            console.error("Failed to fetch cases");
            showToast("Failed to load case files", "error");
        } finally {
            setLoading(false);
        }
    };

    const showToast = (message, type = 'success') => {
        setToast({ show: true, message, type });
    };

    const toggleCaseSelection = (e, id) => {
        e.stopPropagation();
        setSelectedCases(prev =>
            prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]
        );
    };

    const handleCreateCase = async () => {
        if (!newCase.title || !newCase.primary_subject) {
            showToast("Title and Primary Subject are required", "error");
            return;
        }

        try {
            const token = localStorage.getItem('cyberhawk_token');
            const response = await axios.post(
                `${import.meta.env.VITE_API_URL}/api/cases`,
                newCase,
                { headers: { Authorization: `Bearer ${token}` } }
            );

            showToast(`Case ${response.data.case_number} created successfully`, "success");
            setCreateModal(false);
            setNewCase({ title: '', description: '', primary_subject: '' });
            fetchCases();
        } catch (err) {
            console.error("Failed to create case", err);
            showToast("Failed to create case file", "error");
        }
    };

    const handleDeleteClick = (e, id) => {
        e.stopPropagation();
        setConfirmModal({ isOpen: true, id });
    };

    const confirmDelete = async () => {
        const id = confirmModal.id;
        setConfirmModal({ isOpen: false, id: null });
        setActionLoading(id);

        try {
            const token = localStorage.getItem('cyberhawk_token');
            await axios.delete(`${import.meta.env.VITE_API_URL}/api/cases/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setCases(cases.filter(c => c.id !== id));
            showToast("Case file deleted successfully", "success");
        } catch (err) {
            console.error("Delete failed:", err);
            showToast("Failed to delete case file", "error");
        } finally {
            setActionLoading(null);
        }
    };

    const handleViewCase = (caseId) => {
        navigate(`/cases/${caseId}`);
    };

    const getStatusConfig = (status) => {
        switch (status) {
            case 'OPEN':
                return { color: 'text-blue-400 bg-blue-500/10 border-blue-500/20', label: 'Open' };
            case 'UNDER_INVESTIGATION':
                return { color: 'text-amber-400 bg-amber-500/10 border-amber-500/20', label: 'Under Investigation' };
            case 'CLOSED':
                return { color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20', label: 'Closed' };
            case 'ARCHIVED':
                return { color: 'text-slate-400 bg-slate-500/10 border-slate-500/20', label: 'Archived' };
            default:
                return { color: 'text-slate-400 bg-slate-700 border-slate-600', label: status };
        }
    };

    const filteredCases = cases.filter(c =>
        c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.primary_subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (c.case_number && c.case_number.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    const handleExport = () => {
        const headers = ["Case Number", "Title", "Primary Subject", "Status", "Created At"];
        const rows = filteredCases.map(c => [
            c.case_number || 'N/A',
            c.title,
            c.primary_subject,
            c.status,
            new Date(c.created_at).toLocaleString()
        ]);

        const csvContent = [
            headers.join(","),
            ...rows.map(row => row.map(cell => `"${(cell || '').replace(/"/g, '""')}"`).join(","))
        ].join("\n");

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `case_files_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className="space-y-6 animate-fade-in-up">

            {/* Toast */}
            {toast.show && (
                <Toast
                    message={toast.message}
                    type={toast.type}
                    onClose={() => setToast({ ...toast, show: false })}
                />
            )}

            {/* Delete Confirmation Modal */}
            <Modal
                isOpen={confirmModal.isOpen}
                onClose={() => setConfirmModal({ isOpen: false, id: null })}
                title="Confirm Deletion"
                confirmText="Delete Case"
                cancelText="Cancel"
                onConfirm={confirmDelete}
                type="danger"
            >
                <div className="space-y-2">
                    <p className="font-bold text-white">Are you sure you want to permanently delete this case file?</p>
                    <p className="text-sm text-slate-400">
                        This will remove the case file but all linked investigations will remain in your history.
                    </p>
                </div>
            </Modal>

            {/* Create Case Modal */}
            <Modal
                isOpen={createModal}
                onClose={() => setCreateModal(false)}
                title="Create New Case File"
                confirmText="Create Case"
                cancelText="Cancel"
                onConfirm={handleCreateCase}
                type="info"
            >
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-slate-300 mb-2">
                            Case Title <span className="text-red-400">*</span>
                        </label>
                        <input
                            type="text"
                            value={newCase.title}
                            onChange={(e) => setNewCase({ ...newCase, title: e.target.value })}
                            className="w-full bg-slate-900 border border-white/10 p-3 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                            placeholder="e.g., Cybercrime Investigation - John Doe"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-300 mb-2">
                            Primary Subject <span className="text-red-400">*</span>
                        </label>
                        <input
                            type="text"
                            value={newCase.primary_subject}
                            onChange={(e) => setNewCase({ ...newCase, primary_subject: e.target.value })}
                            className="w-full bg-slate-900 border border-white/10 p-3 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                            placeholder="e.g., John Doe"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-300 mb-2">
                            Description (Optional)
                        </label>
                        <textarea
                            value={newCase.description}
                            onChange={(e) => setNewCase({ ...newCase, description: e.target.value })}
                            className="w-full bg-slate-900 border border-white/10 p-3 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 h-24 resize-none"
                            placeholder="Brief description of the case..."
                        />
                    </div>
                </div>
            </Modal>

            {/* Correlation Placeholder Modal */}
            <Modal
                isOpen={correlationModal}
                onClose={() => setCorrelationModal(false)}
                title="Cross-Case Intelligence Correlation"
                confirmText="Close"
                cancelText="Dismiss"
                onConfirm={() => setCorrelationModal(false)}
                type="info"
            >
                <div className="space-y-4">
                    <div className="flex items-center gap-3 p-4 bg-indigo-500/10 border border-indigo-500/20 rounded-lg">
                        <GitMerge className="w-8 h-8 text-indigo-400" />
                        <div>
                            <h4 className="font-bold text-indigo-300">Feature In Development</h4>
                            <p className="text-xs text-indigo-200/70">Multi-case correlation analysis</p>
                        </div>
                    </div>

                    <div className="space-y-2 text-slate-300 text-sm">
                        <p>
                            You have selected <span className="text-white font-bold">{selectedCases.length} cases</span> for correlation.
                        </p>
                        <p>
                            This advanced analytics feature is currently being built. Once active, it will utilize the AI engine to identifying hidden links, common subjects, and overlapping evidence patterns across these disparate case files.
                        </p>
                        <div className="p-3 bg-slate-800 rounded text-xs font-mono text-slate-400 border border-white/5 mt-4">
                            <div className="flex items-center gap-2 mb-1 text-cyan-400">
                                <Info className="w-3 h-3" />
                                <span>System Status:</span>
                            </div>
                            Integration Pending: Multi-case n8n workflow v2.1
                        </div>
                    </div>
                </div>
            </Modal>

            {/* Header */}
            <div className="flex justify-between items-center pb-6 border-b border-white/5">
                <div>
                    <h2 className="text-2xl font-bold text-white tracking-wide">Case Files</h2>
                    <p className="text-slate-400 text-sm mt-1">Organized investigations and evidence management</p>
                </div>
                <div className="flex gap-3">
                    <div className="relative">
                        <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                        <input
                            type="text"
                            placeholder="Find cases..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="bg-slate-900 border border-white/10 rounded-lg pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-cyan-500/50 w-48"
                        />
                    </div>

                    <button
                        onClick={handleExport}
                        className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 border border-white/5"
                        title="Export to CSV"
                    >
                        <Download className="w-4 h-4" />
                    </button>

                    <button
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${selectedCases.length >= 2
                            ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/20'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-white/5'
                            }`}
                        onClick={() => selectedCases.length >= 2 && setCorrelationModal(true)}
                        title={selectedCases.length < 2 ? "Select at least 2 cases to correlate" : "Analyze connections"}
                    >
                        <GitMerge className="w-4 h-4" />
                        Correlate Cases {selectedCases.length > 0 && `(${selectedCases.length})`}
                    </button>

                    <button
                        className="bg-cyan-600 hover:bg-cyan-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
                        onClick={() => setCreateModal(true)}
                    >
                        <Plus className="w-4 h-4" />
                        New Case File
                    </button>
                </div>
            </div>

            {/* Content */}
            {loading ? (
                <div className="flex justify-center p-12">
                    <Loader2 className="w-8 h-8 text-cyan-500 animate-spin" />
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredCases.map((caseFile) => {
                        const statusConfig = getStatusConfig(caseFile.status);
                        return (
                            <div
                                key={caseFile.id}
                                onClick={() => handleViewCase(caseFile.id)}
                                className="glass-panel p-5 rounded-xl border border-white/5 hover:border-cyan-500/30 transition-all group cursor-pointer relative"
                            >
                                <div className="flex justify-between items-start mb-4">
                                    <div className="p-3 bg-slate-800 rounded-lg group-hover:bg-cyan-900/20 transition-colors">
                                        <FolderOpen className="w-6 h-6 text-slate-400 group-hover:text-cyan-400" />
                                    </div>

                                    <div className="flex items-center gap-3">
                                        <div
                                            onClick={(e) => toggleCaseSelection(e, caseFile.id)}
                                            className={`cursor-pointer transition-colors p-1 rounded hover:bg-white/5 ${selectedCases.includes(caseFile.id) ? 'text-cyan-500' : 'text-slate-600 hover:text-slate-400'}`}
                                            title={selectedCases.includes(caseFile.id) ? "Deselect Case" : "Select for Correlation"}
                                        >
                                            {selectedCases.includes(caseFile.id) ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5" />}
                                        </div>

                                        <span className={`text-[10px] px-2 py-1 rounded border uppercase tracking-wider ${statusConfig.color}`}>
                                            {statusConfig.label}
                                        </span>
                                    </div>
                                </div>

                                <h3 className="text-lg font-bold text-white mb-1 group-hover:text-cyan-100 pr-8">
                                    {caseFile.title}
                                </h3>
                                <p className="text-xs font-mono text-slate-500 mb-2 uppercase">{caseFile.case_number}</p>

                                <div className="flex items-center gap-2 text-xs text-slate-400 mb-3">
                                    <UserIcon className="w-3 h-3" />
                                    <span className="truncate">{caseFile.primary_subject}</span>
                                </div>

                                {caseFile.description && (
                                    <p className="text-xs text-slate-500 mb-4 line-clamp-2">{caseFile.description}</p>
                                )}

                                <div className="flex items-center gap-4 text-xs text-slate-400 pt-4 border-t border-white/5 justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="flex items-center gap-1">
                                            <Calendar className="w-3 h-3" />
                                            {new Date(caseFile.created_at).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <Database className="w-3 h-3" />
                                            <span>{caseFile.investigation_count || 0} Inv.</span>
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <button
                                            onClick={(e) => handleDeleteClick(e, caseFile.id)}
                                            disabled={actionLoading === caseFile.id}
                                            className="p-1.5 hover:bg-red-500/10 rounded text-slate-500 hover:text-red-400 transition-colors"
                                            title="Delete Case"
                                        >
                                            {actionLoading === caseFile.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}

                    {cases.length > 0 && filteredCases.length === 0 && (
                        <div className="col-span-full border border-dashed border-white/10 rounded-xl p-12 flex flex-col items-center justify-center text-slate-500">
                            <Search className="w-12 h-12 mb-4 opacity-20" />
                            <p>No case files matching "{searchTerm}"</p>
                            <button onClick={() => setSearchTerm('')} className="text-cyan-500 hover:text-cyan-400 text-sm mt-2">Clear search</button>
                        </div>
                    )}

                    {cases.length === 0 && (
                        <div className="col-span-full border border-dashed border-white/10 rounded-xl p-12 flex flex-col items-center justify-center text-slate-500 bg-white/[0.01]">
                            <FolderOpen className="w-16 h-16 mb-4 opacity-30" />
                            <p className="text-lg font-medium mb-2">No Case Files Yet</p>
                            <p className="text-sm text-slate-600 mb-4">Create a case file to organize your investigations</p>
                            <button
                                onClick={() => setCreateModal(true)}
                                className="bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
                            >
                                <Plus className="w-4 h-4" />
                                Create First Case
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default Cases;
