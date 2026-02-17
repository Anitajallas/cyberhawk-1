import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
    Sparkles, Brain, AlertTriangle, Loader2, RefreshCw,
    CheckCircle, FileText, History, Clock, User, ChevronRight, AlertCircle
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';

const CaseAIAnalysis = ({ caseId, currentInvestigationCount, currentEvidenceCount = 0, onAnalysisComplete }) => {
    const [history, setHistory] = useState([]);
    const [selectedAnalysis, setSelectedAnalysis] = useState(null);
    const [loadingHistory, setLoadingHistory] = useState(true);
    const [analyzing, setAnalyzing] = useState(false);
    const [error, setError] = useState(null);
    const [pollingInterval, setPollingInterval] = useState(null);
    const [showHistory, setShowHistory] = useState(false);

    // Fetch analysis history on mount
    useEffect(() => {
        fetchHistory();
    }, [caseId]);

    const fetchHistory = async () => {
        try {
            const token = localStorage.getItem('cyberhawk_token');
            const response = await axios.get(
                `${import.meta.env.VITE_API_URL}/api/cases/${caseId}/ai-analyses`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setHistory(response.data);
            if (response.data.length > 0) {
                // Select the latest analysis by default
                setSelectedAnalysis(response.data[0]);
            }
        } catch (err) {
            console.error("Failed to fetch analysis history", err);
        } finally {
            setLoadingHistory(false);
        }
    };

    // Check if analysis is in progress based on status of latest item
    const latestAnalysis = history.length > 0 ? history[0] : null;
    const isProcessing = latestAnalysis &&
        (latestAnalysis.status === 'QUEUED' || latestAnalysis.status === 'PROCESSING');

    // Poll for updates when analysis is processing
    useEffect(() => {
        if (isProcessing && !pollingInterval) {
            // Start polling
            const interval = setInterval(async () => {
                await fetchHistory();
            }, 3000); // Poll every 3 seconds to update history list

            setPollingInterval(interval);
            setAnalyzing(true);
        } else if (!isProcessing && pollingInterval) {
            // Stop polling when no longer processing
            clearInterval(pollingInterval);
            setPollingInterval(null);
            setAnalyzing(false);
            if (onAnalysisComplete && latestAnalysis) {
                onAnalysisComplete(latestAnalysis.analysis_data || latestAnalysis, latestAnalysis.created_at);
            }
        }

        return () => {
            if (pollingInterval) clearInterval(pollingInterval);
        };
    }, [isProcessing, pollingInterval, onAnalysisComplete]);

    const handleTriggerAnalysis = async () => {
        setAnalyzing(true);
        setError(null);
        try {
            const token = localStorage.getItem('cyberhawk_token');
            const response = await axios.post(
                `${import.meta.env.VITE_API_URL}/api/cases/${caseId}/ai-analysis`,
                {},
                { headers: { Authorization: `Bearer ${token}` } }
            );

            // Add temp placeholder to history to trigger polling immediately
            const newPendingAnalysis = {
                id: response.data.analysis_id, // ensure backend returns this
                status: 'QUEUED',
                created_at: new Date().toISOString(),
                investigation_count: currentInvestigationCount,
                evidence_count: currentEvidenceCount,
                analysis_data: { status: 'QUEUED' }
            };

            setHistory(prev => [newPendingAnalysis, ...prev]);
            setSelectedAnalysis(newPendingAnalysis);

        } catch (err) {
            console.error("AI Analysis failed", err);
            setError(err.response?.data?.detail || "Failed to generate AI analysis. Please try again.");
            setAnalyzing(false);
        }
    };

    const handleSelectAnalysis = (analysis) => {
        setSelectedAnalysis(analysis);
        setShowHistory(false); // Close mobile history view if applicable
    };

    // Helper to format date
    const formatDate = (dateString) => {
        if (!dateString) return 'Unknown date';
        return new Date(dateString).toLocaleString('en-US', {
            year: 'numeric', month: 'short', day: 'numeric',
            hour: '2-digit', minute: '2-digit', second: '2-digit'
        });
    };

    // Check if update is recommended
    const isUpdateRecommended = !isProcessing && latestAnalysis &&
        (
            currentInvestigationCount !== (latestAnalysis.investigation_count || 0) ||
            currentEvidenceCount !== (latestAnalysis.evidence_count || 0)
        );

    // Debug log for troubleshooting regeneration prompt
    useEffect(() => {
        if (latestAnalysis) {
            console.debug("AI Analysis Notice Check:", {
                status: latestAnalysis.status,
                isProcessing,
                investigations: { current: currentInvestigationCount, latest: latestAnalysis.investigation_count || 0 },
                evidence: { current: currentEvidenceCount, latest: latestAnalysis.evidence_count || 0 },
                showPrompt: isUpdateRecommended
            });
        }
    }, [isProcessing, latestAnalysis, currentInvestigationCount, currentEvidenceCount, isUpdateRecommended]);

    // Render Logic

    // 1. Initial Empty State
    if (!loadingHistory && history.length === 0 && !analyzing) {
        return (
            <div className="glass-panel border border-white/10 rounded-xl p-8 text-center bg-gradient-to-br from-purple-900/10 to-slate-900/50">
                <Brain className="w-16 h-16 text-purple-400 mx-auto mb-4 opacity-80" />
                <h3 className="text-xl font-bold text-white mb-2">AI Case Analysis</h3>
                <p className="text-slate-400 max-w-md mx-auto mb-6">
                    Generate a comprehensive intelligence report by analyzing all linked investigations in this case file.
                </p>
                <button
                    onClick={handleTriggerAnalysis}
                    className="px-6 py-3 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-medium transition-all shadow-lg shadow-purple-900/20 flex items-center gap-2 mx-auto"
                >
                    <Sparkles className="w-5 h-5" />
                    Generate Analysis
                </button>
                {error && (
                    <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm flex items-center gap-2 justify-center">
                        <AlertTriangle className="w-4 h-4" />
                        {error}
                    </div>
                )}
            </div>
        );
    }

    // 2. Main View with Sidebar
    return (
        <div className="flex flex-col lg:flex-row gap-6 h-[600px]">
            {/* Sidebar / History List */}
            <div className="w-full lg:w-1/4 glass-panel border border-white/10 rounded-xl flex flex-col overflow-hidden bg-slate-900/50">
                <div className="p-4 border-b border-white/5 bg-white/5">
                    <h3 className="text-sm font-bold text-slate-300 flex items-center gap-2">
                        <History className="w-4 h-4 text-purple-400" />
                        Analysis History
                    </h3>
                </div>
                <div className="flex-1 overflow-y-auto p-2 space-y-2">
                    {history.map((item) => (
                        <button
                            key={item.id || item.created_at}
                            onClick={() => handleSelectAnalysis(item)}
                            className={`w-full text-left p-3 rounded-lg transition-all border ${selectedAnalysis && (selectedAnalysis.id === item.id)
                                ? 'bg-purple-500/20 border-purple-500/30 text-white'
                                : 'hover:bg-white/5 border-transparent text-slate-400'
                                }`}
                        >
                            <div className="flex justify-between items-start mb-1">
                                <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${item.status === 'COMPLETED' ? 'bg-emerald-500/20 text-emerald-400' :
                                    item.status === 'FAILED' ? 'bg-red-500/20 text-red-400' :
                                        'bg-amber-500/20 text-amber-400 animate-pulse'
                                    }`}>
                                    {item.status || 'COMPLETED'}
                                </span>
                                <span className="text-[10px] opacity-60">
                                    v{item.version || item.id || '?'}
                                </span>
                            </div>
                            <div className="flex items-center gap-2 text-xs mb-1">
                                <Clock className="w-3 h-3 opacity-70" />
                                {formatDate(item.created_at)}
                            </div>
                            <div className="flex items-center gap-2 text-xs opacity-70">
                                <Brain className="w-3 h-3" />
                                {item.investigation_count || 0} Investigations
                            </div>
                        </button>
                    ))}

                    {loadingHistory && (
                        <div className="p-4 text-center">
                            <Loader2 className="w-5 h-5 animate-spin mx-auto text-slate-500" />
                        </div>
                    )}
                </div>
            </div>

            {/* Main Content Area */}
            <div className="flex-1 glass-panel border border-purple-500/20 rounded-xl overflow-hidden bg-slate-900/50 flex flex-col">
                {/* Header */}
                <div className="p-4 border-b border-white/5 bg-purple-900/10 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-purple-500/20 rounded-lg">
                            <Brain className="w-5 h-5 text-purple-400" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-white flex items-center gap-2">
                                AI Intelligence Report
                                {selectedAnalysis && selectedAnalysis.status === 'COMPLETED' && (
                                    <CheckCircle className="w-4 h-4 text-emerald-500" />
                                )}
                            </h3>
                            {selectedAnalysis && (
                                <p className="text-xs text-slate-500">
                                    Generated: {formatDate(selectedAnalysis.created_at)}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        {isUpdateRecommended && (
                            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-400 text-xs">
                                <AlertCircle className="w-3 h-3" />
                                Analysis out of date
                            </div>
                        )}

                        <button
                            onClick={handleTriggerAnalysis}
                            disabled={analyzing || isProcessing}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${isUpdateRecommended
                                ? 'bg-purple-600 hover:bg-purple-500 text-white shadow-lg shadow-purple-900/20'
                                : 'bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white'
                                } disabled:opacity-50 disabled:cursor-not-allowed`}
                            title="Generate a new analysis version based on latest data"
                        >
                            {analyzing || isProcessing ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                                <RefreshCw className="w-4 h-4" />
                            )}
                            {isUpdateRecommended ? 'Update Analysis' : 'Regenerate'}
                        </button>
                    </div>
                </div>

                {/* Report Content */}
                <div className="flex-1 overflow-y-auto p-6 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
                    {selectedAnalysis ? (
                        <>
                            {/* Status: Processing */}
                            {(selectedAnalysis.status === 'QUEUED' || selectedAnalysis.status === 'PROCESSING') && (
                                <div className="py-12 text-center space-y-4">
                                    <div className="relative w-16 h-16 mx-auto">
                                        <div className="absolute inset-0 border-4 border-purple-500/30 rounded-full"></div>
                                        <div className="absolute inset-0 border-4 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
                                        <Sparkles className="absolute inset-0 m-auto w-6 h-6 text-purple-400 animate-pulse" />
                                    </div>
                                    <h4 className="text-lg font-medium text-white">Analyzing Intelligence Data...</h4>
                                    <p className="text-slate-400 text-sm">Processing {selectedAnalysis.investigation_count} linked investigations...</p>
                                </div>
                            )}

                            {/* Status: Failed */}
                            {selectedAnalysis.status === 'FAILED' && (
                                <div className="p-8 text-center bg-red-500/5 rounded-xl border border-red-500/10">
                                    <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-4" />
                                    <h4 className="text-lg font-bold text-white mb-2">Analysis Failed</h4>
                                    <p className="text-red-300 mb-6 max-w-md mx-auto">
                                        {selectedAnalysis.error_message || selectedAnalysis.analysis_data?.error || "An unknown error occurred."}
                                    </p>
                                </div>
                            )}

                            {/* Status: Completed (Content) */}
                            {selectedAnalysis.status === 'COMPLETED' && (
                                <div className="prose prose-invert max-w-none">
                                    {/* Data Handling */}
                                    {(() => {
                                        // The analysis_data might be nested directly or inside 'analysis' key depending on old/new structure
                                        let data = selectedAnalysis.analysis_data || selectedAnalysis;

                                        // Handle the case where n8n returns { success: true, case_profile: { ... } }
                                        if (data.case_profile) {
                                            data = data.case_profile;
                                        }

                                        // Sometimes raw result is stored, try to parse if needed
                                        if (typeof data === 'string') {
                                            return <ReactMarkdown>{data}</ReactMarkdown>;
                                        }

                                        // Extract specific fields based on new schema
                                        const summary = data.case_brief || data.summary;
                                        const subjects = data.master_subject_profiles || [];
                                        const recommendations = data.prosecutorial_recommendation?.action_plan || data.recommendations;
                                        const network = data.network_link_analysis;

                                        return (
                                            <div className="space-y-8">
                                                {/* Summary Section */}
                                                {summary && (
                                                    <div className="bg-gradient-to-r from-slate-800/50 to-purple-900/10 p-6 rounded-xl border border-white/5">
                                                        <h4 className="flex items-center gap-2 text-purple-400 font-bold mb-3 uppercase text-xs tracking-wider">
                                                            <FileText className="w-4 h-4" /> Executive Summary
                                                        </h4>
                                                        <p className="text-slate-200 text-sm leading-relaxed text-justify">
                                                            {summary}
                                                        </p>
                                                    </div>
                                                )}

                                                {/* Subjects - New Section */}
                                                {subjects.length > 0 && (
                                                    <div className="space-y-4">
                                                        <h4 className="text-white font-bold flex items-center gap-2 border-b border-white/5 pb-2">
                                                            <User className="w-4 h-4 text-cyan-400" />
                                                            Subject Profiles
                                                        </h4>
                                                        <div className="grid grid-cols-1 gap-4">
                                                            {subjects.map((subj, idx) => (
                                                                <div key={idx} className="bg-slate-800/30 p-4 rounded-xl border border-white/5">
                                                                    <div className="flex justify-between items-start mb-2">
                                                                        <h5 className="font-bold text-slate-200">{subj.identity?.name || "Unknown Subject"}</h5>
                                                                        <span className="text-xs bg-cyan-500/10 text-cyan-400 px-2 py-0.5 rounded border border-cyan-500/20">
                                                                            {subj.identity?.role || "Subject"}
                                                                        </span>
                                                                    </div>
                                                                    <div className="text-xs text-slate-400 grid grid-cols-1 md:grid-cols-2 gap-2 mb-3">
                                                                        <div>Phone: <span className="text-slate-300">{subj.identity?.identifiers?.phone || "N/A"}</span></div>
                                                                        <div>NIN: <span className="text-slate-300">{subj.identity?.identifiers?.nin || "N/A"}</span></div>
                                                                        <div>BVN: <span className="text-slate-300">{subj.identity?.identifiers?.bvn || "N/A"}</span></div>
                                                                    </div>
                                                                    {subj.behavioral_intelligence?.geospatial_heatmap && (
                                                                        <div className="bg-black/20 p-2 rounded text-xs text-slate-400 italic mb-2">
                                                                            <span className="text-purple-400 not-italic mr-1">📍 Location Intel:</span>
                                                                            {subj.behavioral_intelligence.geospatial_heatmap}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                    {/* Network Analysis */}
                                                    {network && (
                                                        <div className="bg-slate-800/30 p-5 rounded-xl border border-white/5">
                                                            <h4 className="text-white font-bold mb-4 flex items-center gap-2 border-b border-white/5 pb-2">
                                                                <Brain className="w-4 h-4 text-cyan-400" />
                                                                Network Analysis
                                                            </h4>
                                                            <ul className="space-y-3 text-sm text-slate-300">
                                                                {/* Support new schema fields */}
                                                                {network.shared_infrastructure && (
                                                                    <li className="flex gap-3">
                                                                        <span className="text-cyan-500/50 mt-1">•</span>
                                                                        <div>
                                                                            <strong className="block text-cyan-500/70 text-xs mb-1">Shared Infrastructure</strong>
                                                                            {network.shared_infrastructure}
                                                                        </div>
                                                                    </li>
                                                                )}
                                                                {network.operational_links && (
                                                                    <li className="flex gap-3">
                                                                        <span className="text-cyan-500/50 mt-1">•</span>
                                                                        <div>
                                                                            <strong className="block text-cyan-500/70 text-xs mb-1">Operational Links</strong>
                                                                            {network.operational_links}
                                                                        </div>
                                                                    </li>
                                                                )}

                                                                {/* Legacy support */}
                                                                {network.geospatial_intersections && (
                                                                    <li className="flex gap-3">
                                                                        <span className="text-cyan-500/50 mt-1">•</span>
                                                                        <div>
                                                                            <strong className="block text-cyan-500/70 text-xs mb-1">Geospatial Intersections</strong>
                                                                            {network.geospatial_intersections}
                                                                        </div>
                                                                    </li>
                                                                )}
                                                                {network.structural_links && (
                                                                    <li className="flex gap-3">
                                                                        <span className="text-cyan-500/50 mt-1">•</span>
                                                                        <div>
                                                                            <strong className="block text-cyan-500/70 text-xs mb-1">Structural Links</strong>
                                                                            {network.structural_links}
                                                                        </div>
                                                                    </li>
                                                                )}
                                                            </ul>
                                                        </div>
                                                    )}

                                                    {/* Recommendations */}
                                                    {recommendations && (
                                                        <div className="bg-emerald-900/10 p-5 rounded-xl border border-emerald-500/10">
                                                            <h4 className="text-emerald-400 font-bold mb-4 flex items-center gap-2 border-b border-emerald-500/10 pb-2">
                                                                <CheckCircle className="w-4 h-4" /> Strategic Actions
                                                            </h4>
                                                            <ul className="space-y-3">
                                                                {recommendations.map((rec, idx) => (
                                                                    <li key={idx} className="flex gap-3 text-sm text-slate-300">
                                                                        <span className="flex-shrink-0 w-5 h-5 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center text-xs font-bold border border-emerald-500/20">
                                                                            {idx + 1}
                                                                        </span>
                                                                        {rec}
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Fallback */}
                                                {!summary && !subjects.length && !recommendations && (
                                                    <pre className="text-xs text-slate-400 bg-black/30 p-4 rounded-lg overflow-x-auto font-mono">
                                                        {JSON.stringify(data, null, 2)}
                                                    </pre>
                                                )}
                                            </div>
                                        );
                                    })()}
                                </div>
                            )}
                        </>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full text-slate-500">
                            <History className="w-12 h-12 mb-4 opacity-20" />
                            <p>Select an analysis version to view details</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default CaseAIAnalysis;
