import React, { useState, useEffect, useRef } from 'react';
import { Search, Loader2, FileText, Database, Shield, X, AlertCircle } from 'lucide-react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const GlobalSearch = () => {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const wrapperRef = useRef(null);
    const navigate = useNavigate();

    // Debounce Logic
    useEffect(() => {
        const timer = setTimeout(() => {
            if (query.trim().length >= 2) {
                performSearch(query);
            } else {
                setResults([]);
                setLoading(false);
            }
        }, 500);

        return () => clearTimeout(timer);
    }, [query]);

    // Click Outside to Close
    useEffect(() => {
        function handleClickOutside(event) {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [wrapperRef]);

    const performSearch = async (currentQuery) => {
        setLoading(true);
        setIsOpen(true);
        try {
            const token = localStorage.getItem('cyberhawk_token');
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/search`, {
                params: { query: currentQuery },
                headers: { Authorization: `Bearer ${token}` }
            });
            setResults(response.data);
        } catch (err) {
            console.error("Search failed", err);
        } finally {
            setLoading(false);
        }
    };

    const handleNavigate = (link) => {
        navigate(link);
        setIsOpen(false);
        setQuery('');
    };

    const getIcon = (type) => {
        switch (type) {
            case 'case': return <Shield className="w-4 h-4 text-cyan-400" />;
            case 'investigation': return <Database className="w-4 h-4 text-emerald-400" />;
            case 'evidence': return <FileText className="w-4 h-4 text-purple-400" />;
            default: return <Search className="w-4 h-4 text-slate-400" />;
        }
    };

    return (
        <div className="relative z-50 mr-4" ref={wrapperRef}>
            <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    {loading ? (
                        <Loader2 className="h-4 w-4 text-cyan-500 animate-spin" />
                    ) : (
                        <Search className="h-4 w-4 text-slate-500 group-focus-within:text-cyan-400 transition-colors" />
                    )}
                </div>
                <input
                    type="text"
                    className="block w-64 bg-slate-900 border border-slate-700 rounded-lg py-2 pl-10 pr-4 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 focus:w-80 transition-all duration-300 shadow-sm"
                    placeholder="Search intelligence database..."
                    value={query}
                    onChange={(e) => {
                        setQuery(e.target.value);
                        if (e.target.value.length < 2) setIsOpen(false);
                    }}
                    onFocus={() => {
                        if (query.trim().length >= 2 && results.length > 0) setIsOpen(true);
                    }}
                />
                {query && (
                    <button
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-white"
                        onClick={() => {
                            setQuery('');
                            setResults([]);
                            setIsOpen(false);
                        }}
                    >
                        <X className="h-3 w-3" />
                    </button>
                )}
            </div>

            {/* Results Dropdown */}
            {isOpen && (
                <div className="absolute top-full right-0 mt-2 w-96 bg-slate-900 border border-slate-700/50 rounded-xl shadow-2xl overflow-hidden animate-fade-in-down backdrop-blur-xl bg-opacity-95">
                    {results.length > 0 ? (
                        <div className="max-h-[60vh] overflow-y-auto custom-scrollbar">
                            <div className="px-3 py-2 text-xs font-semibold text-slate-500 uppercase tracking-wider bg-slate-950/50 sticky top-0 backdrop-blur-md z-10">
                                Match Results ({results.length})
                            </div>
                            {results.map((result, index) => (
                                <button
                                    key={`${result.type}-${result.id}-${index}`}
                                    onClick={() => handleNavigate(result.link)}
                                    className="w-full text-left px-4 py-3 hover:bg-white/5 border-b border-white/5 last:border-0 transition-colors flex items-start gap-3 group"
                                >
                                    <div className="mt-0.5 p-2 bg-slate-800 rounded-lg border border-white/5 group-hover:border-cyan-500/30 transition-colors">
                                        {getIcon(result.type)}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex justify-between items-center mb-0.5">
                                            <p className="text-sm font-medium text-slate-200 truncate pr-2 group-hover:text-cyan-400 transition-colors">
                                                {result.title}
                                            </p>
                                            <span className="text-[10px] text-slate-500 font-mono shrink-0 uppercase border border-slate-700 rounded px-1">
                                                {result.type}
                                            </span>
                                        </div>
                                        <p className="text-xs text-slate-400 truncate mb-1">
                                            {result.subtitle}
                                        </p>
                                        {result.details && (
                                            <p className="text-[10px] text-slate-500 line-clamp-2 bg-black/20 p-1.5 rounded border border-white/5 font-mono">
                                                {result.details}
                                            </p>
                                        )}
                                    </div>
                                </button>
                            ))}
                        </div>
                    ) : (
                        <div className="p-8 text-center text-slate-500">
                            {loading ? (
                                <div className="flex flex-col items-center">
                                    <Loader2 className="w-6 h-6 animate-spin mb-2 text-cyan-500" />
                                    <p className="text-xs">Scanning secure archives...</p>
                                </div>
                            ) : (
                                <>
                                    <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                                    <p className="text-sm">No intelligence matches found.</p>
                                    <p className="text-xs mt-1 text-slate-600">Try adjusting your search criteria.</p>
                                </>
                            )}
                        </div>
                    )}

                    {/* Footer */}
                    <div className="bg-slate-950/80 px-4 py-2 text-[10px] text-slate-600 border-t border-white/5 flex justify-between">
                        <span>SHADOW SEARCH v1.0</span>
                        <span>ENTER to select • ESC to close</span>
                    </div>
                </div>
            )}
        </div>
    );
};

export default GlobalSearch;
