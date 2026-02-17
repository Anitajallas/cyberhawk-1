import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { Search, Loader2, Database, AlertTriangle, ArrowRight, Share2, Download, Eye, RotateCw } from 'lucide-react';
import Modal from './Modal';
import Toast from './Toast';

const Dashboard = () => {
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState(null);
    const [recentSearches, setRecentSearches] = useState([]);
    const [error, setError] = useState('');
    const [duplicateModal, setDuplicateModal] = useState({ isOpen: false, data: null, pendingQuery: null, pendingType: null });

    // Feedback state for extraction
    const [extractionInfo, setExtractionInfo] = useState(null);
    const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

    const navigate = useNavigate();

    // Fetch history on mount
    useEffect(() => {
        fetchHistory();
    }, []);

    const fetchHistory = async () => {
        try {
            const token = localStorage.getItem('cyberhawk_token');
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/history`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setRecentSearches(response.data);
        } catch (err) {
            console.error("Failed to fetch history");
        }
    };



    const extractAndClassify = (input) => {
        // 1. Email Extraction
        const emailMatch = input.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
        if (emailMatch) return { type: 'email', value: emailMatch[0] };

        // 2. Phone Extraction (Comprehensive NG Support)
        // Matches: 080..., 23480..., +23480...
        // We use a non-capturing group for the prefix logic to handle the + correctly since \b doesn't work well with +
        // Logic: (Start or Space) -> (0 or +234 or 234) -> (70/80/81/90/91) -> (8 digits) -> (End or Non-Digit)
        const phoneMatch = input.match(/(?:^|\s)((?:0|\+?234)(?:70|71|80|81|90|91)\d{8})(?:\b|\D|$)/);
        if (phoneMatch) {
            let cleanPhone = phoneMatch[1];
            // Normalize to 080 format if creating inconsistencies, but for now passing as is or strictly 0 prefix might be safer?
            // Let's normalize to 0 format for backend consistency if it starts with 234 or +234
            if (cleanPhone.startsWith('234')) cleanPhone = '0' + cleanPhone.substring(3);
            if (cleanPhone.startsWith('+234')) cleanPhone = '0' + cleanPhone.substring(4);
            return { type: 'phone', value: cleanPhone };
        }


        // 3. 10 Digit Extraction (NUBAN - Standard Nigerian Bank Account)
        const tenDigitMatch = input.match(/(?:^|\s)(\d{10})(?:\s|$|\D)/);
        if (tenDigitMatch) return { type: 'nuban', value: tenDigitMatch[1] };

        // 4. 11 Digit Extraction - Could be NUBAN (bank account) or NIN/BVN
        // Nigerian bank accounts (NUBAN) are typically 10 digits, but some banks use 11
        // For 11 digits, we'll default to 'nuban' since bank accounts are more common in investigations
        // If user needs NIN specifically, they should clarify
        const elevenDigitMatch = input.match(/(?:^|\s)(\d{11})(?:\s|$|\D)/);
        if (elevenDigitMatch) return { type: 'nuban', value: elevenDigitMatch[1] };

        // 5. IP Address (Simple IPv4)
        const ipMatch = input.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/);
        if (ipMatch) return { type: 'ip', value: ipMatch[0] };

        // 6. Fallback
        return { type: 'social', value: input.trim() };
    };

    const runInvestigation = async (type, value) => {
        try {
            const token = localStorage.getItem('cyberhawk_token');
            const response = await axios.post(
                `${import.meta.env.VITE_API_URL}/api/investigate`,
                { type, value },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            const isWatchlistHit = response.data.watchlist_hit;

            setResult({
                status: "Queued",
                message: isWatchlistHit
                    ? `⚠️ WATCHLIST HIT: ${value} is a monitored subject. Investigation prioritized.`
                    : `Target acquired: ${value}. Redirecting to live satellite feed...`,
                id: response.data.id
            });
            setExtractionInfo(null);

            if (isWatchlistHit) {
                setToast({ show: true, message: "WATCHLIST ALERT: Subject identified as monitored target", type: "warning" });
            }

            // Redirect immediately to details which handles polling
            setTimeout(() => {
                navigate(`/investigations/${response.data.id}`);
            }, 2000);

        } catch (err) {
            console.error(err);
            setError("Investigation Failed to Start. System may be offline.");
            setLoading(false);
        }
    };

    const handleSearch = async (e) => {
        e.preventDefault();
        if (!query) return;

        setLoading(true);
        setError('');
        setResult(null);
        setExtractionInfo(null);

        // INTELLIGENT EXTRACTION
        const { type, value } = extractAndClassify(query);

        if (value !== query.trim()) {
            setExtractionInfo(`Extracted target "${value}" (${type.toUpperCase()}) from your query.`);
        }

        // Check for duplicates first using the CLEAN value
        try {
            const token = localStorage.getItem('cyberhawk_token');
            const checkRes = await axios.post(`${import.meta.env.VITE_API_URL}/api/investigations/search`,
                { query: value },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            if (checkRes.data.found) {
                setDuplicateModal({
                    isOpen: true,
                    data: checkRes.data, // contains id, created_at, status
                    pendingQuery: value,
                    pendingType: type
                });
                setLoading(false);
                return;
            }
        } catch (err) {
            console.warn("Duplicate check failed, proceeding with new investigation", err);
        }

        // If no duplicate, run investigation
        await runInvestigation(type, value);
    };

    const handleViewExisting = () => {
        if (duplicateModal.data?.id) {
            navigate(`/investigations/${duplicateModal.data.id}`);
        }
        setDuplicateModal({ isOpen: false, data: null, pendingQuery: null, pendingType: null });
    };

    const handleRerun = async () => {
        const { pendingQuery, pendingType } = duplicateModal;
        setDuplicateModal({ isOpen: false, data: null, pendingQuery: null, pendingType: null });
        setLoading(true);
        await runInvestigation(pendingType, pendingQuery);
    };

    return (
        <div className="space-y-8 animate-fade-in-up">
            {toast.show && <Toast message={toast.message} type={toast.type} onClose={() => setToast({ ...toast, show: false })} />}

            {/* Duplicate Found Modal */}
            <Modal
                isOpen={duplicateModal.isOpen}
                onClose={() => setDuplicateModal({ isOpen: false, data: null, pendingQuery: null, pendingType: null })}
                title="Intelligence Record Found"
                type="info"
            >
                <div className="text-center space-y-4">
                    <div className="w-16 h-16 bg-cyan-500/10 rounded-full flex items-center justify-center mx-auto mb-2">
                        <Database className="w-8 h-8 text-cyan-400" />
                    </div>
                    <p className="text-slate-300">
                        We found an existing case file for <span className="font-mono font-bold text-white">{duplicateModal.pendingQuery}</span> from <span className="text-cyan-400">{new Date(duplicateModal.data?.created_at).toLocaleDateString()}</span>.
                    </p>
                    <p className="text-xs text-slate-500 uppercase tracking-widest font-bold">
                        Status: {duplicateModal.data?.status}
                    </p>

                    <div className="flex gap-3 justify-center pt-4">
                        <button
                            onClick={handleViewExisting}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-lg flex items-center gap-2 transition-all shadow-lg hover:shadow-emerald-500/20"
                        >
                            <Eye className="w-4 h-4" /> View Existing
                        </button>
                        <button
                            onClick={handleRerun}
                            className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-slate-200 font-medium rounded-lg flex items-center gap-2 transition-all border border-white/10 hover:border-white/20"
                        >
                            <RotateCw className="w-4 h-4" /> Run New Scan
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Search Header */}
            <div className="text-center space-y-4 py-8">
                <div className="w-20 h-20 mx-auto relative flex items-center justify-center mb-4">
                    <img
                        src="https://upload.wikimedia.org/wikipedia/en/1/1c/Nigeria_Police_logo.jpg"
                        alt="NPF Logo"
                        className="w-full h-full object-contain drop-shadow-[0_0_15px_rgba(255,255,255,0.15)]"
                    />
                </div>
                <h2 className="text-4xl font-bold text-white tracking-tight">
                    Target <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-cyan-400">Acquisition</span>
                </h2>
                <p className="text-slate-400 max-w-xl mx-auto font-mono text-sm">
                    Enter identifier (Phone, NIN, BVN, Name) to trigger deep-scan.
                    <br />
                    <span className="text-xs opacity-50">"Investigate 08012345678" or "Find details on john.doe@email.com"</span>
                </p>
            </div>

            {/* Modern Search Input */}
            <div className="max-w-2xl mx-auto relative group">
                <div className="absolute -inset-1 bg-gradient-to-r from-violet-600 to-cyan-600 rounded-xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
                <form onSubmit={handleSearch} className="relative">
                    <InputPrefixIcon className="absolute left-4 top-4 w-6 h-6 text-slate-400" />
                    <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        className="w-full bg-slate-900 border border-white/10 p-4 pl-14 pr-32 rounded-xl text-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500/50 shadow-2xl"
                        placeholder="Enter target info or natural language query..."
                    />
                    <button
                        type="submit"
                        disabled={loading}
                        className="absolute right-2 top-2 bottom-2 bg-slate-800 hover:bg-slate-700 text-white px-6 rounded-lg font-medium transition-colors border border-white/5 flex items-center"
                    >
                        {loading ? <Loader2 className="animate-spin w-5 h-5" /> : 'Scan'}
                    </button>
                </form>
                {/* Extraction Feedback */}
                {extractionInfo && (
                    <div className="absolute -bottom-8 left-0 right-0 text-center animate-fade-in">
                        <span className="text-xs text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
                            {extractionInfo}
                        </span>
                    </div>
                )}
            </div>

            {/* Result / Status Area */}
            {result && (
                <div className="max-w-2xl mx-auto animate-fade-in-up mt-8">
                    <div className="glass-panel p-6 rounded-xl border-l-4 border-violet-500 flex items-start gap-4">
                        <div className="p-3 bg-violet-500/10 rounded-lg">
                            <Database className="w-6 h-6 text-violet-400" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-white">Investigation #{result.id.slice(0, 8)}... Queued</h3>
                            <p className="text-slate-300 mt-1">{result.message}</p>
                            <div className="mt-4 flex gap-3">
                                <Loader2 className="w-4 h-4 animate-spin text-violet-400" />
                                <span className="text-xs text-violet-400">Establishing Uplink...</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {error && (
                <div className="max-w-2xl mx-auto p-4 mt-8 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-3 text-red-300">
                    <AlertTriangle className="w-5 h-5" />
                    {error}
                </div>
            )}

            {/* Trending Insights */}
            <div className="mt-12 space-y-6">
                <h3 className="text-lg font-medium text-slate-300 pl-1 border-l-2 border-violet-500">Recent Investigations</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {recentSearches.slice(0, 3).map((item) => (
                        <div
                            key={item.id}
                            onClick={() => navigate(`/investigations/${item.id}`)}
                            className="glass-panel p-5 rounded-xl hover:bg-slate-800/60 transition-colors group cursor-pointer border border-white/5 hover:border-violet-500/30"
                        >
                            <div className="flex justify-between items-start mb-4">
                                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-slate-700 to-slate-800 flex items-center justify-center border border-white/5">
                                    <span className="text-xl">🕵️</span>
                                </div>
                                <span className={`text-xs px-2 py-1 rounded-full border ${item.status === 'COMPLETED' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                                    }`}>
                                    {item.status}
                                </span>
                            </div>
                            <h4 className="text-white font-medium truncate">{item.query_value || 'Direct Search'}</h4>
                            <p className="text-xs text-slate-500 mt-1">Target: <span className="uppercase">{item.query_type || 'unclassified'}</span></p>

                            <div className="mt-4 pt-4 border-t border-white/5 flex justify-between items-center">
                                <span className="text-[10px] text-slate-600">{new Date(item.created_at).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                                <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-violet-400 transition-colors" />
                            </div>
                        </div>
                    ))}
                </div>
            </div>


        </div>
    );
};

const InputPrefixIcon = ({ className }) => (
    <Search className={className} />
);

export default Dashboard;
