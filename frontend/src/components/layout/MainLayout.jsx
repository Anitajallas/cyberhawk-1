import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../Sidebar';
import InactivityHandler from '../InactivityHandler';
import NotificationCenter from '../NotificationCenter';
import GlobalSearch from '../GlobalSearch';
import { Maximize, Minimize } from 'lucide-react';

const MainLayout = () => {
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);

    const toggleSidebar = () => {
        setIsSidebarCollapsed(!isSidebarCollapsed);
    };

    const toggleFullscreen = () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen();
            setIsFullscreen(true);
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen();
                setIsFullscreen(false);
            }
        }
    };

    return (
        <div className="min-h-screen bg-transparent">
            {/* Inactivity Handler: 10 minutes total (600000ms), 60s warning (60000ms) */}
            <InactivityHandler timeout={600000} warning={60000} />

            <Sidebar isCollapsed={isSidebarCollapsed} toggleSidebar={toggleSidebar} />

            <main className={`${isSidebarCollapsed ? 'pl-20' : 'pl-64'} min-h-screen transition-all duration-300`}>
                <div className="container mx-auto p-8 max-w-7xl animate-fade-in">
                    <header className="flex items-center justify-between mb-8">
                        <div>
                            <h1 className="text-2xl font-bold text-white">Intelligence Operations</h1>
                            <p className="text-slate-400 text-sm">Welcome back, Agent.</p>
                        </div>
                        <div className="flex items-center gap-4">
                            <GlobalSearch />
                            <button
                                onClick={toggleFullscreen}
                                className="p-2 text-slate-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors border border-transparent hover:border-white/10"
                                title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
                            >
                                {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
                            </button>
                            <NotificationCenter />
                            <span className="px-3 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-full text-xs font-medium flex items-center gap-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                                System Operational
                            </span>
                        </div>
                    </header>

                    <Outlet />
                </div>
            </main>
        </div>
    );
};

export default MainLayout;
