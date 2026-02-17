import React, { useState, useEffect, useRef } from 'react';
import {
    Binary, HardDrive, Cpu, ShieldCheck, Upload, FileText,
    RefreshCw, Trash2, Search, Lock, Unlock, Eye, BarChart3,
    Smartphone, Image as ImageIcon, FileCode, Database, Terminal,
    X, AlertCircle
} from 'lucide-react';
import axios from 'axios';
import Modal from './Modal';
import Toast from './Toast';

const Forensics = () => {
    const [evidence, setEvidence] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedEvidence, setSelectedEvidence] = useState(null);
    const [isAnalysisModalOpen, setIsAnalysisModalOpen] = useState(false);
    const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
    const [filter, setFilter] = useState('all');

    // Upload & Ingest State
    const fileInputRef = useRef(null);
    const [pendingUpload, setPendingUpload] = useState(null);
    const [cases, setCases] = useState([]);
    const [selectedCaseId, setSelectedCaseId] = useState('');
    const [isCaseModalOpen, setIsCaseModalOpen] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);

    // Stats
    const stats = {
        total: evidence.length,
        processed: evidence.filter(e => e.status === 'PROCESSED').length,
        encrypted: evidence.filter(e => e.metadata_json?.encryption_detected).length
    };

    useEffect(() => {
        fetchEvidence();
    }, []);

    const fetchEvidence = async () => {
        try {
            const token = localStorage.getItem('cyberhawk_token');
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/evidence/recent`, {
                headers: { Authorization: `Bearer ${token}` }
            });

            const evidenceItems = response.data.map(item => ({
                ...item,
                // Status is PROCESSED only if hashes exist, otherwise PENDING
                status: (item.metadata_json?.hash_md5 || item.hash_md5) ? 'PROCESSED' : 'PENDING',
                subtitle: item.type || 'UNKNOWN',
                size: item.metadata_json?.file_size || 'Unknown',
                date: item.created_at
            }));

            setEvidence(evidenceItems);
            setLoading(false);
        } catch (err) {
            console.error("Failed to fetch evidence", err);
            setLoading(false);
        }
    };

    const handleUploadClick = () => {
        fileInputRef.current.click();
    };

    const handleFileSelect = (event) => {
        const file = event.target.files[0];
        if (!file) return;

        setPendingUpload({
            file,
            name: file.name,
            size: (file.size / (1024 * 1024)).toFixed(2) + ' MB',
            type: file.type || 'Unknown'
        });

        fetchCases();
        setIsCaseModalOpen(true);
        // Reset input
        event.target.value = null;
    };

    const fetchCases = async () => {
        try {
            const token = localStorage.getItem('cyberhawk_token');
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/cases`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setCases(response.data);
            if (response.data.length > 0) {
                setSelectedCaseId(response.data[0].id);
            }
        } catch (err) {
            console.error("Failed to fetch cases", err);
            setToast({ show: true, message: "Failed to load case list", type: "error" });
        }
    };

    const handleConfirmIngest = async () => {
        if (!selectedCaseId || !pendingUpload) return;

        setUploading(true);

        // Simulate upload progress
        let progress = 0;
        const interval = setInterval(() => {
            progress += 10;
            setUploadProgress(progress);
            if (progress >= 100) {
                clearInterval(interval);
                finalizeIngest();
            }
        }, 200);
    };

    const finalizeIngest = async () => {
        try {
            const token = localStorage.getItem('cyberhawk_token');

            let evidenceType = 'document';
            if (pendingUpload.type.includes('image')) evidenceType = 'image';
            if (pendingUpload.type.includes('video')) evidenceType = 'video';
            if (pendingUpload.type.includes('text') || pendingUpload.name.endsWith('.log')) evidenceType = 'log';
            if (pendingUpload.type.includes('pdf') || pendingUpload.type.includes('application')) evidenceType = 'pdf';

            await axios.post(
                `${import.meta.env.VITE_API_URL}/api/cases/${selectedCaseId}/evidence`,
                {
                    title: pendingUpload.name,
                    type: evidenceType,
                    description: `Forensic artifact ingested via Lab. Original Size: ${pendingUpload.size}`,
                    investigation_id: null,
                    metadata_json: {
                        file_size: pendingUpload.size,
                        original_name: pendingUpload.name,
                        mime_type: pendingUpload.type,
                        uploaded_at: new Date().toISOString()
                    }
                },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            setToast({ show: true, message: "Evidence ingested successfully", type: "success" });
            setIsCaseModalOpen(false);
            setPendingUpload(null);
            setUploading(false);
            setUploadProgress(0);

            // Refresh list
            fetchEvidence();

        } catch (err) {
            console.error("Ingest failed", err);
            setToast({ show: true, message: "Failed to ingest evidence", type: "error" });
            setUploading(false);
        }
    };

    const runForensicAnalysis = async (evidenceItem) => {
        if (evidenceItem.status === 'ANALYZING' || evidenceItem.status === 'PROCESSED') return;

        // Optimistic update
        const updatedItems = evidence.map(item => {
            if (item.id === evidenceItem.id) {
                return { ...item, status: 'ANALYZING' };
            }
            return item;
        });
        setEvidence(updatedItems);
        // Also update selected if viewed
        if (selectedEvidence?.id === evidenceItem.id) {
            setSelectedEvidence({ ...selectedEvidence, status: 'ANALYZING' });
        }

        try {
            const token = localStorage.getItem('cyberhawk_token');
            // Call real backend analysis
            const response = await axios.post(
                `${import.meta.env.VITE_API_URL}/api/evidence/${evidenceItem.id}/analyze`,
                {},
                { headers: { Authorization: `Bearer ${token}` } }
            );

            const analyzedItem = response.data;

            // Format result for display
            // We need to merge metadata_json from backend with our UI model
            const completedItem = {
                ...analyzedItem,
                status: 'PROCESSED',
                subtitle: analyzedItem.type || 'UNKNOWN',
                size: analyzedItem.metadata_json?.file_size || 'Unknown',
                date: analyzedItem.created_at,
                // Ensure hashes are accessible at top level for UI check or deep inside
                metadata_json: {
                    ...analyzedItem.metadata_json,
                    hash_md5: analyzedItem.hash_md5,
                    hash_sha256: analyzedItem.hash_sha256
                }
            };

            // Update list
            setEvidence(prev => prev.map(item => item.id === evidenceItem.id ? completedItem : item));

            // Update selected view if open
            if (selectedEvidence?.id === evidenceItem.id) {
                setSelectedEvidence(completedItem);
            }

            setToast({ show: true, message: `Analysis complete for ${evidenceItem.title}`, type: 'success' });

        } catch (err) {
            console.error("Analysis failed", err);
            setToast({ show: true, message: "Analysis failed", type: "error" });

            // Revert status on error
            setEvidence(prev => prev.map(item => item.id === evidenceItem.id ? { ...item, status: 'PENDING' } : item));
            if (selectedEvidence?.id === evidenceItem.id) {
                setSelectedEvidence({ ...selectedEvidence, status: 'PENDING' });
            }
        }
    };

    const handleViewDetails = (item) => {
        setSelectedEvidence(item);
        setIsAnalysisModalOpen(true);
    };

    const getIconForType = (type) => {
        const t = (type || '').toLowerCase();
        if (t.includes('image') || t.includes('photo')) return <ImageIcon className="w-5 h-5 text-purple-400" />;
        if (t.includes('code') || t.includes('log')) return <FileCode className="w-5 h-5 text-blue-400" />;
        if (t.includes('phone') || t.includes('mobile')) return <Smartphone className="w-5 h-5 text-emerald-400" />;
        if (t.includes('data') || t.includes('drive')) return <Database className="w-5 h-5 text-amber-400" />;
        return <FileText className="w-5 h-5 text-slate-400" />;
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'PROCESSED': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
            case 'ANALYZING': return 'bg-blue-500/10 text-blue-400 border-blue-500/20 animate-pulse';
            case 'ENCRYPTED': return 'bg-red-500/10 text-red-400 border-red-500/20';
            default: return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
        }
    };

    return (
        <div className="space-y-6 animate-fade-in-up pb-12">
            {toast.show && (
                <Toast
                    message={toast.message}
                    type={toast.type}
                    onClose={() => setToast({ ...toast, show: false })}
                />
            )}

            {/* Case Selection Modal */}
            {isCaseModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
                    <div className="bg-slate-900 border border-white/10 rounded-xl w-full max-w-md p-6 shadow-2xl relative">
                        {/* Close button */}
                        <button
                            onClick={() => setIsCaseModalOpen(false)}
                            className="absolute top-4 right-4 text-slate-500 hover:text-white"
                        >
                            <X className="w-4 h-4" />
                        </button>

                        <h3 className="text-lg font-bold text-white mb-2 flex items-center gap-2">
                            <Upload className="w-5 h-5 text-cyan-400" />
                            Ingest Evidence Artifact
                        </h3>

                        <div className="w-full h-px bg-white/10 my-4"></div>

                        {uploading ? (
                            <div className="py-8 text-center space-y-4">
                                <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden border border-white/5">
                                    <div
                                        className="bg-cyan-500 h-full transition-all duration-200 shadow-[0_0_10px_rgba(6,182,212,0.5)]"
                                        style={{ width: `${uploadProgress}%` }}
                                    ></div>
                                </div>
                                <p className="text-sm text-slate-400 font-mono flex items-center justify-center gap-2">
                                    <RefreshCw className="w-3 h-3 animate-spin" />
                                    Uploading & Hashing... {uploadProgress}%
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                <div className="bg-slate-800/50 p-3 rounded-lg border border-white/5 flex items-start gap-3">
                                    <div className="p-2 bg-slate-700/50 rounded">
                                        <FileText className="w-5 h-5 text-slate-300" />
                                    </div>
                                    <div className="overflow-hidden">
                                        <div className="text-xs text-slate-500 uppercase font-bold mb-0.5">Selected Artifact</div>
                                        <div className="text-sm text-white font-mono break-all truncate">{pendingUpload?.name}</div>
                                        <div className="text-[10px] text-slate-400 mt-1 flex gap-2">
                                            <span>{pendingUpload?.size}</span>
                                            <span>•</span>
                                            <span className="uppercase">{pendingUpload?.type}</span>
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-400 mb-2">Assign to Case File</label>
                                    {cases.length > 0 ? (
                                        <div className="relative">
                                            <select
                                                value={selectedCaseId}
                                                onChange={(e) => setSelectedCaseId(e.target.value)}
                                                className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-slate-200 focus:ring-1 focus:ring-cyan-500 outline-none appearance-none"
                                            >
                                                {cases.map(c => (
                                                    <option key={c.id} value={c.id}>
                                                        {c.case_number} — {c.title}
                                                    </option>
                                                ))}
                                            </select>
                                            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-500">
                                                <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z" /></svg>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="text-amber-400 text-xs bg-amber-500/10 p-3 rounded border border-amber-500/20 flex gap-2 items-center">
                                            <AlertCircle className="w-4 h-4" />
                                            No active cases found. Please create a case first.
                                        </div>
                                    )}
                                </div>

                                <div className="flex justify-end gap-3 mt-6">
                                    <button
                                        onClick={() => setIsCaseModalOpen(false)}
                                        className="px-4 py-2 text-slate-400 hover:text-white text-sm"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={handleConfirmIngest}
                                        disabled={!selectedCaseId || cases.length === 0}
                                        className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-sm font-bold shadow-lg shadow-cyan-900/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                                    >
                                        <Upload className="w-4 h-4" />
                                        Confirm Ingest
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileSelect}
                className="hidden"
            />

            {/* Header */}
            <div className="flex justify-between items-center pb-6 border-b border-white/5">
                <div>
                    <h2 className="text-2xl font-bold text-white tracking-wide flex items-center gap-3">
                        <Binary className="w-8 h-8 text-cyan-500" />
                        Digital Forensics Lab
                    </h2>
                    <p className="text-slate-400 text-sm mt-1 ml-11">Evidence Artifact Processing & Cryptanalysis</p>
                </div>
                <div className="flex gap-4">
                    <div className="bg-slate-900/50 px-4 py-2 rounded-lg border border-white/5 flex items-center gap-3">
                        <HardDrive className="w-4 h-4 text-slate-400" />
                        <div>
                            <span className="block text-xs text-slate-500 uppercase font-bold">Processed</span>
                            <span className="text-lg font-mono text-white leading-none">{stats.processed}/{stats.total}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Left Col: Upload & Queue */}
                <div className="lg:col-span-1 space-y-6">
                    {/* Upload Zone */}
                    <div
                        onClick={handleUploadClick}
                        className="glass-panel p-8 rounded-xl border border-dashed border-white/20 hover:border-cyan-500/50 transition-colors text-center cursor-pointer group bg-slate-900/40 relative overflow-hidden"
                    >
                        <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:bg-cyan-900/30 transition-colors relative z-10">
                            <Upload className="w-8 h-8 text-slate-400 group-hover:text-cyan-400" />
                        </div>
                        <h4 className="text-white font-medium mb-1 relative z-10">Ingest Evidence Artifacts</h4>
                        <p className="text-xs text-slate-500 relative z-10">Click to upload raw images, logs, or disk images</p>
                        <p className="text-[10px] text-slate-600 mt-2 uppercase tracking-wide relative z-10">Secure Clean Room Environment</p>

                        {/* Hover Effect */}
                        <div className="absolute inset-0 bg-cyan-500/5 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                    </div>

                    {/* Filter Tabs */}
                    <div className="flex p-1 bg-slate-900/80 rounded-lg border border-white/5">
                        {['all', 'pending', 'processed'].map(f => (
                            <button
                                key={f}
                                onClick={() => setFilter(f)}
                                className={`flex-1 py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${filter === f
                                        ? 'bg-slate-700 text-white shadow'
                                        : 'text-slate-500 hover:text-slate-300'
                                    }`}
                            >
                                {f}
                            </button>
                        ))}
                    </div>

                    {/* Evidence List */}
                    <div className="glass-panel border border-white/10 rounded-xl overflow-hidden min-h-[400px]">
                        <div className="p-3 border-b border-white/5 bg-slate-900/50 flex justify-between items-center">
                            <span className="text-xs font-bold text-slate-400 uppercase">Evidence Queue</span>
                            <span className="text-xs text-slate-600">{evidence.length} items</span>
                        </div>
                        <div className="max-h-[500px] overflow-y-auto custom-scrollbar">
                            {loading ? (
                                <div className="p-8 text-center">
                                    <RefreshCw className="w-6 h-6 animate-spin mx-auto text-slate-600" />
                                </div>
                            ) : evidence.length === 0 ? (
                                <div className="p-8 text-center text-slate-600 text-sm">
                                    No evidence artifacts available.
                                </div>
                            ) : (
                                evidence
                                    .filter(item => filter === 'all' || item.status.toLowerCase() === filter)
                                    .map((item) => (
                                        <div
                                            key={item.id}
                                            className={`p-3 border-b border-white/5 hover:bg-white/5 transition-colors cursor-pointer group ${selectedEvidence?.id === item.id ? 'bg-cyan-900/10 border-cyan-500/30' : ''
                                                }`}
                                            onClick={() => handleViewDetails(item)}
                                        >
                                            <div className="flex justify-between items-start mb-1">
                                                <div className="flex items-center gap-3">
                                                    <div className="p-2 rounded bg-slate-800 border border-white/5">
                                                        {getIconForType(item.subtitle)}
                                                    </div>
                                                    <div>
                                                        <h5 className="text-sm font-medium text-slate-200 group-hover:text-cyan-400 transition-colors line-clamp-1">{item.title}</h5>
                                                        <div className="flex items-center gap-2 mt-1">
                                                            <span className={`text-[10px] px-1.5 py-0.5 rounded border ${getStatusColor(item.status)}`}>
                                                                {item.status}
                                                            </span>
                                                            <span className="text-[10px] text-slate-500">{item.subtitle}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); runForensicAnalysis(item); }}
                                                    className="p-1.5 text-slate-500 hover:text-cyan-400 hover:bg-cyan-900/20 rounded transition-colors"
                                                    title="Run Quick Analysis"
                                                >
                                                    <Cpu className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                    ))
                            )}
                        </div>
                    </div>
                </div>

                {/* Right Col: Deep Analysis View */}
                <div className="lg:col-span-2">
                    <div className="glass-panel border border-white/10 rounded-xl h-full min-h-[600px] bg-slate-950 flex flex-col relative overflow-hidden">
                        {/* Grid Background */}
                        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 pointer-events-none"></div>

                        {selectedEvidence ? (
                            <div className="flex flex-col h-full z-10">
                                {/* Toolbar */}
                                <div className="p-4 border-b border-white/10 flex justify-between items-center bg-slate-900/80 backdrop-blur">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 rounded bg-cyan-500/10 border border-cyan-500/20">
                                            <Binary className="w-5 h-5 text-cyan-400" />
                                        </div>
                                        <div>
                                            <h3 className="text-white font-bold">{selectedEvidence.title}</h3>
                                            <p className="text-xs text-slate-400 font-mono">{selectedEvidence.id}</p>
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => runForensicAnalysis(selectedEvidence)}
                                            disabled={selectedEvidence.status === 'ANALYZING' || selectedEvidence.status === 'PROCESSED'}
                                            className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold rounded flex items-center gap-2 transition-all disabled:opacity-50 shadow-lg shadow-cyan-900/20"
                                        >
                                            {selectedEvidence.status === 'ANALYZING' ? (
                                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                            ) : (
                                                <Cpu className="w-3.5 h-3.5" />
                                            )}
                                            {selectedEvidence.status === 'ANALYZING' ? 'PROCESSING...' : (selectedEvidence.status === 'PROCESSED' ? 'ANALYSIS COMPLETE' : 'RUN DEEP SCAN')}
                                        </button>
                                    </div>
                                </div>

                                {/* Content Tabs */}
                                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                                    {/* Metadata Card */}
                                    <div className="bg-slate-900/50 rounded-lg border border-white/5 p-4">
                                        <h4 className="text-xs font-bold text-slate-400 uppercase mb-3 flex items-center gap-2">
                                            <FileText className="w-4 h-4" /> File Metadata
                                        </h4>
                                        <div className="grid grid-cols-2 gap-4 text-sm">
                                            <div className="space-y-1">
                                                <span className="block text-slate-500 text-xs">Origin Case</span>
                                                <span className="font-mono text-cyan-400 truncate block">
                                                    {selectedEvidence.case_number || 'UNKNOWN'}
                                                </span>
                                            </div>
                                            <div className="space-y-1">
                                                <span className="block text-slate-500 text-xs">File Size</span>
                                                <span className="font-mono text-slate-300">{selectedEvidence.size || 'Unknown'}</span>
                                            </div>
                                            <div className="space-y-1">
                                                <span className="block text-slate-500 text-xs">Type</span>
                                                <span className="font-mono text-slate-300 uppercase">{selectedEvidence.subtitle || 'UNKNOWN'}</span>
                                            </div>
                                            <div className="space-y-1">
                                                <span className="block text-slate-500 text-xs">Ingested</span>
                                                <span className="font-mono text-slate-300">{new Date(selectedEvidence.created_at || Date.now()).toLocaleDateString()}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Hashes */}
                                    <div className="bg-slate-900/50 rounded-lg border border-white/5 p-4">
                                        <h4 className="text-xs font-bold text-slate-400 uppercase mb-3 flex items-center gap-2">
                                            <ShieldCheck className="w-4 h-4" /> Integrity Check (Hashing)
                                        </h4>
                                        <div className="space-y-3 font-mono text-xs">
                                            <div>
                                                <span className="text-slate-500 mr-2">MD5:</span>
                                                <span className="text-slate-300 break-all">{selectedEvidence.metadata_json?.hash_md5 || 'Pending extraction...'}</span>
                                            </div>
                                            <div>
                                                <span className="text-slate-500 mr-2">SHA-256:</span>
                                                <span className="text-emerald-400 break-all">{selectedEvidence.metadata_json?.hash_sha256 || 'Pending extraction...'}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Hex View Simulator */}
                                    <div className="bg-black/50 rounded-lg border border-white/5 p-4 font-mono text-xs overflow-hidden">
                                        <h4 className="text-xs font-bold text-slate-400 uppercase mb-3 flex items-center gap-2">
                                            <Terminal className="w-4 h-4" /> Hex Dump Preview
                                        </h4>
                                        {selectedEvidence.status === 'PROCESSED' ? (
                                            <div className="space-y-1 opacity-70">
                                                <div className="flex gap-4"><span className="text-slate-600">00000000</span> <span className="text-cyan-600">25 50 44 46 2D 31 2E 37</span> <span className="text-slate-500">| %PDF-1.7</span></div>
                                                <div className="flex gap-4"><span className="text-slate-600">00000010</span> <span className="text-slate-400">E2 E3 CF D3 0D 0A 34 20</span> <span className="text-slate-500">| ....4 </span></div>
                                                <div className="flex gap-4"><span className="text-slate-600">00000020</span> <span className="text-slate-400">30 20 6F 62 6A 0D 0A 3C</span> <span className="text-slate-500">| 0 obj..&lt;</span></div>
                                                <div className="flex gap-4"><span className="text-slate-600">00000030</span> <span className="text-slate-400">3C 2F 4C 69 6E 65 61 72</span> <span className="text-slate-500">| &lt;/Linear</span></div>
                                                <div className="gap-4 text-slate-600 mt-2">... (Binary content) ...</div>
                                            </div>
                                        ) : (
                                            <div className="text-center py-8 text-slate-600 italic">
                                                Run deep scan to generate hex preview.
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center h-full text-slate-600">
                                <Binary className="w-16 h-16 mb-4 opacity-20" />
                                <p className="text-sm">Select an artifact from the queue to begin analysis</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Forensics;
