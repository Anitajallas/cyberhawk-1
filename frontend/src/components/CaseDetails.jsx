import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
    ArrowLeft, FolderOpen, Database, Plus, Trash2, Eye, Loader2,
    Calendar, User as UserIcon, FileText, AlertTriangle, Edit3, Save, X, Users, Shield, Clock, Target, Network, LayoutDashboard, Printer, Download, Paperclip, MessageSquare
} from 'lucide-react';
import Modal from './Modal';
import Toast from './Toast';
import CaseAIAnalysis from './CaseAIAnalysis';
import NetworkGraph from './NetworkGraph';
import { generateCaseReport } from '../utils/ReportGenerator';
import { isAdmin } from '../utils/auth';

const CaseDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [caseData, setCaseData] = useState(null);
    const [investigations, setInvestigations] = useState([]);
    const [evidence, setEvidence] = useState([]);
    const [availableInvestigations, setAvailableInvestigations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState(false);
    const [addInvModal, setAddInvModal] = useState(false);
    const [addEvidenceModal, setAddEvidenceModal] = useState(false);
    const [newEvidence, setNewEvidence] = useState({ title: '', type: 'general', description: '', file: null });
    const [confirmRemove, setConfirmRemove] = useState({ isOpen: false, invId: null });
    const [confirmDeleteEvidence, setConfirmDeleteEvidence] = useState({ isOpen: false, id: null });
    // ... (previous state)
    const [custodyModal, setCustodyModal] = useState({ isOpen: false, evidenceId: null, evidenceTitle: '' });
    const [custodyLogs, setCustodyLogs] = useState([]);
    const [custodyForm, setCustodyForm] = useState({
        action: 'COLLECTED',
        location: '',
        notes: '',
        received_by_email: ''
    });

    const [caseNotes, setCaseNotes] = useState([]);
    const [newNoteContent, setNewNoteContent] = useState('');

    // ... (other handlers)

    const fetchCustodyLogs = async (evidenceId) => {
        try {
            const token = localStorage.getItem('cyberhawk_token');
            const response = await axios.get(
                `${import.meta.env.VITE_API_URL}/api/evidence/${evidenceId}/custody`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setCustodyLogs(response.data);
        } catch (err) {
            console.error("Failed to fetch custody logs", err);
            showToast("Failed to load custody history", "error");
        }
    };

    const openCustodyModal = (ev) => {
        setCustodyModal({ isOpen: true, evidenceId: ev.id, evidenceTitle: ev.title });
        setCustodyForm({ action: 'COLLECTED', location: '', notes: '', received_by_email: '' });
        fetchCustodyLogs(ev.id);
    };

    const handleLogCustody = async () => {
        if (!custodyForm.location) {
            showToast("Location is required", "error");
            return;
        }

        try {
            const token = localStorage.getItem('cyberhawk_token');
            await axios.post(
                `${import.meta.env.VITE_API_URL}/api/evidence/${custodyModal.evidenceId}/custody`,
                custodyForm,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            showToast("Custody event logged", "success");
            fetchCustodyLogs(custodyModal.evidenceId);
            // Reset form but keep modal open to see new entry
            setCustodyForm({ action: 'TRANSFERRED', location: '', notes: '', received_by_email: '' });
        } catch (err) {
            console.error("Log custody failed", err);
            showToast("Failed to log custody event", "error");
        }
    };

    // ... (render logic)

    const [confirmDeleteCase, setConfirmDeleteCase] = useState(false);
    const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
    const [viewMode, setViewMode] = useState('list'); // 'list' or 'graph'

    const [editForm, setEditForm] = useState({
        title: '',
        description: '',
        status: 'OPEN'
    });

    useEffect(() => {
        fetchCaseDetails();
        fetchAvailableInvestigations();
        fetchCaseNotes();
    }, [id]);

    const fetchCaseDetails = async () => {
        try {
            const token = localStorage.getItem('cyberhawk_token');
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/cases/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setCaseData(response.data);
            setInvestigations(response.data.investigations || []);
            setEvidence(response.data.evidence || []);
            setEditForm({
                title: response.data.title,
                description: response.data.description || '',
                status: response.data.status
            });
        } catch (err) {
            console.error("Failed to fetch case details", err);
            showToast("Failed to load case details", "error");
        } finally {
            setLoading(false);
        }
    };

    const fetchAvailableInvestigations = async () => {
        try {
            const token = localStorage.getItem('cyberhawk_token');
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/history?limit=100`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setAvailableInvestigations(response.data);
        } catch (err) {
            console.error("Failed to fetch investigations");
        }
    };

    const fetchCaseNotes = async () => {
        try {
            const token = localStorage.getItem('cyberhawk_token');
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/cases/${id}/notes`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setCaseNotes(response.data);
        } catch (err) {
            console.error("Failed to fetch notes", err);
        }
    };

    const handleAddNote = async () => {
        if (!newNoteContent.trim()) return;
        try {
            const token = localStorage.getItem('cyberhawk_token');
            await axios.post(
                `${import.meta.env.VITE_API_URL}/api/cases/${id}/notes`,
                { content: newNoteContent },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            showToast("Note added", "success");
            setNewNoteContent('');
            fetchCaseNotes();
        } catch (err) {
            console.error(err);
            showToast("Failed to add note", "error");
        }
    };

    const showToast = (message, type = 'success') => {
        setToast({ show: true, message, type });
        setTimeout(() => setToast({ ...toast, show: false }), 3000);
    };

    const handleUpdateCase = async () => {
        try {
            const token = localStorage.getItem('cyberhawk_token');
            await axios.put(
                `${import.meta.env.VITE_API_URL}/api/cases/${id}`,
                editForm,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            showToast("Case updated successfully", "success");
            setEditing(false);
            fetchCaseDetails();
        } catch (err) {
            console.error("Update failed", err);
            showToast("Failed to update case", "error");
        }
    };

    const handleAddInvestigation = async (invId, notes = '') => {
        try {
            const token = localStorage.getItem('cyberhawk_token');
            await axios.post(
                `${import.meta.env.VITE_API_URL}/api/cases/${id}/investigations`,
                { investigation_id: invId, notes },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            showToast("Investigation linked to case", "success");
            setAddInvModal(false);
            fetchCaseDetails();
        } catch (err) {
            console.error("Add failed", err);
            if (err.response?.status === 400) {
                showToast("Investigation already linked to this case", "error");
            } else {
                showToast("Failed to add investigation", "error");
            }
        }
    };

    const handleRemoveInvestigation = async () => {
        const invId = confirmRemove.invId;
        setConfirmRemove({ isOpen: false, invId: null });

        try {
            const token = localStorage.getItem('cyberhawk_token');
            await axios.delete(
                `${import.meta.env.VITE_API_URL}/api/cases/${id}/investigations/${invId}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            showToast("Investigation removed from case", "success");
            setInvestigations(investigations.filter(inv => inv.id !== invId));
        } catch (err) {
            console.error("Remove failed", err);
            showToast("Failed to remove investigation", "error");
        }
    };

    const handleAddEvidence = async () => {
        if (!newEvidence.title) {
            showToast("Evidence title is required", "error");
            return;
        }

        try {
            const token = localStorage.getItem('cyberhawk_token');
            const formData = new FormData();
            formData.append('title', newEvidence.title);
            formData.append('type', newEvidence.type);
            if (newEvidence.description) formData.append('description', newEvidence.description);
            if (newEvidence.file) formData.append('file', newEvidence.file);

            const response = await axios.post(
                `${import.meta.env.VITE_API_URL}/api/cases/${id}/evidence/upload`,
                formData,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            setEvidence([...evidence, response.data]);
            setAddEvidenceModal(false);
            setNewEvidence({ title: '', type: 'general', description: '', file: null });
            showToast("Evidence item logged", "success");
        } catch (err) {
            console.error("Add evidence failed", err);
            showToast("Failed to add evidence", "error");
        }
    };

    const handleDeleteEvidence = async () => {
        const evId = confirmDeleteEvidence.id;
        setConfirmDeleteEvidence({ isOpen: false, id: null });

        try {
            const token = localStorage.getItem('cyberhawk_token');
            await axios.delete(
                `${import.meta.env.VITE_API_URL}/api/cases/${id}/evidence/${evId}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setEvidence(evidence.filter(ev => ev.id !== evId));
            showToast("Evidence removed", "success");
        } catch (err) {
            console.error("Delete evidence failed", err);
            showToast("Failed to remove evidence", "error");
        }
    };

    const handleDeleteCase = async () => {
        try {
            const token = localStorage.getItem('cyberhawk_token');
            await axios.delete(`${import.meta.env.VITE_API_URL}/api/cases/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            showToast("Case file deleted permanently", "success");
            navigate('/cases');
        } catch (err) {
            console.error("Failed to delete case", err);
            showToast("Failed to delete case. Ensure you have admin privileges.", "error");
        }
    };

    const handleAnalysisComplete = (newAnalysis, timestamp) => {
        setCaseData(prev => ({
            ...prev,
            ai_analysis: newAnalysis,
            ai_analysis_timestamp: timestamp
        }));
        showToast("Intelligence report generated successfully", "success");
    };

    const getStatusConfig = (status) => {
        switch (status) {
            case 'OPEN':
                return { color: 'text-blue-400 bg-blue-500/10', label: 'Open' };
            case 'UNDER_INVESTIGATION':
                return { color: 'text-amber-400 bg-amber-500/10', label: 'Under Investigation' };
            case 'CLOSED':
                return { color: 'text-emerald-400 bg-emerald-500/10', label: 'Closed' };
            case 'ARCHIVED':
                return { color: 'text-slate-400 bg-slate-500/10', label: 'Archived' };
            default:
                return { color: 'text-slate-400 bg-slate-700', label: status };
        }
    };

    const handlePrintReport = () => {
        if (!caseData) return;
        generateCaseReport(caseData, investigations, evidence, caseData.ai_analysis);
        showToast("Intelligence Dossier generated", "success");
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[50vh]">
                <Loader2 className="w-12 h-12 text-cyan-500 animate-spin mb-4" />
                <p className="text-slate-400">Loading case file...</p>
            </div>
        );
    }

    const statusConfig = getStatusConfig(caseData.status);

    return (
        <div className="max-w-5xl mx-auto space-y-6 animate-fade-in-up pb-12">
            {toast.show && <Toast message={toast.message} type={toast.type} onClose={() => setToast({ ...toast, show: false })} />}

            {/* Add Investigation Modal */}
            <Modal
                isOpen={addInvModal}
                onClose={() => setAddInvModal(false)}
                title="Link Existing Investigation"
            >
                <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
                    {availableInvestigations.length === 0 ? (
                        <p className="text-slate-500 text-center py-4">No unlinked investigations found.</p>
                    ) : (
                        availableInvestigations.map(inv => (
                            <div key={inv.id} className="p-3 bg-slate-800 rounded border border-white/5 flex justify-between items-center group hover:border-cyan-500/30 transition-colors">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono text-cyan-400">{inv.query_value}</span>
                                        <span className="text-xs text-slate-500 uppercase">{inv.query_type}</span>
                                    </div>
                                    <p className="text-xs text-slate-400 mt-1">{new Date(inv.created_at).toLocaleDateString()}</p>
                                </div>
                                <button
                                    onClick={() => handleAddInvestigation(inv.id)}
                                    className="p-2 bg-cyan-600/20 text-cyan-400 hover:bg-cyan-600 hover:text-white rounded transition-colors"
                                >
                                    <Plus className="w-4 h-4" />
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </Modal>

            {/* Add Evidence Modal */}
            <Modal
                isOpen={addEvidenceModal}
                onClose={() => setAddEvidenceModal(false)}
                title="Log New Evidence"
                confirmText="Add Evidence"
                onConfirm={handleAddEvidence}
            >
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-slate-400 mb-1">Evidence Title</label>
                        <input
                            type="text"
                            value={newEvidence.title}
                            onChange={(e) => setNewEvidence({ ...newEvidence, title: e.target.value })}
                            className="w-full bg-slate-900 border border-white/10 p-2 rounded text-white focus:outline-none focus:border-cyan-500"
                            placeholder="e.g., Hard Drive, Surveillance Log"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-400 mb-1">Evidence Type</label>
                        <select
                            value={newEvidence.type}
                            onChange={(e) => setNewEvidence({ ...newEvidence, type: e.target.value })}
                            className="w-full bg-slate-900 border border-white/10 p-2 rounded text-white focus:outline-none focus:border-cyan-500"
                        >
                            <option value="general">General</option>
                            <option value="digital">Digital (Hardware/Files)</option>
                            <option value="physical">Physical Item</option>
                            <option value="document">Document/Log</option>
                            <option value="biometric">Biometric</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-400 mb-1">Description</label>
                        <textarea
                            value={newEvidence.description}
                            onChange={(e) => setNewEvidence({ ...newEvidence, description: e.target.value })}
                            className="w-full bg-slate-900 border border-white/10 p-2 rounded text-white focus:outline-none focus:border-cyan-500 h-24 resize-none"
                            placeholder="Describe the evidence item..."
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-400 mb-1">Attachment (Optional)</label>
                        <div className="relative">
                            <input
                                type="file"
                                onChange={(e) => setNewEvidence({ ...newEvidence, file: e.target.files[0] })}
                                className="w-full bg-slate-900 border border-white/10 p-2 rounded text-white text-sm focus:outline-none focus:border-cyan-500
                                file:mr-4 file:py-1 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-cyan-500/10 file:text-cyan-400 hover:file:bg-cyan-500/20 cursor-pointer"
                            />
                            {newEvidence.file && (
                                <button
                                    onClick={() => setNewEvidence({ ...newEvidence, file: null })}
                                    className="absolute right-2 top-2 text-slate-400 hover:text-white"
                                    title="Remove file"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </Modal>

            {/* Chain of Custody Modal */}
            <Modal
                isOpen={custodyModal.isOpen}
                onClose={() => setCustodyModal({ ...custodyModal, isOpen: false })}
                title={`Chain of Custody: ${custodyModal.evidenceTitle}`}
            >
                <div className="space-y-6">
                    {/* Add New Log Form */}
                    <div className="bg-slate-800/50 p-4 rounded-lg border border-white/5 space-y-3">
                        <h4 className="text-sm font-bold text-white flex items-center gap-2">
                            <Plus className="w-4 h-4 text-cyan-400" />
                            Log New Event
                        </h4>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs text-slate-400 mb-1">Action</label>
                                <select
                                    value={custodyForm.action}
                                    onChange={(e) => setCustodyForm({ ...custodyForm, action: e.target.value })}
                                    className="w-full bg-slate-900 border border-white/10 p-2 rounded text-white text-sm"
                                >
                                    <option value="COLLECTED">Collected</option>
                                    <option value="TRANSFERRED">Transferred</option>
                                    <option value="STORED">Stored</option>
                                    <option value="CHECKED_OUT">Checked Out</option>
                                    <option value="ANALYZED">Analyzed</option>
                                    <option value="RETURNED">Returned</option>
                                    <option value="DISPOSED">Disposed</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs text-slate-400 mb-1">Location / Destination</label>
                                <input
                                    type="text"
                                    value={custodyForm.location}
                                    onChange={(e) => setCustodyForm({ ...custodyForm, location: e.target.value })}
                                    placeholder="e.g. Evidence Locker A1"
                                    className="w-full bg-slate-900 border border-white/10 p-2 rounded text-white text-sm"
                                />
                            </div>
                        </div>
                        {custodyForm.action === 'TRANSFERRED' && (
                            <div>
                                <label className="block text-xs text-slate-400 mb-1">Receiver Email (Optional)</label>
                                <input
                                    type="email"
                                    value={custodyForm.received_by_email}
                                    onChange={(e) => setCustodyForm({ ...custodyForm, received_by_email: e.target.value })}
                                    placeholder="officer@police.gov.ng"
                                    className="w-full bg-slate-900 border border-white/10 p-2 rounded text-white text-sm"
                                />
                            </div>
                        )}
                        <div>
                            <label className="block text-xs text-slate-400 mb-1">Notes</label>
                            <input
                                type="text"
                                value={custodyForm.notes}
                                onChange={(e) => setCustodyForm({ ...custodyForm, notes: e.target.value })}
                                placeholder="Additional details..."
                                className="w-full bg-slate-900 border border-white/10 p-2 rounded text-white text-sm"
                            />
                        </div>
                        <button
                            onClick={handleLogCustody}
                            className="w-full py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded text-sm font-medium transition-colors"
                        >
                            Log Event
                        </button>
                    </div>

                    {/* History List */}
                    <div className="space-y-3">
                        <h4 className="text-sm font-bold text-slate-300">Custody History</h4>
                        {custodyLogs.length === 0 ? (
                            <p className="text-slate-500 text-sm italic">No custody logs recorded.</p>
                        ) : (
                            <div className="relative border-l-2 border-slate-700 ml-2 pl-4 space-y-6">
                                {custodyLogs.map((log) => (
                                    <div key={log.id} className="relative">
                                        <span className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-slate-500 border-2 border-slate-900"></span>
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <span className="text-cyan-400 font-bold text-sm block">{log.action}</span>
                                                <span className="text-slate-300 text-sm block">{log.location}</span>
                                                {log.received_by && log.received_by.email && (
                                                    <span className="text-xs text-purple-400 block">Received by: {log.received_by.email}</span>
                                                )}
                                                {log.notes && <p className="text-slate-500 text-xs mt-1">{log.notes}</p>}
                                            </div>
                                            <div className="text-right">
                                                <span className="text-xs text-slate-500 block">
                                                    {new Date(log.timestamp).toLocaleDateString()}
                                                </span>
                                                <span className="text-xs text-slate-600 block">
                                                    {new Date(log.timestamp).toLocaleTimeString()}
                                                </span>
                                                <span className="text-[10px] text-slate-600 block mt-1">
                                                    Logged by: {log.logged_by.email}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </Modal>

            {/* Confirm Remove Investigation Modal */}
            <Modal
                isOpen={confirmRemove.isOpen}
                onClose={() => setConfirmRemove({ isOpen: false, invId: null })}
                title="Unlink Investigation?"
                confirmText="Unlink"
                cancelText="Cancel"
                onConfirm={handleRemoveInvestigation}
                type="danger"
            >
                <p>Are you sure you want to remove this investigation from the case? The investigation data itself will not be deleted.</p>
            </Modal>

            {/* Confirm Delete Evidence Modal */}
            <Modal
                isOpen={confirmDeleteEvidence.isOpen}
                onClose={() => setConfirmDeleteEvidence({ isOpen: false, id: null })}
                title="Delete Evidence?"
                confirmText="Delete Permanently"
                cancelText="Cancel"
                onConfirm={handleDeleteEvidence}
                type="danger"
            >
                <p>Are you sure you want to permanently delete this evidence item? This action cannot be undone.</p>
            </Modal>

            {/* Delete Case Confirmation (Admin Only) */}
            <Modal
                isOpen={confirmDeleteCase}
                onClose={() => setConfirmDeleteCase(false)}
                title="DELETE CASE FILE - ADMIN AUTHORIZATION REQUIRED"
                confirmText="PERMANENTLY DELETE"
                cancelText="CANCEL OPERATION"
                onConfirm={handleDeleteCase}
                type="danger"
            >
                <div className="space-y-4">
                    <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-lg flex items-start gap-3">
                        <AlertTriangle className="w-6 h-6 text-red-500 shrink-0 mt-0.5" />
                        <div>
                            <h4 className="text-red-400 font-bold mb-1">WARNING: DESTRUCTIVE ACTION</h4>
                            <p className="text-red-300 text-sm">
                                You are about to permanently delete Case #{caseData.case_number}.
                                This will remove all associated investigations, evidence logs, and intelligence reports.
                                This action CANNOT be undone.
                            </p>
                        </div>
                    </div>
                </div>
            </Modal>

            {/* Header */}
            <div className="flex items-center justify-between">
                <button
                    onClick={() => navigate('/cases')}
                    className="flex items-center text-slate-400 hover:text-white transition-colors group"
                >
                    <ArrowLeft className="w-4 h-4 mr-2 group-hover:-translate-x-1 transition-transform" />
                    Back to Cases
                </button>
                <div className="flex gap-2">
                    <button
                        onClick={handlePrintReport}
                        className="p-2 text-slate-400 hover:text-cyan-400 transition-colors"
                        title="Generate Intelligence Report"
                    >
                        <Printer className="w-5 h-5" />
                    </button>

                    {/* Admin Delete Button */}
                    {isAdmin() && (
                        <button
                            onClick={() => setConfirmDeleteCase(true)}
                            className="p-2 text-slate-400 hover:text-red-500 transition-colors"
                            title="Delete Case File (Admin Only)"
                        >
                            <Trash2 className="w-5 h-5" />
                        </button>
                    )}

                    {editing ? (
                        <>
                            <button
                                onClick={handleUpdateCase}
                                className="p-2 text-emerald-400 hover:text-emerald-300 transition-colors"
                                title="Save Changes"
                            >
                                <Save className="w-5 h-5" />
                            </button>
                            <button
                                onClick={() => setEditing(false)}
                                className="p-2 text-slate-400 hover:text-white transition-colors"
                                title="Cancel"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </>
                    ) : (
                        <button
                            onClick={() => setEditing(true)}
                            className="p-2 text-slate-400 hover:text-cyan-400 transition-colors"
                            title="Edit Case"
                        >
                            <Edit3 className="w-5 h-5" />
                        </button>
                    )}
                </div>
            </div>

            {/* Case Header Card */}
            <div className="glass-panel border border-white/10 rounded-xl p-6">
                {editing ? (
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-2">Title</label>
                            <input
                                type="text"
                                value={editForm.title}
                                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                                className="w-full bg-slate-900 border border-white/10 p-3 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-2">Description</label>
                            <textarea
                                value={editForm.description}
                                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                                className="w-full bg-slate-900 border border-white/10 p-3 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/50 h-24 resize-none"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-2">Status</label>
                            <select
                                value={editForm.status}
                                onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                                className="w-full bg-slate-900 border border-white/10 p-3 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                            >
                                <option value="OPEN">Open</option>
                                <option value="UNDER_INVESTIGATION">Under Investigation</option>
                                <option value="CLOSED">Closed</option>
                                <option value="ARCHIVED">Archived</option>
                            </select>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="flex items-center gap-3 mb-3">
                            <span className={`px-3 py-1 rounded text-xs font-bold uppercase ${statusConfig.color}`}>
                                {statusConfig.label}
                            </span>
                            <span className="text-slate-500 font-mono text-sm">{caseData.case_number}</span>
                        </div>
                        <h1 className="text-3xl font-bold text-white mb-2">{caseData.title}</h1>
                        <div className="flex items-center gap-2 text-slate-400 mb-4">
                            <UserIcon className="w-4 h-4" />
                            <span>Primary Subject: <span className="text-white font-medium">{caseData.primary_subject}</span></span>
                        </div>
                        {caseData.description && (
                            <p className="text-slate-300 mb-4">{caseData.description}</p>
                        )}
                        <div className="flex items-center gap-4 text-sm text-slate-500 pt-4 border-t border-white/5">
                            <div className="flex items-center gap-2">
                                <Calendar className="w-4 h-4" />
                                Created: {new Date(caseData.created_at).toLocaleString()}
                            </div>
                            {caseData.updated_at !== caseData.created_at && (
                                <div className="flex items-center gap-2">
                                    <Calendar className="w-4 h-4" />
                                    Updated: {new Date(caseData.updated_at).toLocaleString()}
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>

            {/* View Mode Switcher */}
            <div className="flex gap-2 border-b border-white/10 pb-4">
                <button
                    onClick={() => setViewMode('list')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${viewMode === 'list'
                        ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
                        : 'text-slate-400 hover:text-white hover:bg-white/5'
                        }`}
                >
                    <LayoutDashboard className="w-4 h-4" />
                    Overview
                </button>
                <button
                    onClick={() => setViewMode('graph')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${viewMode === 'graph'
                        ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30'
                        : 'text-slate-400 hover:text-white hover:bg-white/5'
                        }`}
                >
                    <Network className="w-4 h-4" />
                    Network Graph
                </button>
            </div>

            {viewMode === 'graph' ? (
                <div className="animate-fade-in">
                    <NetworkGraph
                        caseData={caseData}
                        investigations={investigations}
                        evidence={evidence}
                    />
                </div>
            ) : (
                <div className="space-y-6 animate-fade-in">
                    {/* Assigned Personnel */}
                    <div className="glass-panel border border-white/10 rounded-xl p-6">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-xl font-bold text-white flex items-center gap-2">
                                <Users className="w-5 h-5 text-indigo-400" />
                                Authorized Personnel
                            </h2>
                            <span className="text-xs text-indigo-400 bg-indigo-500/10 px-2 py-1 rounded border border-indigo-500/20">
                                CLEARANCE: L3-ABOVE
                            </span>
                        </div>
                        <div className="flex items-center gap-4">
                            <div className="flex -space-x-3">
                                {/* Creator */}
                                {caseData.creator_email && (
                                    <div
                                        className="w-10 h-10 rounded-full bg-cyan-900 border-2 border-slate-900 flex items-center justify-center text-xs font-bold text-cyan-400"
                                        title={`${caseData.creator_email} (Creator)`}
                                    >
                                        {caseData.creator_email.substring(0, 2).toUpperCase()}
                                    </div>
                                )}

                                {/* Assignee */}
                                {caseData.assignee_email && caseData.assignee_email !== caseData.creator_email && (
                                    <div
                                        className="w-10 h-10 rounded-full bg-purple-900 border-2 border-slate-900 flex items-center justify-center text-xs font-bold text-purple-400"
                                        title={`${caseData.assignee_email} (Assigned)`}
                                    >
                                        {caseData.assignee_email.substring(0, 2).toUpperCase()}
                                    </div>
                                )}

                                {/* Add button - only show for admins */}
                                {isAdmin() && (
                                    <div className="w-10 h-10 rounded-full bg-slate-800 border-2 border-slate-900 flex items-center justify-center text-xs font-bold text-slate-400 cursor-pointer hover:bg-slate-700 transition-colors">
                                        <Plus className="w-4 h-4" />
                                    </div>
                                )}
                            </div>
                            <div className="text-sm text-slate-400">
                                <p>
                                    <span className="text-white font-medium">
                                        {caseData.assignee_email && caseData.assignee_email !== caseData.creator_email ? '2' : '1'} Agent{caseData.assignee_email && caseData.assignee_email !== caseData.creator_email ? 's' : ''}
                                    </span> assigned to this case.
                                </p>
                                <p className="text-xs">
                                    Created by: {caseData.creator_email || 'Unknown'}
                                    {caseData.assignee_email && ` • Assigned to: ${caseData.assignee_email}`}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* AI Analysis Section */}
                    <CaseAIAnalysis
                        caseId={id}
                        currentInvestigationCount={investigations.length}
                        currentEvidenceCount={evidence.length}
                        onAnalysisComplete={handleAnalysisComplete}
                    />

                    {/* Investigations Section */}
                    <div className="glass-panel border border-white/10 rounded-xl p-6">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-xl font-bold text-white flex items-center gap-2">
                                <Database className="w-5 h-5 text-cyan-400" />
                                Linked Investigations ({investigations.length})
                            </h2>
                            <button
                                onClick={() => setAddInvModal(true)}
                                className="flex items-center gap-2 px-3 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-sm font-medium transition-colors"
                            >
                                <Plus className="w-4 h-4" />
                                Add Investigation
                            </button>
                        </div>

                        {investigations.length === 0 ? (
                            <div className="border border-dashed border-white/10 rounded-xl p-8 text-center text-slate-500">
                                <Database className="w-12 h-12 mx-auto mb-3 opacity-30" />
                                <p className="text-sm">No investigations linked to this case yet</p>
                                <button
                                    onClick={() => setAddInvModal(true)}
                                    className="mt-4 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-sm transition-colors"
                                >
                                    Add First Investigation
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {investigations.map(inv => (
                                    <div key={inv.id} className="p-4 bg-slate-900/50 rounded-lg border border-white/5 hover:border-cyan-500/20 transition-all group">
                                        <div className="flex justify-between items-start">
                                            <div className="flex-1">
                                                <div className="flex items-center gap-3 mb-2">
                                                    <span className="font-mono text-white font-medium">{inv.query_value}</span>
                                                    <span className={`text-[10px] px-2 py-0.5 rounded ${inv.status === 'COMPLETED' ? 'bg-emerald-500/20 text-emerald-400' :
                                                        inv.status === 'PROCESSING' ? 'bg-blue-500/20 text-blue-400' :
                                                            'bg-amber-500/20 text-amber-400'
                                                        }`}>
                                                        {inv.status}
                                                    </span>
                                                    {inv.is_suspect && (
                                                        <span className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded bg-red-500/20 text-red-500 border border-red-500/30 uppercase font-bold tracking-wider">
                                                            <Target className="w-3 h-3" /> Suspect
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-4 text-xs text-slate-500">
                                                    <span className="capitalize">{inv.query_type}</span>
                                                    <span>Created: {new Date(inv.created_at).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                                                    <span>Added to case: {new Date(inv.added_to_case_at).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                                                </div>
                                                {inv.notes && (
                                                    <p className="text-xs text-slate-400 mt-2 italic">{inv.notes}</p>
                                                )}
                                            </div>
                                            <div className="flex gap-2 ml-4">
                                                <button
                                                    onClick={() => navigate(`/investigations/${inv.id}`)}
                                                    className="p-2 hover:bg-cyan-500/10 rounded text-slate-400 hover:text-cyan-400 transition-colors"
                                                    title="View Investigation"
                                                >
                                                    <Eye className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => setConfirmRemove({ isOpen: true, invId: inv.id })}
                                                    className="p-2 hover:bg-red-500/10 rounded text-slate-400 hover:text-red-400 transition-colors"
                                                    title="Remove from Case"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Evidence Section */}
                    <div className="glass-panel border border-white/10 rounded-xl p-6">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-xl font-bold text-white flex items-center gap-2">
                                <FileText className="w-5 h-5 text-purple-400" />
                                Evidence ({evidence.length})
                            </h2>
                            <button
                                onClick={() => setAddEvidenceModal(true)}
                                className="flex items-center gap-2 px-3 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-sm font-medium transition-colors"
                            >
                                <Plus className="w-4 h-4" />
                                Add Evidence
                            </button>
                        </div>

                        {evidence.length === 0 ? (
                            <div className="border border-dashed border-white/10 rounded-xl p-8 text-center text-slate-500">
                                <FileText className="w-12 h-12 mx-auto mb-3 opacity-30" />
                                <p className="text-sm">No evidence added to this case yet</p>
                                <button
                                    onClick={() => setAddEvidenceModal(true)}
                                    className="mt-4 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-sm transition-colors"
                                >
                                    Add First Evidence
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {evidence.map(ev => (
                                    <div key={ev.id} className="p-4 bg-slate-900/50 rounded-lg border border-white/5 hover:border-purple-500/20 transition-all group">
                                        <div className="flex justify-between items-start">
                                            <div className="flex-1">
                                                <div className="flex items-center gap-3 mb-2">
                                                    <span className="font-bold text-white">{ev.title}</span>
                                                    <span className="text-[10px] px-2 py-0.5 rounded bg-purple-500/10 text-purple-400 border border-purple-500/20 uppercase">
                                                        {ev.type}
                                                    </span>
                                                    {ev.file_path && (
                                                        <a
                                                            href={`${import.meta.env.VITE_API_URL}/${ev.file_path}`}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="flex items-center gap-1 text-[10px] bg-slate-800 text-cyan-400 px-2 py-1 rounded border border-white/5 hover:bg-slate-700 transition-colors ml-2"
                                                            title={`Download ${ev.file_filename} (${Math.round((ev.file_size || 0) / 1024)} KB)`}
                                                            download
                                                        >
                                                            <Paperclip className="w-3 h-3" />
                                                            Attachment
                                                        </a>
                                                    )}
                                                </div>
                                                <p className="text-xs text-slate-400 mb-2 line-clamp-2">{ev.description}</p>
                                                <div className="flex items-center gap-4 text-xs text-slate-500">
                                                    <span>Added: {new Date(ev.created_at).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                                                    {ev.investigation_id && (
                                                        <span className="flex items-center gap-1 text-cyan-500/70">
                                                            <Database className="w-3 h-3" />
                                                            Linked to Investigation
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => openCustodyModal(ev)}
                                                    className="p-2 hover:bg-slate-700/50 rounded text-slate-400 hover:text-cyan-400 transition-colors"
                                                    title="Chain of Custody"
                                                >
                                                    <Shield className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => setConfirmDeleteEvidence({ isOpen: true, id: ev.id })}
                                                    className="p-2 hover:bg-red-500/10 rounded text-slate-400 hover:text-red-400 transition-colors"
                                                    title="Delete Evidence"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Case Timeline & Notes */}
                    <div className="glass-panel border border-white/10 rounded-xl p-6">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <Clock className="w-5 h-5 text-slate-400" />
                                <h2 className="text-lg font-bold text-slate-300">Case Timeline & Notes</h2>
                            </div>
                        </div>

                        {/* Add Note Input */}
                        <div className="mb-6 bg-slate-800/50 p-3 rounded-lg border border-white/5">
                            <div className="flex gap-2">
                                <textarea
                                    value={newNoteContent}
                                    onChange={(e) => setNewNoteContent(e.target.value)}
                                    placeholder="Add a collaborative note..."
                                    className="flex-1 bg-slate-900 border border-white/10 rounded p-2 text-sm text-white focus:outline-none focus:border-cyan-500/50 resize-none h-20"
                                />
                                <button
                                    onClick={handleAddNote}
                                    disabled={!newNoteContent.trim()}
                                    className="px-4 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded font-medium transition-colors flex items-center justify-center"
                                >
                                    <MessageSquare className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        <div className="space-y-4 border-l-2 border-white/5 ml-2 pl-6 relative">
                            {/* Generate activity timeline from case data */}
                            {(() => {
                                const activities = [];

                                // Notes
                                caseNotes.forEach(note => {
                                    activities.push({
                                        type: 'note',
                                        timestamp: new Date(note.timestamp),
                                        title: note.content,
                                        user: note.author_email || 'Unknown',
                                        color: 'amber',
                                        icon: MessageSquare
                                    });
                                });

                                // Evidence additions
                                evidence.forEach(ev => {
                                    activities.push({
                                        type: 'evidence',
                                        timestamp: new Date(ev.created_at),
                                        title: `Evidence "${ev.title}" added to case.`,
                                        user: caseData.creator_email || 'Unknown Agent',
                                        color: 'cyan'
                                    });
                                });

                                // Investigation links
                                investigations.forEach(inv => {
                                    activities.push({
                                        type: 'investigation',
                                        timestamp: new Date(inv.added_to_case_at || inv.created_at),
                                        title: `Investigation "${inv.query_value.substring(0, 20)}..." linked.`,
                                        user: caseData.creator_email || 'Unknown Agent',
                                        color: 'slate'
                                    });
                                });

                                // Case creation
                                activities.push({
                                    type: 'case',
                                    timestamp: new Date(caseData.created_at),
                                    title: 'Case profile created.',
                                    user: caseData.creator_email || 'Unknown Agent',
                                    color: 'slate'
                                });

                                // Sort by time (newest first)
                                activities.sort((a, b) => b.timestamp - a.timestamp);

                                const getActivityColor = (color) => {
                                    switch (color) {
                                        case 'cyan': return 'bg-cyan-500 border-cyan-500';
                                        case 'amber': return 'bg-amber-500 border-amber-500';
                                        default: return 'bg-slate-600 border-slate-600';
                                    }
                                };

                                return activities.length > 0 ? activities.map((activity, idx) => (
                                    <div key={idx} className="relative group">
                                        <span className={`absolute -left-[31px] top-1 w-3 h-3 rounded-full border-2 border-slate-900 ${getActivityColor(activity.color)}`}></span>

                                        <div className={`p-3 rounded-lg border ${activity.type === 'note' ? 'bg-amber-500/5 border-amber-500/20' : 'border-transparent'}`}>
                                            <p className={`text-sm ${activity.color === 'cyan' ? 'text-white' : (activity.color === 'amber' ? 'text-amber-100' : 'text-slate-300')}`}>
                                                {activity.title}
                                            </p>
                                            <p className="text-xs text-slate-500 mt-1 flex items-center gap-2">
                                                <span>
                                                    {activity.timestamp.toLocaleDateString('en-US', {
                                                        month: 'short', day: 'numeric', year: 'numeric'
                                                    })}, {activity.timestamp.toLocaleTimeString('en-US', {
                                                        hour: '2-digit', minute: '2-digit'
                                                    })}
                                                </span>
                                                <span>•</span>
                                                <span className="flex items-center gap-1">
                                                    <UserIcon className="w-3 h-3" />
                                                    {activity.user}
                                                </span>
                                            </p>
                                        </div>
                                    </div>
                                )) : (
                                    <p className="text-sm text-slate-500">No activity recorded yet.</p>
                                );
                            })()}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CaseDetails;
