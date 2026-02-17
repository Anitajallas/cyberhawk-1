import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Users, History, Settings, LogOut, Binary, Briefcase, ShieldCheck, Activity, UserCog, BarChart3, ChevronLeft, ChevronRight } from 'lucide-react';
import { isAdmin } from '../utils/auth';

const Sidebar = ({ isCollapsed = false, toggleSidebar }) => {
    const navigate = useNavigate();
    const [user, setUser] = useState({ name: 'Officer', role: 'Analyst' });

    useEffect(() => {
        const token = localStorage.getItem('cyberhawk_token');
        if (token) {
            try {
                // Simple JWT decode without external library
                const base64Url = token.split('.')[1];
                const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
                // ... (rest of the decode logic remains same)
                const jsonPayload = decodeURIComponent(window.atob(base64).split('').map(function (c) {
                    return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
                }).join(''));

                const payload = JSON.parse(jsonPayload);
                const email = payload.sub || '';
                const name = email.split('@')[0].replace(/[+.]/g, ' ');

                setUser({
                    name: name || 'Officer',
                    role: payload.role || 'Senior Analyst',
                    email: email
                });
            } catch (e) {
                console.error("Failed to decode token", e);
            }
        }
    }, []);

    const handleLogout = () => {
        localStorage.removeItem('cyberhawk_token');
        navigate('/login');
    };

    const navItems = [
        { icon: LayoutDashboard, label: 'Target Acquisition', path: '/' },
        { icon: ShieldCheck, label: 'Watchlist', path: '/watchlist' },
        { icon: History, label: 'Investigation History', path: '/history' },
        { icon: Briefcase, label: 'Case Files', path: '/cases' },
        { icon: Binary, label: 'Forensics Lab', path: '/forensics' },
        { icon: Users, label: 'Bureau Personnel', path: '/team' },
        { icon: Activity, label: 'Audit Logs', path: '/audit-logs' },
        { icon: BarChart3, label: 'Analytics', path: '/analytics' },
        { icon: Settings, label: 'System Settings', path: '/settings' },
    ];

    if (isAdmin()) {
        navItems.push({ icon: UserCog, label: 'Case Assignment', path: '/case-management', adminOnly: true });
    }

    return (
        <aside
            className={`fixed left-0 top-0 h-screen bg-slate-900 border-r border-white/5 flex flex-col z-50 transition-all duration-300 ${isCollapsed ? 'w-20' : 'w-64'}`}
        >
            {/* Brand Header */}
            <div className={`p-4 flex flex-col items-center border-b border-white/5 gap-3 ${isCollapsed ? 'justify-center' : ''}`}>
                <div className={`relative flex items-center justify-center transition-all ${isCollapsed ? 'w-10 h-10' : 'w-16 h-16'}`}>
                    <img
                        src="https://upload.wikimedia.org/wikipedia/en/1/1c/Nigeria_Police_logo.jpg"
                        alt="NPF Logo"
                        className="w-full h-full object-contain drop-shadow-[0_0_10px_rgba(255,255,255,0.1)]"
                    />
                </div>
                {!isCollapsed && (
                    <div className="text-center animate-fade-in">
                        <h1 className="text-xl font-bold font-mono text-white tracking-widest uppercase">
                            CYBERHAWK
                        </h1>
                        <p className="text-[10px] text-cyan-500 font-mono tracking-widest uppercase mt-1">
                            NPF INTELLIGENCE
                        </p>
                    </div>
                )}
            </div>

            {/* Navigation */}
            <nav className="flex-1 p-2 space-y-2 overflow-y-auto overflow-x-hidden">
                {navItems.map((item) => (
                    <NavLink
                        key={item.path}
                        to={item.path}
                        title={isCollapsed ? item.label : ''}
                        className={({ isActive }) => `
              flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-200 group
              ${isCollapsed ? 'justify-center' : ''}
              ${isActive
                                ? 'bg-cyan-900/20 text-cyan-400 border border-cyan-500/20 shadow-lg shadow-cyan-900/10'
                                : 'text-slate-400 hover:text-white hover:bg-white/5'}
            `}
                    >
                        <item.icon className="w-5 h-5 min-w-[20px] transition-colors" />
                        {!isCollapsed && (
                            <span className="font-medium font-mono text-sm whitespace-nowrap overflow-hidden transition-all duration-300 opacity-100">{item.label}</span>
                        )}
                    </NavLink>
                ))}
            </nav>

            {/* Toggle Button */}
            <button
                onClick={toggleSidebar}
                className="absolute -right-3 top-1/2 transform -translate-y-1/2 bg-slate-800 border border-white/10 rounded-full p-1 text-slate-400 hover:text-white hover:bg-cyan-900 transition-colors z-50 shadow-lg"
                title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
            >
                {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>

            {/* User Profile / Logout */}
            <div className="p-4 border-t border-white/5">
                <div className={`glass-panel p-2 rounded-xl flex items-center gap-3 mb-3 border border-white/5 bg-slate-800/50 ${isCollapsed ? 'justify-center' : ''}`}>
                    <div className="w-8 h-8 min-w-[32px] rounded-full bg-cyan-900/50 border border-cyan-500/30 flex items-center justify-center text-xs font-bold text-cyan-400 font-mono">
                        {user.name.substring(0, 2).toUpperCase()}
                    </div>
                    {!isCollapsed && (
                        <div className="flex-1 min-w-0 animate-fade-in">
                            <p className="text-xs font-bold text-white truncate font-mono uppercase">{user.name}</p>
                            <p className="text-[10px] text-cyan-500 truncate font-mono uppercase">ID: {user.role}</p>
                        </div>
                    )}
                </div>
                <button
                    onClick={handleLogout}
                    className={`w-full flex items-center gap-3 px-2 py-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors text-xs font-mono uppercase tracking-wider ${isCollapsed ? 'justify-center' : ''}`}
                    title={isCollapsed ? "Sign Out" : ""}
                >
                    <LogOut className="w-4 h-4" />
                    {!isCollapsed && <span>Sign Out</span>}
                </button>
            </div>
        </aside>
    );
};

export default Sidebar;
