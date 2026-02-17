import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Lock, Fingerprint, ShieldAlert, ChevronRight } from 'lucide-react';

const Login = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const handleLogin = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            const response = await axios.post(`${import.meta.env.VITE_API_URL}/auth/login`, {
                email,
                password
            });

            localStorage.setItem('cyberhawk_token', response.data.access_token);
            navigate('/');
        } catch (err) {
            setError('ACCESS DENIED: INVALID CREDENTIALS');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-slate-950">
            {/* Tactical Grid Background */}
            <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] z-0 bg-[length:100%_2px,3px_100%]"></div>

            <div className="w-full max-w-md relative z-10 animate-fade-in-up">
                {/* Header / Logo */}
                <div className="flex flex-col items-center mb-8">
                    {/* NPF Logo - Using a direct URL or fallback to Shield */}
                    <div className="w-24 h-24 mb-4 relative flex items-center justify-center">
                        <img
                            src="https://upload.wikimedia.org/wikipedia/en/1/1c/Nigeria_Police_logo.jpg"
                            alt="Nigeria Police Force Logo"
                            className="w-full h-full object-contain drop-shadow-[0_0_15px_rgba(255,255,255,0.2)]"
                            onError={(e) => {
                                e.target.style.display = 'none';
                                e.target.nextSibling.style.display = 'flex';
                            }}
                        />
                        <div className="hidden absolute inset-0 items-center justify-center bg-slate-900 rounded-full border border-cyan-500/30">
                            <ShieldAlert className="w-12 h-12 text-cyan-400" />
                        </div>
                    </div>

                    <h1 className="text-3xl font-mono font-bold text-white tracking-widest text-center uppercase">CYBERHAWK</h1>
                    <div className="text-cyan-500 text-xs tracking-[0.2em] mt-2 font-mono uppercase">NIGERIA POLICE FORCE INTELLIGENCE</div>
                </div>

                <div className="glass-panel p-8 rounded-sm border border-slate-700/50 relative overflow-hidden">
                    {/* Top warning bar */}
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-green-600 via-white to-green-600 opacity-80"></div>

                    <h2 className="text-xl font-mono font-bold text-center text-white mb-1">OFFICIAL PORTAL</h2>
                    <p className="text-center text-slate-500 text-[10px] font-mono mb-8 uppercase">Restricted Access // Authorized Personnel Only</p>

                    {error && (
                        <div className="mb-6 p-3 bg-red-950/30 border border-red-500/50 text-red-400 text-xs font-mono text-center flex items-center justify-center gap-2">
                            <ShieldAlert className="w-4 h-4" />
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleLogin} className="space-y-5">
                        <div className="space-y-1">
                            <label className="text-[10px] font-mono text-slate-400 uppercase tracking-widest">Force Number / Email</label>
                            <div className="relative group">
                                <input
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="w-full glass-input pl-12 focus:border-cyan-500 transition-colors"
                                    placeholder="officer@npf.gov.ng"
                                    required
                                />
                                <Fingerprint className="absolute left-3 top-2.5 w-5 h-5 text-slate-600 group-focus-within:text-cyan-400 transition-colors" />
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] font-mono text-slate-400 uppercase tracking-widest">Password</label>
                            <div className="relative group">
                                <input
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="w-full glass-input pl-12 focus:border-cyan-500 transition-colors"
                                    placeholder="••••••••••••"
                                    required
                                />
                                <Lock className="absolute left-3 top-2.5 w-5 h-5 text-slate-600 group-focus-within:text-cyan-400 transition-colors" />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full glass-button py-3 mt-6 relative overflow-hidden group uppercase tracking-widest text-sm font-mono bg-cyan-700 hover:bg-cyan-600"
                        >
                            <span className="relative z-10 flex items-center justify-center gap-2">
                                {loading ? 'AUTHENTICATING...' : 'SECURE LOGIN'}
                                {!loading && <ChevronRight className="w-4 h-4 ml-1" />}
                            </span>
                        </button>
                    </form>
                </div>

                <div className="mt-8 text-center space-y-2">
                    <p className="text-slate-600 text-[10px] font-mono leading-relaxed">
                        WARNING: UNAUTHORIZED ACCESS TO NPF DATABASE IS A CRIMINAL OFFENSE.<br />
                        ALL ACTIVITIES ARE LOGGED AND MONITORED.
                    </p>
                    <p className="text-slate-800 text-[9px] font-mono">
                        NPF-CYBER-SEC // {import.meta.env.VITE_App_Version || 'V.1.0.4'}
                    </p>
                </div>
            </div>
        </div>
    );
};

export default Login;
