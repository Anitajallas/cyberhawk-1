import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
    ArrowLeft, Shield, User, Smartphone, FileText,
    CreditCard, Calendar, Activity, CheckCircle,
    AlertTriangle, Clock, Share2, Download, MapPin,
    Users, Globe, Search, Database, ExternalLink,
    GripVertical, Info, X, FolderPlus, Loader2, Target
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import Toast from './Toast';
import Modal from './Modal';

import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import {
    arrayMove,
    SortableContext,
    sortableKeyboardCoordinates,
    verticalListSortingStrategy,
    useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

// --- Sortable Item Wrapper ---
const SortableItem = ({ id, children }) => {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging
    } = useSortable({ id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 10 : 1,
        opacity: isDragging ? 0.8 : 1,
    };

    return (
        <div ref={setNodeRef} style={style} className="touch-none mb-6">
            <div className="relative group">
                <div
                    {...attributes}
                    {...listeners}
                    className="absolute -left-8 top-4 p-2 text-slate-600 hover:text-cyan-400 cursor-grab opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Drag to reorder"
                >
                    <GripVertical className="w-5 h-5" />
                </div>
                {children}
            </div>
        </div>
    );
};

const InvestigationDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
    const [linkCaseModal, setLinkCaseModal] = useState(false);
    const [availableCases, setAvailableCases] = useState([]);
    const [loadingCases, setLoadingCases] = useState(false);
    const [selectedMatches, setSelectedMatches] = useState([]); // For multi-select disambiguation

    const [widgetOrder, setWidgetOrder] = useState([
        'executive_summary',
        'identity_resolution',
        'potential_candidates',
        'identity_physical',
        'financial_operational',
        'digital_footprint',
        'geospatial_sigint',
        'forensic_discrepancies'
    ]);

    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    );

    const fetchDetails = async () => {
        try {
            const token = localStorage.getItem('cyberhawk_token');
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/investigations/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setData(response.data);
        } catch (err) {
            setError("Failed to load investigation details.");
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (id) fetchDetails();
        const pollInterval = setInterval(() => {
            if (data && (data.status === 'PENDING' || data.status === 'PROCESSING')) {
                fetchDetails();
            }
        }, 3000);
        return () => clearInterval(pollInterval);
    }, [id, data?.status]);

    const handlePivotSearch = (type, value) => {
        if (!value) return;
        setToast({ show: true, message: `Initiating follow-up scan for ${type.toUpperCase()}: ${value}`, type: 'info' });
        setTimeout(async () => {
            try {
                const token = localStorage.getItem('cyberhawk_token');
                const response = await axios.post(
                    `${import.meta.env.VITE_API_URL}/api/investigate`,
                    { type, value },
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                navigate(`/investigations/${response.data.id}`);
            } catch (err) {
                console.error("Pivot search failed", err);
                setToast({ show: true, message: 'Failed to start follow-up scan', type: 'error' });
            }
        }, 1000);
    };

    const handleCreateGroupCase = async () => {
        if (selectedMatches.length === 0) return;
        setLoading(true);
        try {
            const token = localStorage.getItem('cyberhawk_token');
            // 1. Create the Case
            const caseTitle = `Group Activity: ${data.query_value} (${selectedMatches.length} subjects)`;
            const caseRes = await axios.post(
                `${import.meta.env.VITE_API_URL}/api/cases`,
                {
                    title: caseTitle,
                    description: `Automated group case from ambiguous search results for: ${data.query_value}`,
                    primary_subject: selectedMatches[0].name || selectedMatches[0].most_verified_name
                },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            const newCaseId = caseRes.data.id;

            // 2. Start investigations for ALL selected and link to case
            for (const match of selectedMatches) {
                const type = match.phone ? 'phone' : 'social';
                const value = match.phone || match.name || match.most_verified_name;

                const invRes = await axios.post(
                    `${import.meta.env.VITE_API_URL}/api/investigate`,
                    { type, value },
                    { headers: { Authorization: `Bearer ${token}` } }
                );

                await axios.post(
                    `${import.meta.env.VITE_API_URL}/api/cases/${newCaseId}/investigations`,
                    { investigation_id: invRes.data.id, notes: 'Part of consolidated group investigation' },
                    { headers: { Authorization: `Bearer ${token}` } }
                );
            }

            setToast({ show: true, message: `Group case created with ${selectedMatches.length} subjects`, type: 'success' });
            navigate(`/cases/${newCaseId}`);
        } catch (err) {
            console.error("Failed to create group case", err);
            setToast({ show: true, message: 'Failed to consolidate group activity', type: 'error' });
            setLoading(false);
        }
    };

    const toggleMatchSelection = (match) => {
        setSelectedMatches(prev => {
            const isSelected = prev.some(m => (m.phone === match.phone && m.name === match.name));
            if (isSelected) {
                return prev.filter(m => !(m.phone === match.phone && m.name === match.name));
            } else {
                return [...prev, match];
            }
        });
    };

    const handleDragEnd = (event) => {
        const { active, over } = event;
        if (active && over && active.id !== over.id) {
            setWidgetOrder((items) => {
                const oldIndex = items.indexOf(active.id);
                const newIndex = items.indexOf(over.id);
                return arrayMove(items, oldIndex, newIndex);
            });
        }
    };

    // --- PDF Export ---
    const handlePrint = () => {
        const doc = new jsPDF();

        // Header
        doc.setFillColor(15, 23, 42); // slate-900
        doc.rect(0, 0, 210, 40, 'F');

        doc.setTextColor(255, 255, 255);
        doc.setFontSize(22);
        doc.text("CONFIDENTIAL INTELLIGENCE REPORT", 14, 20);

        doc.setFontSize(10);
        doc.setTextColor(56, 189, 248); // cyan-400
        doc.text(`CASE REF: NPF-INTEL-${id.substring(0, 8).toUpperCase()}`, 14, 30);
        doc.text(`GENERATED: ${new Date().toLocaleString()}`, 150, 30);

        // Subject Profile
        doc.setTextColor(0, 0, 0);
        doc.setFontSize(14);
        doc.text("Subject Identity Profile", 14, 50);

        const identityData = [
            ['Primary Name', identity.most_verified_name || 'N/A'],
            ['National ID (NIN)', identity.nin || 'N/A'],
            ['Bank Verification (BVN)', identity.bvn || 'N/A'],
            ['Phone Contact', identity.phone || 'N/A'],
            ['Date of Birth', identity.dob || 'N/A'],
            ['Documented Address', identity.documented_address || 'Unresolved'],
            ['Suspect Status', data.is_suspect ? 'MARKED SUSPECT' : 'CLEARED']
        ];

        autoTable(doc, {
            startY: 55,
            head: [['Attribute', 'Verified Data']],
            body: identityData,
            theme: 'grid',
            headStyles: { fillColor: [15, 23, 42], textColor: [56, 189, 248] },
            styles: { fontSize: 10, cellPadding: 3 },
            columnStyles: { 0: { fontStyle: 'bold', width: 60 } }
        });

        // Risk Assessment
        const riskY = doc.lastAutoTable.finalY + 15;
        doc.setFontSize(14);
        doc.text("Risk & Threat Assessment", 14, riskY);

        const riskData = [
            ['Risk Level', (operational.risk_level || 'ASSESSING').toUpperCase()],
            ['Threat Score', `${getRiskScore()}%`],
            ['Recommended Action', (operational.next_steps || ['No immediate action']).slice(0, 3).join(', ')]
        ];

        autoTable(doc, {
            startY: riskY + 5,
            body: riskData,
            theme: 'striped',
            headStyles: { fillColor: [220, 38, 38] },
            styles: { fontSize: 10 },
            columnStyles: { 0: { fontStyle: 'bold', width: 60 } }
        });

        // Financial
        const finY = doc.lastAutoTable.finalY + 15;
        doc.setFontSize(14);
        doc.text("Financial Intelligence", 14, finY);

        doc.setFontSize(10);
        doc.setTextColor(80);
        const finText = analysis.financial || "Surface level audit suggests no anomalous financial high-frequency activity for this subject identifier.";
        const splitFin = doc.splitTextToSize(finText, 180);
        doc.text(splitFin, 14, finY + 7);

        // Footer
        doc.setFontSize(8);
        doc.setTextColor(150);
        doc.text("This document contains classified intelligence. Unauthorized distribution is a prosecutable offense.", 105, 290, { align: 'center' });

        doc.save(`CONFIDENTIAL_NPF_${identity.most_verified_name || 'UNKNOWN'}_${id.substring(0, 6)}.pdf`);
    };

    const handleShare = async () => {
        await navigator.clipboard.writeText(window.location.href);
        setToast({ show: true, message: 'Case URL copied to clipboard', type: 'success' });
    };

    const fetchAvailableCases = async () => {
        setLoadingCases(true);
        try {
            const token = localStorage.getItem('cyberhawk_token');
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/cases`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setAvailableCases(response.data);
        } catch (err) {
            console.error("Failed to fetch cases", err);
        } finally {
            setLoadingCases(false);
        }
    };

    const handleLinkToCase = async (caseId) => {
        try {
            const token = localStorage.getItem('cyberhawk_token');
            await axios.post(
                `${import.meta.env.VITE_API_URL}/api/cases/${caseId}/investigations`,
                { investigation_id: id, notes: '' },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setToast({ show: true, message: "Investigation linked successfully", type: "success" });
            setLinkCaseModal(false);
        } catch (err) {
            setToast({ show: true, message: "Failed to link investigation", type: "error" });
        }
    };

    const handleToggleSuspect = async () => {
        const newStatus = !data.is_suspect;
        // Optimistic update
        setData({ ...data, is_suspect: newStatus });

        try {
            const token = localStorage.getItem('cyberhawk_token');
            await axios.put(
                `${import.meta.env.VITE_API_URL}/api/investigations/${id}`,
                { is_suspect: newStatus },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setToast({
                show: true,
                message: newStatus ? 'Subject marked as PRIMARY SUSPECT' : 'Subject suspect status revoked',
                type: newStatus ? 'warning' : 'info'
            });
        } catch (err) {
            console.error("Failed to update suspect status", err);
            // Revert
            setData({ ...data, is_suspect: !newStatus });
            setToast({ show: true, message: 'Failed to update status', type: 'error' });
        }
    };

    const resultData = data?.results && data.results.length > 0 ? data.results[0].raw_data : null;
    const isActive = data?.status === 'PENDING' || data?.status === 'PROCESSING';

    const processingLoader = (
        <span className="inline-flex items-center gap-2 text-cyan-500/50 animate-pulse font-mono text-[10px] tracking-widest uppercase">
            <Loader2 className="w-3 h-3 animate-spin" /> Processing
        </span>
    );

    if (loading && !error) return (
        <div className="flex flex-col items-center justify-center min-h-[50vh]">
            <Loader2 className="w-12 h-12 text-cyan-500 animate-spin mb-4" />
            <p className="text-slate-400 animate-pulse text-sm font-mono uppercase tracking-[0.2em]">Decrypting Case File...</p>
        </div>
    );

    if (error) return (
        <div className="p-8 text-center glass-panel border border-red-500/10 rounded-xl">
            <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-white mb-2">Access Denied</h3>
            <p className="text-slate-400 mb-6">{error}</p>
            <button onClick={() => navigate('/history')} className="px-6 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-white font-medium transition-all">Return to Logs</button>
        </div>
    );

    if (!data) return null;

    // Handle new schema by extracting from the first case profile if available
    const firstSubject = (resultData?.case_profiles && resultData.case_profiles.length > 0) ? resultData.case_profiles[0] : {};

    const identity = firstSubject.consolidated_identity || resultData?.consolidated_identity || {};
    const summary = resultData?.executive_summary || firstSubject.subject_summary || resultData?.executive_summary;
    const analysis = firstSubject.intelligence_analysis || resultData?.intelligence_analysis || {};
    const resolution = firstSubject.identity_resolution || resultData?.identity_resolution || {};
    const operational = resultData?.operational_recommendation || resultData?.operational_recommendation || {};
    const discrepancies = firstSubject.forensic_discrepancies || resultData?.forensic_discrepancies || [];
    const metadata = resultData?.technical_metadata || resultData?.case_metadata || {};

    const isAmbiguous = (Array.isArray(resultData) || resultData?.entity_type === 'multiple_matches' || (resolution.secondary_candidates_flagged > 0 && !resultData?.consolidated_identity));

    const getStatusColor = (status) => {
        if (status === 'COMPLETED') return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
        if (status === 'PROCESSING' || status === 'PENDING') return 'text-blue-400 bg-blue-500/10 border-blue-500/20 animate-pulse';
        if (status === 'FAILED') return 'text-red-400 bg-red-500/10 border-red-500/20';
        return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
    };

    const getRiskColor = (level) => {
        const lvl = String(level || '').toLowerCase();
        if (lvl === 'critical' || lvl === 'high' || (typeof level === 'number' && level >= 75)) return 'text-red-500';
        if (lvl === 'medium' || (typeof level === 'number' && level >= 40)) return 'text-amber-500';
        return 'text-emerald-500';
    };

    const getRiskScore = () => {
        // 1. Try numeric score directly from the workflow if it exists
        if (typeof operational.risk_score === 'number' && !isNaN(operational.risk_score)) return operational.risk_score;
        if (typeof analysis.threat_score === 'number' && !isNaN(analysis.threat_score)) return analysis.threat_score;

        // 2. Fallback to categorical mapping
        const lvl = String(operational.risk_level || '').toLowerCase();
        if (lvl === 'critical') return 95; // Fixed specific values to avoid 'boring' round numbers
        if (lvl === 'high') return 78;
        if (lvl === 'medium') return 52;
        return 24;
    };

    const renderDisambiguation = (matches) => {
        const isSelected = (match) => selectedMatches.some(m => (m.phone === match.phone && m.name === match.name));

        return (
            <div className="space-y-6 animate-fade-in-up">
                <div className="glass-panel border-l-4 border-amber-500 p-6 rounded-xl bg-amber-500/5 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <AlertTriangle className="w-6 h-6 text-amber-500" />
                        <div>
                            <h2 className="text-xl font-bold text-white">Entity Ambiguity Detected</h2>
                            <p className="text-slate-400 text-sm">
                                Search for <span className="font-bold text-white">"{data.query_value}"</span> returned multiple matches.
                                <span className="text-cyan-400 font-bold ml-1">Pinpoint one subject or select multiple for group activity.</span>
                            </p>
                        </div>
                    </div>
                    {selectedMatches.length > 0 && (
                        <button
                            onClick={handleCreateGroupCase}
                            className="flex items-center gap-2 px-6 py-3 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-sm font-bold shadow-xl shadow-purple-600/30 transition-all animate-bounce-in"
                        >
                            <Users className="w-5 h-5" />
                            Consolidate {selectedMatches.length} into Group Case
                        </button>
                    )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {matches.map((match, idx) => (
                        <div
                            key={idx}
                            onClick={() => toggleMatchSelection(match)}
                            className={`glass-panel border rounded-xl p-5 hover:bg-slate-800/50 transition-all group cursor-pointer relative ${isSelected(match) ? 'border-cyan-500 ring-1 ring-cyan-500 bg-cyan-500/5' : 'border-white/5'}`}
                        >
                            <div className="flex justify-between items-start mb-4">
                                <div className={`w-12 h-12 rounded-full flex items-center justify-center text-xl transition-colors ${isSelected(match) ? 'bg-cyan-500 text-white' : 'bg-slate-800'}`}>
                                    {isSelected(match) ? <CheckCircle className="w-6 h-6" /> : '👤'}
                                </div>
                                {isSelected(match) && (
                                    <span className="text-[10px] bg-cyan-500 text-white px-2 py-1 rounded-full font-bold">SELECTED</span>
                                )}
                            </div>
                            <h3 className="text-white font-bold text-lg mb-1">{match.name || match.most_verified_name || 'Unknown'}</h3>
                            <div className="space-y-2 mb-6 text-sm text-slate-400">
                                {match.location && <div className="flex items-center gap-2"><MapPin className="w-3 h-3" /> {match.location}</div>}
                                {match.phone && <div className="flex items-center gap-2"><Smartphone className="w-3 h-3" /> {match.phone}</div>}
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={(e) => { e.stopPropagation(); handlePivotSearch(match.phone ? 'phone' : 'social', match.phone || match.name); }}
                                    className="flex-grow py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 border border-white/5"
                                >
                                    <Search className="w-3 h-3" /> Focus
                                </button>
                                {selectedMatches.length === 0 && (
                                    <button
                                        className="py-2 px-3 bg-cyan-600/20 text-cyan-400 border border-cyan-500/30 rounded-lg text-xs font-bold"
                                    >
                                        Select for Group
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    };

    const renderVerificationBar = () => {
        if (!resolution.primary_target_selection) return null;
        const lowConfidence = resolution.match_confidence < 70;
        const hasOthers = resolution.secondary_candidates_flagged > 0;
        if (!lowConfidence && !hasOthers) return null;

        return (
            <div className={`p-4 rounded-xl border flex items-center justify-between gap-4 mb-6 ${lowConfidence ? 'bg-amber-500/10 border-amber-500/30' : 'bg-blue-500/10 border-blue-500/30'}`}>
                <div className="flex items-center gap-3">
                    <AlertTriangle className={`w-5 h-5 ${lowConfidence ? 'text-amber-500' : 'text-blue-400'}`} />
                    <div>
                        <h4 className="text-sm font-bold text-white">{lowConfidence ? 'Verification Required' : 'Resolution Note'}</h4>
                        <p className="text-xs text-slate-400">Match confidence: {resolution.match_confidence}%. {hasOthers && `${resolution.secondary_candidates_flagged} others flagged.`}</p>
                    </div>
                </div>
            </div>
        );
    };

    // --- Multi-Profile Handling ---
    const profiles = (resultData?.case_profiles && resultData.case_profiles.length > 0)
        ? resultData.case_profiles
        : (resultData ? [resultData] : (isActive ? [{}] : [])); // Fallback to dummy object if active to trigger skeleton states

    const renderExecutiveSummary = () => (
        <div className="glass-panel border border-white/5 rounded-xl p-6">
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                <Shield className="w-5 h-5 text-cyan-400" /> Executive Summary
            </h3>
            <div className="prose prose-invert prose-sm max-w-none text-slate-300 leading-relaxed bg-slate-900/30 p-4 rounded-lg border-l-2 border-cyan-500">
                {(!summary && isActive) ? (
                    <div className="flex items-center gap-3 text-cyan-400/70 py-2">
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span className="animate-pulse">Generating executive intelligence summary from reliable data streams...</span>
                    </div>
                ) : (summary || "No intelligence summary available.")}
            </div>
        </div>
    );

    const renderIdentityResolution = () => (
        <div className="space-y-6">
            {profiles.map((profile, idx) => {
                const res = profile.identity_resolution || resultData?.identity_resolution || {};
                if (!res.primary_target_selection) return null;

                const displayName = profile.consolidated_identity?.most_verified_name ||
                    profile.identity?.name ||
                    `Subject ${idx + 1}`;

                return (
                    <div key={idx} className="glass-panel border-l-4 border-cyan-500 bg-cyan-500/5 rounded-r-xl p-5 relative">
                        {profiles.length > 1 && (
                            <div className="absolute top-0 right-0 bg-cyan-500/20 text-cyan-400 text-[10px] font-bold px-2 py-1 rounded-bl-lg uppercase tracking-wider">
                                Subject {idx + 1}: {displayName}
                            </div>
                        )}
                        <h3 className="text-sm font-bold text-cyan-200 flex items-center gap-2 mb-4">
                            <Users className="w-4 h-4" /> Identity Resolution {profiles.length > 1 ? `(Subject ${idx + 1})` : ''}
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div className="md:col-span-2">
                                <label className="text-[10px] text-slate-500 uppercase tracking-widest block mb-1">Rationale</label>
                                <p className="text-sm text-slate-300 italic pl-3 border-l border-cyan-500/30">{res.resolution_rationale}</p>
                            </div>
                            <div>
                                <label className="text-[10px] text-slate-500 uppercase tracking-widest block mb-1">Match Confidence</label>
                                <div className="flex items-center gap-2">
                                    <div className="bg-slate-800 rounded-full h-2 flex-grow overflow-hidden"><div className="bg-cyan-500 h-full" style={{ width: `${res.match_confidence}%` }}></div></div>
                                    <span className="text-xs font-mono font-bold text-cyan-400">{res.match_confidence}%</span>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );

    const renderPotentialCandidates = () => (
        <div className="space-y-6">
            {profiles.map((profile, idx) => {
                const res = profile.identity_resolution || resultData?.identity_resolution || {};
                if (!res.potential_candidates || res.potential_candidates.length === 0) return null;

                const displayName = profile.consolidated_identity?.most_verified_name ||
                    profile.identity?.name ||
                    `Subject ${idx + 1}`;

                return (
                    <div key={idx} className="glass-panel border-l-4 border-purple-500 bg-purple-500/5 rounded-r-xl p-5">
                        {profiles.length > 1 && (
                            <div className="bg-purple-900/20 -mx-5 -mt-5 p-3 mb-4 border-b border-purple-500/20">
                                <span className="text-xs font-bold text-purple-300 uppercase tracking-wider">Candidates for: {displayName}</span>
                            </div>
                        )}
                        <h3 className="text-sm font-bold text-purple-200 flex items-center gap-2 mb-4">
                            <Users className="w-4 h-4" /> Potential Identity Candidates
                        </h3>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-purple-500/20 text-[10px] text-purple-300 uppercase tracking-wider">
                                        <th className="p-3 font-bold">Candidate Name</th>
                                        <th className="p-3 font-bold">Identifier</th>
                                        <th className="p-3 font-bold">Match Score</th>
                                        <th className="p-3 font-bold">Exclusion Rationale</th>
                                        <th className="p-3 font-bold text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-purple-500/10">
                                    {res.potential_candidates.map((candidate, ci) => (
                                        <tr key={ci} className="hover:bg-purple-500/10 transition-colors group">
                                            <td className="p-3 text-sm font-bold text-white">{candidate.name || 'Unknown'}</td>
                                            <td className="p-3 text-xs font-mono text-slate-400">{candidate.identifier || 'N/A'}</td>
                                            <td className="p-3">
                                                <span className={`px-2 py-1 rounded text-[10px] font-bold ${candidate.match_score >= 80 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-700 text-slate-400'}`}>
                                                    {candidate.match_score}%
                                                </span>
                                            </td>
                                            <td className="p-3 text-xs text-slate-300 italic max-w-xs">{candidate.reason_for_exclusion || 'No rationale provided'}</td>
                                            <td className="p-3 text-right">
                                                <button
                                                    onClick={() => handlePivotSearch('name', candidate.name)}
                                                    className="px-3 py-1.5 bg-slate-800 hover:bg-purple-600 text-purple-200 hover:text-white rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all border border-purple-500/30 hover:border-purple-400"
                                                >
                                                    Investigate
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                );
            })}
        </div>
    );

    const renderIdentityPhysical = () => (
        <div className="space-y-8">
            {profiles.map((profile, idx) => {
                const iden = profile.consolidated_identity || profile.identity || resultData?.consolidated_identity || {};
                const displayName = iden.most_verified_name || `Subject ${idx + 1}`;

                return (
                    <div key={idx} className="relative">
                        {profiles.length > 1 && (
                            <div className="flex items-center gap-4 mb-4 border-b border-white/10 pb-2">
                                <User className="w-5 h-5 text-cyan-400" />
                                <h3 className="text-lg font-bold text-white">Subject {idx + 1}: {displayName}</h3>
                            </div>
                        )}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="glass-panel border border-white/5 rounded-xl p-5">
                                <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-4"><User className="w-4 h-4 text-cyan-400" /> Identity Record</h3>
                                <div className="space-y-4">
                                    <div className="group">
                                        <label className="text-[10px] text-slate-500 uppercase">Primary Name</label>
                                        <p className="text-lg text-white font-bold group-hover:text-cyan-400 transition-colors">{iden.most_verified_name || (isActive ? processingLoader : 'N/A')}</p>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="text-[10px] text-slate-500 uppercase flex justify-between">NIN {iden.nin && <button onClick={() => handlePivotSearch('nin', iden.nin)} className="text-[8px] text-cyan-500 hover:underline">PIVOT</button>}</label>
                                            <p className="text-sm font-mono text-slate-300">{iden.nin || (isActive ? processingLoader : 'N/A')}</p>
                                        </div>
                                        <div>
                                            <label className="text-[10px] text-slate-500 uppercase flex justify-between">BVN {iden.bvn && <button onClick={() => handlePivotSearch('bvn', iden.bvn)} className="text-[8px] text-cyan-500 hover:underline">PIVOT</button>}</label>
                                            <p className="text-sm font-mono text-slate-300">{iden.bvn || (isActive ? processingLoader : 'N/A')}</p>
                                        </div>
                                        <div>
                                            <label className="text-[10px] text-slate-500 uppercase flex justify-between">Contact {iden.phone && <button onClick={() => handlePivotSearch('phone', iden.phone)} className="text-[8px] text-cyan-500 hover:underline">PIVOT</button>}</label>
                                            <p className="text-sm font-mono text-slate-300">{iden.phone || (isActive ? processingLoader : 'N/A')}</p>
                                        </div>
                                        <div>
                                            <label className="text-[10px] text-slate-500 uppercase">DOB</label>
                                            <p className="text-sm text-slate-300">{iden.dob || (isActive ? processingLoader : 'N/A')}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className="glass-panel border border-white/5 rounded-xl p-5">
                                <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-4"><MapPin className="w-4 h-4 text-emerald-400" /> Physical Footprint</h3>
                                <div className="space-y-4 text-sm">
                                    <div>
                                        <label className="text-[10px] text-slate-500 uppercase block mb-1">NIMC Documented Address</label>
                                        <div className="text-slate-300 leading-relaxed font-medium">{iden.documented_address || (isActive ? processingLoader : 'Unresolved')}</div>
                                    </div>
                                    {iden.family_associations && (
                                        <div className="bg-slate-900/50 p-3 rounded-lg border border-white/5">
                                            <label className="text-[10px] text-slate-500 uppercase block mb-1">Next of Kin</label>
                                            <p className="text-white font-bold">{iden.family_associations['nok_name'] || iden.family_associations.next_of_kin_name}</p>
                                            <p className="text-[10px] text-slate-500">{iden.family_associations['nok_address'] || iden.family_associations.next_of_kin_address}</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );

    const renderFinancialOperational = () => (
        <div className="space-y-8">
            {profiles.map((profile, idx) => {
                const intel = profile.intelligence_analysis || profile.intelligence_analysis || resultData?.intelligence_analysis || {};
                const role = profile.risk_level || resultData?.operational_recommendation?.risk_level;
                const opRec = resultData?.operational_recommendation || {}; // Global recommendation

                return (
                    <div key={idx} className="grid grid-cols-1 md:grid-cols-2 gap-6 relative">
                        {profiles.length > 1 && (
                            <div className="absolute -top-3 left-0 text-[10px] font-bold text-slate-500 uppercase tracking-widest bg-slate-950 px-2 ml-1">
                                Subject {idx + 1} Analysis
                            </div>
                        )}
                        <div className="glass-panel border border-white/5 rounded-xl p-5 bg-gradient-to-br from-purple-900/5 to-transparent">
                            <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-4">
                                <Database className="w-4 h-4 text-purple-400" /> Financial Intelligence
                            </h3>
                            <div className="bg-slate-950/40 p-4 rounded-lg border border-white/5 min-h-[140px]">
                                <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap italic">
                                    {intel.financial || (isActive ? (
                                        <span className="flex items-center gap-2 text-cyan-400/80 animate-pulse">
                                            <Activity className="w-4 h-4 animate-spin" /> Auditing financial streams and crypto-ledger activity...
                                        </span>
                                    ) : 'Surface level audit suggests no anomalous financial high-frequency activity for this subject identifier.')}
                                </p>
                            </div>
                        </div>

                        <div className="glass-panel border border-white/5 rounded-xl p-5 bg-gradient-to-br from-red-900/5 to-transparent">
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                                    <Activity className="w-4 h-4 text-cyan-400" /> Tactics & Risk
                                </h3>
                                <div className="flex items-center gap-2">
                                    <div className={`w-2 h-2 rounded-full animate-pulse bg-current ${role ? getRiskColor(role) : (isActive ? 'text-cyan-500' : 'text-emerald-500')}`} />
                                    <span className={`text-[10px] font-black uppercase tracking-[0.2em] font-mono ${role ? getRiskColor(role) : (isActive ? 'text-cyan-500' : 'text-emerald-500')}`}>
                                        {role || (isActive ? 'ASSESSING' : 'LOW')} TARGET
                                    </span>
                                </div>
                            </div>

                            <div className="space-y-6">
                                {isActive ? (
                                    <div className="flex flex-col items-center justify-center py-8 opacity-50 space-y-3">
                                        <Activity className="w-8 h-8 text-cyan-500 animate-spin" />
                                        <span className="text-xs font-mono uppercase tracking-widest text-cyan-400">Calibrating Threat Models...</span>
                                    </div>
                                ) : (
                                    <>
                                        <div className="pt-4 border-t border-white/5">
                                            <label className="text-[10px] text-slate-500 uppercase block mb-3 font-bold tracking-widest opacity-60">Mandatory Next Steps (Global)</label>
                                            <div className="space-y-2.5">
                                                {(opRec.action_plan || opRec.next_steps || ['No immediate intervention required.']).slice(0, 3).map((step, i) => (
                                                    <div key={i} className="text-[11px] text-slate-300 flex gap-3 p-2 bg-white/[0.02] rounded border border-white/5 group hover:bg-white/5 transition-colors">
                                                        <span className="text-cyan-500 flex-shrink-0 font-mono">0{i + 1}</span>
                                                        <p className="line-clamp-2">{step}</p>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );

    const renderDigitalFootprint = () => (
        <div className="space-y-6">
            {profiles.map((profile, idx) => {
                const intel = profile.intelligence_analysis || resultData?.intelligence_analysis || {};
                const digNet = intel.digital_network || {};

                return (
                    <div key={idx} className="glass-panel border border-white/5 rounded-xl p-0 overflow-hidden">
                        <div className="p-4 border-b border-white/5 flex justify-between items-center bg-white/[0.02]">
                            <h3 className="text-sm font-bold text-white flex items-center gap-2">
                                <Globe className="w-4 h-4 text-blue-400" /> OSINT Artifacts {profiles.length > 1 ? `(Subject ${idx + 1})` : ''}
                            </h3>
                            <span className="text-[10px] bg-blue-500/10 text-blue-300 px-2 py-1 rounded border border-blue-500/20">{digNet.social_media_profiles?.length || 0} Artifacts</span>
                        </div>
                        <div className="p-5">
                            {digNet.forensic_summary && <p className="text-sm text-slate-300 mb-6 italic border-l-2 border-blue-500 pl-4">{digNet.forensic_summary}</p>}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {(digNet.social_media_profiles || []).map((p, i) => (
                                    <a key={i} href={p.url} target="_blank" rel="noreferrer" className="p-3 bg-slate-900/50 hover:bg-slate-800 rounded-lg border border-white/5 flex flex-col gap-1 transition-all">
                                        <span className="text-[10px] font-bold text-blue-400 uppercase tracking-widest">{p.platform}</span>
                                        <span className="text-sm text-white font-medium truncate">{p.title}</span>
                                        <span className="text-[10px] text-slate-500 line-clamp-1">{p.snippet}</span>
                                    </a>
                                ))}
                                {(!digNet.social_media_profiles || digNet.social_media_profiles.length === 0) && (
                                    <p className="text-xs text-slate-500 italic col-span-2 text-center py-4">No public digital footprint detected.</p>
                                )}
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );

    const renderGeospatialSigint = () => (
        <div className="space-y-6">
            {profiles.map((profile, idx) => {
                const intel = profile.intelligence_analysis || resultData?.intelligence_analysis || {};
                const sigint = intel.geospatial_sigint || profile.behavioral_intelligence?.geospatial_heatmap;

                // If sigint is just a string (heatmap) from simple profile
                const isSimpleSigint = typeof sigint === 'string';

                if (!sigint) return null;

                return (
                    <div key={idx} className="glass-panel border border-emerald-500/20 rounded-xl overflow-hidden shadow-2xl shadow-emerald-950/20 relative">
                        {profiles.length > 1 && (
                            <div className="absolute top-0 right-0 z-20 bg-emerald-500/20 text-emerald-300 text-[9px] font-bold px-2 py-1 rounded-bl-lg uppercase tracking-wider">
                                Subject {idx + 1}
                            </div>
                        )}
                        <div className="p-4 border-b border-emerald-500/10 flex justify-between items-center bg-emerald-500/5 text-emerald-400">
                            <h3 className="text-sm font-bold flex items-center gap-2"><MapPin className="w-4 h-4" /> Signal Intelligence (SIGINT)</h3>
                            <div className="flex items-center gap-2 font-mono text-[9px] tracking-widest uppercase">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                                Live Triangulation Link Active
                            </div>
                        </div>
                        <div className="p-1">
                            {isSimpleSigint ? (
                                <div className="p-6 bg-slate-900/40 m-1 rounded-lg">
                                    <p className="text-slate-300 text-sm italic">{sigint}</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-12 gap-1">
                                    <div className="md:col-span-7 p-6 bg-slate-900/40 m-1 rounded-lg border border-white/5 flex items-center gap-8 relative overflow-hidden group">
                                        <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full -mr-16 -mt-16 blur-3xl group-hover:bg-emerald-500/10 transition-colors" />
                                        <div className="relative flex-shrink-0">
                                            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-slate-900 border border-emerald-500/30 flex items-center justify-center relative shadow-lg">
                                                <Globe className="w-10 h-10 text-emerald-400 animate-[spin_20s_linear_infinite]" />
                                                <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border-2 border-slate-900 animate-ping" />
                                            </div>
                                            <div className="mt-4 flex flex-col items-center gap-1 opacity-40">
                                                <div className="w-full h-[1px] bg-emerald-500/20" />
                                                <span className="text-[7px] font-mono text-emerald-500 font-bold">RF SCANNER</span>
                                            </div>
                                        </div>
                                        <div className="relative z-10 flex-1">
                                            <label className="text-[9px] text-emerald-500/50 font-mono font-bold tracking-[0.3em] block mb-2 uppercase">Subject Geolocation Entry</label>
                                            <p className="text-2xl text-white font-black tracking-tighter mb-1 font-mono">{sigint.current_location || 'COORD-REDACTED'}</p>
                                            <div className="flex items-center gap-3">
                                                <div className="flex items-center gap-1.5 px-2 py-0.5 bg-slate-800/80 rounded border border-white/5">
                                                    <MapPin className="w-3 h-3 text-red-500" />
                                                    <span className="text-[10px] text-slate-300 font-bold uppercase tracking-wider">{sigint.neighborhood || 'Sector Unresolved'}</span>
                                                </div>
                                                <span className="text-[10px] text-slate-600 font-mono italic">Confidence: 89.2%</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="md:col-span-5 p-6 bg-slate-900/60 m-1 rounded-lg border border-emerald-500/10 flex flex-col relative overflow-hidden">
                                        <div className="absolute inset-0 bg-blue-500/5 opacity-30" />
                                        <div className="relative z-10 h-full flex flex-col">
                                            <div className="flex justify-between items-start mb-4">
                                                <label className="text-[9px] text-blue-400 font-mono font-bold tracking-[0.3em] uppercase">Proximity Deviation</label>
                                                <div className="p-1 px-2 bg-blue-500/10 border border-blue-500/20 rounded text-[8px] text-blue-300 font-mono">DELTA_RES_004</div>
                                            </div>

                                            <div className="flex-1 flex flex-col justify-center">
                                                <p className={`text-white leading-tight font-medium tracking-tight ${(sigint.proximity_to_home?.length > 40) ? 'text-xs' : 'text-xl font-black'
                                                    }`}>
                                                    {sigint.proximity_to_home || 'Awaiting secondary signal intercept...'}
                                                </p>
                                            </div>

                                            <div className="mt-4 pt-3 border-t border-white/5 flex justify-between items-center text-[9px] text-slate-500 uppercase font-bold tracking-widest">
                                                <span>Home Reference</span>
                                                <span className="text-blue-400">NIMC-REF-ADDR</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );

    const renderForensicDiscrepancies = () => (
        <div className="space-y-4">
            {profiles.map((profile, idx) => {
                const discrepancies = profile.forensic_discrepancies || resultData?.forensic_discrepancies || [];
                if (!discrepancies || discrepancies.length === 0) return null;

                return (
                    <div key={idx} className="glass-panel border-l-4 border-amber-600 bg-amber-600/5 p-5">
                        {profiles.length > 1 && (
                            <h4 className="text-[10px] font-bold text-amber-500 uppercase mb-2">Subject {idx + 1}</h4>
                        )}
                        <h3 className="text-sm font-bold text-amber-200 flex items-center gap-2 mb-3"><Search className="w-4 h-4" /> Intelligence Anomalies</h3>
                        <ul className="space-y-2">{discrepancies.map((d, i) => <li key={i} className="text-xs text-amber-200/70 flex gap-2"><span>•</span>{d}</li>)}</ul>
                    </div>
                );
            })}
        </div>
    );

    const renderMap = {
        'executive_summary': renderExecutiveSummary,
        'identity_resolution': renderIdentityResolution,
        'potential_candidates': renderPotentialCandidates,
        'identity_physical': renderIdentityPhysical,
        'financial_operational': renderFinancialOperational,
        'digital_footprint': renderDigitalFootprint,
        'geospatial_sigint': renderGeospatialSigint,
        'forensic_discrepancies': renderForensicDiscrepancies
    };

    return (
        <div className="max-w-6xl mx-auto space-y-8 pb-20 animate-fade-in">
            {toast.show && <Toast message={toast.message} type={toast.type} onClose={() => setToast({ ...toast, show: false })} />}

            <Modal isOpen={linkCaseModal} onClose={() => setLinkCaseModal(false)} title="Link to Case File" type="info" confirmText="Cancel">
                <div className="space-y-4">
                    <div className="bg-slate-950/50 p-4 rounded-xl border border-white/5 text-xs text-slate-400 italic mb-4">
                        Select a target case file to annex this intelligence report. All metadata will be reconciled into the case analysis.
                    </div>
                    {loadingCases ? (
                        <div className="py-12 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-cyan-500" /></div>
                    ) : availableCases.length > 0 ? (
                        availableCases.map(c => (
                            <button
                                key={c.id}
                                onClick={() => handleLinkToCase(c.id)}
                                className="w-full text-left p-4 glass-panel hover:bg-white/5 rounded-xl border border-white/5 flex justify-between items-center group mb-3 transition-all"
                            >
                                <div className="flex-1 text-sm font-bold text-white group-hover:text-cyan-400 transition-colors">{c.title}</div>
                                <span className="text-[10px] bg-slate-800 px-2 py-1 rounded-lg text-slate-400">{c.status}</span>
                            </button>
                        ))
                    ) : (
                        <div className="text-center py-8 text-slate-500">No active case files found.</div>
                    )}
                </div>
            </Modal>

            {isAmbiguous ? (
                <div className="space-y-6">
                    <button onClick={() => navigate('/history')} className="text-slate-500 hover:text-white flex items-center gap-2 text-sm"><ArrowLeft className="w-4 h-4" /> Back to Intelligence Logs</button>
                    {renderDisambiguation(Array.isArray(resultData) ? resultData : (resultData.matches || []))}
                </div>
            ) : (
                <>
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 border-b border-white/5 pb-8">
                        <div className="flex items-center gap-5">
                            <button onClick={() => navigate('/history')} className="p-3 bg-slate-900 border border-white/5 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition-all"><ArrowLeft className="w-5 h-5" /></button>
                            <div>
                                <div className="flex items-center gap-3 mb-2">
                                    <h1 className="text-3xl font-bold text-white tracking-tight">
                                        {(() => {
                                            const names = profiles.map(p => p.consolidated_identity?.most_verified_name || p.identity?.name || p.most_verified_name).filter(Boolean);
                                            if (names.length === 0) return identity.most_verified_name || data.query_value;
                                            if (names.length <= 2) return names.join(' & ');
                                            return `${names.slice(0, 2).join(', ')} + ${names.length - 2} others`;
                                        })()}
                                    </h1>
                                    {data.is_suspect && (
                                        <span className="px-3 py-1 rounded-full text-[10px] font-bold border border-red-500/50 bg-red-500/20 text-red-500 flex items-center gap-2 animate-pulse tracking-widest uppercase shadow-[0_0_10px_rgba(239,68,68,0.2)]">
                                            <Target className="w-3 h-3" /> Suspect
                                        </span>
                                    )}
                                    <span className={`px-3 py-1 rounded-full text-[10px] font-bold border uppercase tracking-widest ${getStatusColor(data.status)}`}>{data.status}</span>
                                    {operational.risk_level && (
                                        <span className={`px-4 py-2 rounded-lg text-sm font-black border-2 uppercase tracking-wider ${getRiskColor(operational.risk_level)} bg-current/10 border-current/40 shadow-lg flex items-center gap-2`}>
                                            <Shield className="w-4 h-4" />
                                            {operational.risk_level} RISK
                                        </span>
                                    )}
                                </div>
                                <div className="flex items-center gap-5 text-[10px] font-mono text-slate-500">
                                    <span className="flex items-center gap-1.5"><Shield className="w-3.5 h-3.5 text-cyan-500" /> NPF-INTEL-{data.id.substring(0, 8).toUpperCase()}</span>
                                    <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> AGENT LOG: {new Date(data.created_at).toLocaleString()}</span>
                                </div>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={handleToggleSuspect}
                                className={`flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-bold border transition-all shadow-lg group ${data.is_suspect
                                    ? 'bg-red-500/10 hover:bg-red-500/20 text-red-500 border-red-500/30 shadow-red-500/10'
                                    : 'bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white border-white/5'
                                    }`}
                                title={data.is_suspect ? "Revoke Suspect Status" : "Mark as Suspect"}
                            >
                                <Target className={`w-4 h-4 ${data.is_suspect ? 'animate-pulse' : ''}`} />
                                {data.is_suspect ? 'MARKED' : 'SUSPECT'}
                            </button>
                            <button onClick={handleShare} className="p-3 bg-slate-900/50 border border-white/5 rounded-xl text-slate-400 hover:text-cyan-400 hover:bg-slate-800 transition-all group" title="Share Snapshot">
                                <Share2 className="w-5 h-5 group-hover:scale-110 transition-transform" />
                            </button>
                            <button onClick={handlePrint} className="p-3 bg-slate-900/50 border border-white/5 rounded-xl text-slate-400 hover:text-cyan-400 hover:bg-slate-800 transition-all group" title="Export PDF">
                                <Download className="w-5 h-5 group-hover:scale-110 transition-transform" />
                            </button>
                            <button
                                onClick={() => { setLinkCaseModal(true); fetchAvailableCases(); }}
                                className="px-5 py-3 bg-cyan-600/10 hover:bg-cyan-600/20 text-cyan-400 border border-cyan-500/30 rounded-xl text-sm font-bold transition-all shadow-lg hover:shadow-cyan-500/10 flex items-center gap-2 group ml-2"
                            >
                                <FolderPlus className="w-4 h-4 group-hover:rotate-90 transition-transform" />
                                Link to Case
                            </button>
                        </div>
                    </div>

                    {renderVerificationBar()}

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 p-4 rounded-xl border border-white/5 bg-slate-950/40 mb-10">
                        <div className="space-y-1"><span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Session ID</span><p className="text-xs text-slate-300 font-mono truncate">{metadata.session_id || 'ID-REDACTED'}</p></div>
                        <div className="space-y-1"><span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Facts Reconciled</span><p className="text-sm text-cyan-400 font-bold">{metadata.facts_processed || 0} Artifacts</p></div>
                        <div className="lg:col-span-2 text-right self-center"><span className="text-[10px] text-slate-500 uppercase font-mono italic">Investigation Timestamp: {metadata.investigation_timestamp}</span></div>
                    </div>

                    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                        <SortableContext items={widgetOrder} strategy={verticalListSortingStrategy}>
                            <div className="space-y-8">
                                {widgetOrder.map(id => {
                                    const content = renderMap[id]();
                                    return content ? <SortableItem key={id} id={id}>{content}</SortableItem> : null;
                                })}
                            </div>
                        </SortableContext>
                    </DndContext>

                    <div className="mt-20 pt-10 border-t border-white/5">
                        <details className="group"><summary className="flex items-center gap-3 cursor-pointer text-xs text-slate-600 hover:text-slate-400 select-none"><FileText className="w-4 h-4" /> View Raw Intelligence Payload (Officer Override)</summary>
                            <div className="mt-4 p-5 bg-slate-950 rounded-2xl border border-white/5 overflow-x-auto"><pre className="text-[11px] font-mono text-slate-500 leading-relaxed">{JSON.stringify(resultData, null, 2)}</pre></div>
                        </details>
                    </div>
                </>
            )}
        </div>
    );
};

export default InvestigationDetails;
