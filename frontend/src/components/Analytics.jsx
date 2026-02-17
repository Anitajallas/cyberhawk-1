import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { BarChart3, TrendingUp, Loader2, Activity, FolderOpen, AlertCircle } from 'lucide-react';
import NigeriaMap from './NigeriaMap';
import {
    Chart as ChartJS,
    RadialLinearScale,
    PointElement,
    LineElement,
    Filler,
    Tooltip,
    Legend,
    CategoryScale,
    LinearScale,
    BarElement,
    ArcElement
} from 'chart.js';
import { Radar, Line, Bar } from 'react-chartjs-2';

// Register ChartJS components
ChartJS.register(
    RadialLinearScale,
    PointElement,
    LineElement,
    Filler,
    Tooltip,
    Legend,
    CategoryScale,
    LinearScale,
    BarElement,
    ArcElement
);

const Analytics = () => {
    const [loading, setLoading] = useState(true);
    const [analytics, setAnalytics] = useState(null);
    const [error, setError] = useState(null);

    useEffect(() => {
        fetchAnalytics();
    }, []);

    const fetchAnalytics = async () => {
        try {
            const token = localStorage.getItem('cyberhawk_token');
            const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/analytics/overview`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setAnalytics(response.data);
        } catch (err) {
            console.error('Failed to fetch analytics', err);
            setError('Failed to load analytics data');
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-96">
                <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex flex-col items-center justify-center h-96 text-slate-400">
                <AlertCircle className="w-12 h-12 mb-4" />
                <p>{error}</p>
            </div>
        );
    }

    // Prepare Radar Chart Data
    const requestTypes = analytics?.request_types || {};
    const radarData = {
        labels: Object.keys(requestTypes).map(type => type.toUpperCase()),
        datasets: [
            {
                label: 'Request Types',
                data: Object.values(requestTypes),
                backgroundColor: 'rgba(6, 182, 212, 0.2)',
                borderColor: 'rgba(6, 182, 212, 1)',
                borderWidth: 2,
                pointBackgroundColor: 'rgba(6, 182, 212, 1)',
                pointBorderColor: '#fff',
                pointHoverBackgroundColor: '#fff',
                pointHoverBorderColor: 'rgba(6, 182, 212, 1)'
            }
        ]
    };

    const radarOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                display: false
            }
        },
        scales: {
            r: {
                beginAtZero: true,
                ticks: {
                    color: '#94a3b8',
                    backdropColor: 'transparent'
                },
                grid: {
                    color: 'rgba(148, 163, 184, 0.1)'
                },
                pointLabels: {
                    color: '#e2e8f0',
                    font: {
                        size: 12
                    }
                }
            }
        }
    };

    // Prepare Trend Line Chart Data
    const trends = analytics?.trends || {};
    const sortedDates = Object.keys(trends).sort();
    const allTypes = [...new Set(Object.values(trends).flatMap(Object.keys))];

    const trendDatasets = allTypes.map((type, idx) => {
        const colors = [
            { bg: 'rgba(6, 182, 212, 0.1)', border: 'rgba(6, 182, 212, 1)' },
            { bg: 'rgba(139, 92, 246, 0.1)', border: 'rgba(139, 92, 246, 1)' },
            { bg: 'rgba(236, 72, 153, 0.1)', border: 'rgba(236, 72, 153, 1)' },
            { bg: 'rgba(251, 191, 36, 0.1)', border: 'rgba(251, 191, 36, 1)' }
        ];
        const color = colors[idx % colors.length];

        return {
            label: type.toUpperCase(),
            data: sortedDates.map(date => trends[date][type] || 0),
            backgroundColor: color.bg,
            borderColor: color.border,
            borderWidth: 2,
            fill: true,
            tension: 0.4
        };
    });

    const lineData = {
        labels: sortedDates.map(date => new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })),
        datasets: trendDatasets
    };

    const lineOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                display: true,
                position: 'top',
                labels: {
                    color: '#e2e8f0',
                    font: {
                        size: 11
                    },
                    padding: 10
                }
            }
        },
        scales: {
            x: {
                ticks: { color: '#94a3b8' },
                grid: { color: 'rgba(148, 163, 184, 0.1)' }
            },
            y: {
                beginAtZero: true,
                ticks: { color: '#94a3b8' },
                grid: { color: 'rgba(148, 163, 184, 0.1)' }
            }
        }
    };

    // Bar Chart for Request Types
    const barData = {
        labels: Object.keys(requestTypes).map(type => type.toUpperCase()),
        datasets: [
            {
                label: 'Investigations',
                data: Object.values(requestTypes),
                backgroundColor: [
                    'rgba(6, 182, 212, 0.8)',
                    'rgba(139, 92, 246, 0.8)',
                    'rgba(236, 72, 153, 0.8)',
                    'rgba(251, 191, 36, 0.8)',
                    'rgba(34, 197, 94, 0.8)'
                ],
                borderColor: [
                    'rgba(6, 182, 212, 1)',
                    'rgba(139, 92, 246, 1)',
                    'rgba(236, 72, 153, 1)',
                    'rgba(251, 191, 36, 1)',
                    'rgba(34, 197, 94, 1)'
                ],
                borderWidth: 1
            }
        ]
    };

    const barOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                display: false
            }
        },
        scales: {
            x: {
                ticks: { color: '#94a3b8' },
                grid: { display: false }
            },
            y: {
                beginAtZero: true,
                ticks: { color: '#94a3b8' },
                grid: { color: 'rgba(148, 163, 184, 0.1)' }
            }
        }
    };

    return (
        <div className="p-6 space-y-6">
            {/* Header */}
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-white flex items-center gap-3">
                    <BarChart3 className="w-8 h-8 text-cyan-400" />
                    Intelligence Analytics
                </h1>
                <p className="text-slate-400 text-sm mt-1">Operational statistics and investigation trends</p>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="glass-panel border border-white/10 rounded-xl p-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-slate-400 uppercase tracking-wide">Total Investigations</p>
                            <p className="text-3xl font-bold text-white mt-2">{analytics?.total_investigations || 0}</p>
                        </div>
                        <Activity className="w-12 h-12 text-cyan-400 opacity-50" />
                    </div>
                </div>
                <div className="glass-panel border border-white/10 rounded-xl p-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-slate-400 uppercase tracking-wide">Total Cases</p>
                            <p className="text-3xl font-bold text-white mt-2">{analytics?.total_cases || 0}</p>
                        </div>
                        <FolderOpen className="w-12 h-12 text-purple-400 opacity-50" />
                    </div>
                </div>
                <div className="glass-panel border border-white/10 rounded-xl p-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-slate-400 uppercase tracking-wide">Active Cases</p>
                            <p className="text-3xl font-bold text-white mt-2">{analytics?.active_cases || 0}</p>
                        </div>
                        <TrendingUp className="w-12 h-12 text-emerald-400 opacity-50" />
                    </div>
                </div>
            </div>

            {/* Charts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Radar Chart - Top Request Types */}
                <div className="glass-panel border border-white/10 rounded-xl p-6">
                    <h2 className="text-lg font-bold text-white mb-4">Top Request Types</h2>
                    <div className="h-80">
                        <Radar data={radarData} options={radarOptions} />
                    </div>
                </div>

                {/* Nigeria Map - IP Search Hits by Location */}
                <div className="glass-panel border border-white/10 rounded-xl p-6">
                    <div className="h-80">
                        <NigeriaMap data={analytics?.location_data || {}} />
                    </div>
                </div>
            </div>

            {/* Second Row - Bar Chart */}
            <div className="glass-panel border border-white/10 rounded-xl p-6">
                <h2 className="text-lg font-bold text-white mb-4">Request Distribution</h2>
                <div className="h-80">
                    <Bar data={barData} options={barOptions} />
                </div>
            </div>

            {/* Trend Chart - Full Width */}
            <div className="glass-panel border border-white/10 rounded-xl p-6">
                <h2 className="text-lg font-bold text-white mb-4">Search Trends by Type (Last 30 Days)</h2>
                <div className="h-96">
                    <Line data={lineData} options={lineOptions} />
                </div>
            </div>
        </div>
    );
};

export default Analytics;
