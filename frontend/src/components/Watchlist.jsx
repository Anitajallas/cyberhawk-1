import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Eye, Plus, Trash2, Shield, AlertTriangle } from 'lucide-react';
import Modal from './Modal';

const Watchlist = () => {
    const [watchlist, setWatchlist] = useState([]);
    const [newWatchlist, setNewWatchlist] = useState({ type: 'NAME', value: '', reason: '' });
    const [showWatchlistModal, setShowWatchlistModal] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        fetchWatchlist();
    }, []);

    const fetchWatchlist = async () => {
        try {
            const token = localStorage.getItem('cyberhawk_token');
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/watchlist`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setWatchlist(response.data);
        } catch (err) {
            console.error("Failed to fetch watchlist", err);
        }
    };

    const handleAddToWatchlist = async () => {
        if (!newWatchlist.value) return;
        try {
            const token = localStorage.getItem('cyberhawk_token');
            await axios.post(
                `${import.meta.env.VITE_API_URL}/api/watchlist`,
                newWatchlist,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            fetchWatchlist();
            setShowWatchlistModal(false);
            setNewWatchlist({ type: 'NAME', value: '', reason: '' });
        } catch (err) {
            console.error("Failed to add to watchlist", err);
            setError("Failed to add subject to watchlist: " + (err.response?.data?.detail || err.message));
        }
    };

    const handleRemoveFromWatchlist = async (id) => {
        if (!confirm("Stop monitoring this subject?")) return;
        try {
            const token = localStorage.getItem('cyberhawk_token');
            await axios.delete(
                `${import.meta.env.VITE_API_URL}/api/watchlist/${id}`,
                {
                    headers: { Authorization: `Bearer ${token}` }
                });
            fetchWatchlist();
        } catch (err) {
            console.error("Failed to remove from watchlist", err);
            setError("Failed to remove subject");
        }
    };

    return (
        <div className="space-y-8 animate-fade-in-up">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-bold text-white tracking-tight">Watchlist & Monitoring</h2>
                    <p className="text-slate-400 mt-2">Manage high-priority targets for automated alerting.</p>
                </div>
                <button
                    onClick={() => setShowWatchlistModal(true)}
                    className="flex items-center gap-2 bg-red-600 hover:bg-red-500 text-white px-4 py-2 rounded-lg font-medium transition-all shadow-lg hover:shadow-red-500/20"
                >
                    <Plus className="w-4 h-4" /> Add Subject
                </button>
            </div>

            {error && (
                <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-3 text-red-300">
                    <AlertTriangle className="w-5 h-5" />
                    {error}
                </div>
            )}

            {/* Watchlist Grid */}
            {watchlist.length === 0 ? (
                <div className="text-center p-12 border border-white/5 rounded-xl border-dashed bg-slate-900/50">
                    <Shield className="w-12 h-12 text-slate-600 mx-auto mb-4 opacity-50" />
                    <h3 className="text-lg font-medium text-slate-300">Active Monitoring</h3>
                    <p className="text-slate-500 text-sm mt-2 max-w-sm mx-auto">
                        No subjects are currently being monitored. Add a subject to receive instant alerts when new intelligence is found.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {watchlist.map((item) => (
                        <div key={item.id} className="glass-panel p-6 rounded-xl border border-white/5 flex flex-col justify-between group hover:border-red-500/30 transition-all">
                            <div>
                                <div className="flex justify-between items-start mb-4">
                                    <div className="w-10 h-10 rounded-lg bg-red-500/10 flex items-center justify-center border border-red-500/20">
                                        <Eye className="w-5 h-5 text-red-400" />
                                    </div>
                                    <span className="text-[10px] bg-slate-800 text-slate-400 px-2 py-1 rounded border border-white/5 font-mono uppercase">
                                        {item.type}
                                    </span>
                                </div>
                                <h4 className="text-white font-bold text-lg mb-1 truncate" title={item.value}>{item.value}</h4>
                                <p className="text-sm text-slate-500 line-clamp-2">{item.reason || 'No reason specified'}</p>
                            </div>

                            <div className="mt-6 pt-4 border-t border-white/5 flex justify-between items-center text-xs text-slate-600">
                                <span>Added: {new Date(item.added_at).toLocaleDateString()}</span>
                                <button
                                    onClick={() => handleRemoveFromWatchlist(item.id)}
                                    className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded transition-all"
                                    title="Stop Monitoring"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Add Watchlist Modal */}
            <Modal
                isOpen={showWatchlistModal}
                onClose={() => setShowWatchlistModal(false)}
                title="Add Monitored Subject"
            >
                <div className="space-y-4">
                    <p className="text-slate-400 text-sm">
                        You will be alerted instantly if any new investigation matches this subject.
                    </p>
                    <div>
                        <label className="block text-xs text-slate-500 uppercase tracking-wider mb-1">Subject Type</label>
                        <select
                            value={newWatchlist.type}
                            onChange={(e) => setNewWatchlist({ ...newWatchlist, type: e.target.value })}
                            className="w-full bg-slate-900 border border-white/10 p-3 rounded-lg text-white appearance-none"
                        >
                            <option value="NAME">Name</option>
                            <option value="PHONE">Phone Number</option>
                            <option value="EMAIL">Email Address</option>
                            <option value="NIN">NIN</option>
                            <option value="BVN">BVN</option>
                            <option value="IP">IP Address</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs text-slate-500 uppercase tracking-wider mb-1">Value to Monitor</label>
                        <input
                            type="text"
                            value={newWatchlist.value}
                            onChange={(e) => setNewWatchlist({ ...newWatchlist, value: e.target.value })}
                            placeholder="e.g. John Doe, 08012345678"
                            className="w-full bg-slate-900 border border-white/10 p-3 rounded-lg text-white"
                        />
                    </div>
                    <div>
                        <label className="block text-xs text-slate-500 uppercase tracking-wider mb-1">Reason for Monitoring</label>
                        <input
                            type="text"
                            value={newWatchlist.reason}
                            onChange={(e) => setNewWatchlist({ ...newWatchlist, reason: e.target.value })}
                            placeholder="Brief context..."
                            className="w-full bg-slate-900 border border-white/10 p-3 rounded-lg text-white"
                        />
                    </div>
                    <button
                        onClick={handleAddToWatchlist}
                        disabled={!newWatchlist.value}
                        className="w-full py-3 bg-red-600 hover:bg-red-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
                    >
                        <Shield className="w-4 h-4" /> Start Monitoring
                    </button>
                </div>
            </Modal>
        </div>
    );
};

export default Watchlist;
