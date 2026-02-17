import React, { useState, useEffect } from 'react';
import { Shield, Bell, Key, Server, Users, Eye, Save, RotateCcw } from 'lucide-react';
import Toast from './Toast';

const Settings = () => {
    const [settings, setSettings] = useState({
        twoFactor: true,
        sessionTimeout: true,
        ipWhitelist: false,
        highPriority: true,
        caseUpdates: true,
        systemMaintenance: false
    });

    const [user, setUser] = useState({
        name: 'Officer',
        email: 'Loading...',
        role: 'Unknown',
        lastLogin: 'Loading...'
    });

    const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
    const [hasChanges, setHasChanges] = useState(false);

    useEffect(() => {
        // Load settings from localStorage
        const savedSettings = localStorage.getItem('cyberhawk_settings');
        if (savedSettings) {
            setSettings(JSON.parse(savedSettings));
        }

        // Decode Token for User Info
        const token = localStorage.getItem('cyberhawk_token');
        if (token) {
            try {
                const base64Url = token.split('.')[1];
                const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
                const jsonPayload = decodeURIComponent(window.atob(base64).split('').map(function (c) {
                    return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
                }).join(''));

                const payload = JSON.parse(jsonPayload);
                const email = payload.sub || '';
                const role = payload.role || 'Analyst';
                const lastLogin = payload.last_login ? new Date(payload.last_login).toLocaleString() : 'Unknown';
                const name = email.split('@')[0].replace(/[+.]/g, ' ');

                setUser({
                    name: name,
                    email: email,
                    role: role,
                    lastLogin: lastLogin
                });
            } catch (e) {
                console.error("Failed to decode token", e);
            }
        }
    }, []);

    const handleToggle = (key) => {
        const newSettings = { ...settings, [key]: !settings[key] };
        setSettings(newSettings);
        setHasChanges(true);
    };

    const saveSettings = () => {
        localStorage.setItem('cyberhawk_settings', JSON.stringify(settings));
        setHasChanges(false);
        setToast({ show: true, message: 'Configuration saved successfully', type: 'success' });
    };

    const resetSettings = () => {
        const defaults = {
            twoFactor: true,
            sessionTimeout: true,
            ipWhitelist: false,
            highPriority: true,
            caseUpdates: true,
            systemMaintenance: false
        };
        setSettings(defaults);
        setHasChanges(true);
        setToast({ show: true, message: 'Settings reset to default', type: 'info' });
    };

    return (
        <div className="space-y-6 animate-fade-in-up">
            {toast.show && (
                <Toast
                    message={toast.message}
                    type={toast.type}
                    onClose={() => setToast({ ...toast, show: false })}
                />
            )}

            <div className="flex justify-between items-center pb-6 border-b border-white/5">
                <div>
                    <h2 className="text-2xl font-bold text-white tracking-wide">System Configuration</h2>
                    <p className="text-slate-400 text-sm mt-1">Manage bureau access controls and system parameters</p>
                </div>
                {hasChanges && (
                    <div className="flex gap-3 animate-fade-in">
                        <button
                            onClick={resetSettings}
                            className="px-4 py-2 rounded-lg text-sm font-medium text-slate-400 hover:text-white hover:bg-white/5 transition-colors flex items-center gap-2"
                        >
                            <RotateCcw className="w-4 h-4" />
                            Reset
                        </button>
                        <button
                            onClick={saveSettings}
                            className="bg-cyan-600 hover:bg-cyan-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 shadow-lg shadow-cyan-500/20"
                        >
                            <Save className="w-4 h-4" />
                            Save Changes
                        </button>
                    </div>
                )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* User Profile Card */}
                <div className="lg:col-span-1 glass-panel p-6 rounded-xl border border-white/5 h-fit">
                    <div className="flex flex-col items-center text-center">
                        <div className="w-20 h-20 rounded-full bg-cyan-900/50 border-2 border-cyan-500/30 flex items-center justify-center text-2xl font-bold text-cyan-400 font-mono mb-4">
                            {user.name.substring(0, 2).toUpperCase()}
                        </div>
                        <h3 className="text-xl font-bold text-white capitalize">{user.name}</h3>
                        <p className="text-sm text-cyan-400 font-mono uppercase mt-1 mb-4">{user.role}</p>
                        <div className="text-xs text-slate-500 bg-slate-900/50 px-3 py-1 rounded-full border border-white/5">
                            {user.email}
                        </div>
                    </div>

                    <div className="mt-8 pt-6 border-t border-white/5 space-y-3">
                        <div className="flex justify-between text-sm">
                            <span className="text-slate-400">Clearance Level</span>
                            <span className="text-white font-mono">L3-ALPHA</span>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-slate-400">Department</span>
                            <span className="text-white">Cyber Intelligence</span>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-slate-400">Last Login</span>
                            <span className="text-white font-mono">{user.lastLogin || 'Unknown'}</span>
                        </div>
                    </div>
                </div>

                {/* Settings Panels */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Security */}
                    <div className="glass-panel p-6 rounded-xl border border-white/5">
                        <div className="flex items-center gap-3 mb-6">
                            <Shield className="w-5 h-5 text-cyan-400" />
                            <h3 className="text-lg font-medium text-white">Security Protocols</h3>
                        </div>

                        <div className="space-y-4">
                            <Toggle
                                label="Two-Factor Authentication (2FA)"
                                active={settings.twoFactor}
                                onToggle={() => handleToggle('twoFactor')}
                            />
                            <Toggle
                                label="Session Timeout (15m)"
                                active={settings.sessionTimeout}
                                onToggle={() => handleToggle('sessionTimeout')}
                            />
                            <Toggle
                                label="IP Whitelisting"
                                active={settings.ipWhitelist}
                                onToggle={() => handleToggle('ipWhitelist')}
                            />
                        </div>
                    </div>

                    {/* Notifications */}
                    <div className="glass-panel p-6 rounded-xl border border-white/5">
                        <div className="flex items-center gap-3 mb-6">
                            <Bell className="w-5 h-5 text-violet-400" />
                            <h3 className="text-lg font-medium text-white">Notifications</h3>
                        </div>

                        <div className="space-y-4">
                            <Toggle
                                label="High Priority Alerts"
                                active={settings.highPriority}
                                onToggle={() => handleToggle('highPriority')}
                            />
                            <Toggle
                                label="Case Updates"
                                active={settings.caseUpdates}
                                onToggle={() => handleToggle('caseUpdates')}
                            />
                            <Toggle
                                label="System Maintenance"
                                active={settings.systemMaintenance}
                                onToggle={() => handleToggle('systemMaintenance')}
                            />
                        </div>
                    </div>

                    {/* Bureau Connections (Read-only) */}
                    <div className="glass-panel p-6 rounded-xl border border-white/5">
                        <div className="flex items-center gap-3 mb-6">
                            <Server className="w-5 h-5 text-emerald-400" />
                            <h3 className="text-lg font-medium text-white">Bureau Connections</h3>
                        </div>

                        <div className="space-y-4">
                            <div className="flex justify-between items-center py-2">
                                <span className="text-sm text-slate-300">NIN Database</span>
                                <span className="text-xs text-emerald-400 px-2 py-1 bg-emerald-500/10 rounded border border-emerald-500/20">CONNECTED</span>
                            </div>
                            <div className="flex justify-between items-center py-2">
                                <span className="text-sm text-slate-300">BVN Registry</span>
                                <span className="text-xs text-emerald-400 px-2 py-1 bg-emerald-500/10 rounded border border-emerald-500/20">CONNECTED</span>
                            </div>
                            <div className="flex justify-between items-center py-2">
                                <span className="text-sm text-slate-300">Telecom Grid</span>
                                <span className="text-xs text-amber-400 px-2 py-1 bg-amber-500/10 rounded border border-amber-500/20">LATENCY: 400ms</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const Toggle = ({ label, active, onToggle }) => (
    <div className="flex justify-between items-center py-3 px-2 hover:bg-white/5 rounded transition-colors cursor-pointer group" onClick={onToggle}>
        <span className="text-sm text-slate-300 group-hover:text-white transition-colors">{label}</span>
        <div className={`w-11 h-6 rounded-full relative transition-all duration-200 ${active ? 'bg-cyan-600 shadow-[0_0_10px_rgba(8,145,178,0.4)]' : 'bg-slate-700'}`}>
            <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all duration-200 shadow-sm ${active ? 'left-6' : 'left-1'}`}></div>
        </div>
    </div>
);

export default Settings;
