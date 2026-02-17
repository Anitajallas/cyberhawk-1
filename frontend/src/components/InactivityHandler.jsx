import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from './Modal';
import { LogOut, Clock, AlertTriangle } from 'lucide-react';

const InactivityHandler = ({ timeout = 600000, warning = 60000 }) => {
    const [timeLeft, setTimeLeft] = useState(null);
    const [showWarning, setShowWarning] = useState(false);
    const navigate = useNavigate();

    const logout = () => {
        localStorage.removeItem('cyberhawk_token');
        window.location.href = '/login';
    };

    const timerRef = useRef(null);
    const warningTimerRef = useRef(null);

    const startCountdown = React.useCallback(() => {
        let remaining = warning / 1000;
        setTimeLeft(remaining);

        // Clear any existing intervals just in case
        if (warningTimerRef.current) clearInterval(warningTimerRef.current);

        warningTimerRef.current = setInterval(() => {
            remaining -= 1;
            setTimeLeft(remaining);
            if (remaining <= 0) {
                clearInterval(warningTimerRef.current);
                logout();
            }
        }, 1000);
    }, [warning]);

    const resetTimer = React.useCallback(() => {
        // Clear all existing timers
        if (timerRef.current) clearTimeout(timerRef.current);
        if (warningTimerRef.current) clearInterval(warningTimerRef.current);

        // Update state if warning was showing
        if (showWarning) {
            setShowWarning(false);
            setTimeLeft(null);
        }

        // Set main inactivity timer
        timerRef.current = setTimeout(() => {
            setShowWarning(true);
            startCountdown();
        }, timeout - warning);
    }, [showWarning, timeout, warning, startCountdown]);

    // Use a ref to access the latest callback inside the event listener
    // without triggering a re-render/re-attach cycle.
    const resetTimerRef = useRef(resetTimer);

    useEffect(() => {
        resetTimerRef.current = resetTimer;
    }, [resetTimer]);

    useEffect(() => {
        const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];
        const handleActivity = () => resetTimerRef.current();

        events.forEach(event => document.addEventListener(event, handleActivity));

        // Start initial timer
        resetTimerRef.current();

        return () => {
            events.forEach(event => document.removeEventListener(event, handleActivity));
            if (timerRef.current) clearTimeout(timerRef.current);
            if (warningTimerRef.current) clearInterval(warningTimerRef.current);
        };
    }, []); // Empty dependency array ensures listeners are attached only once

    const handleStayLoggedIn = (e) => {
        e.stopPropagation(); // Prevent double-fire from document listener
        resetTimer();
    };

    return (
        <Modal
            isOpen={showWarning}
            onClose={() => { }} // User must interact with buttons
            title="Session Expiring"
            type="warning"
        >
            <div className="text-center space-y-4">
                <div className="w-16 h-16 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto animate-pulse">
                    <Clock className="w-8 h-8 text-amber-500" />
                </div>

                <h3 className="text-xl font-bold text-white">Are you still there?</h3>
                <p className="text-slate-400">
                    For security, your session will automatically end in <span className="text-amber-400 font-mono font-bold text-lg">{timeLeft}</span> seconds due to inactivity.
                </p>

                <div className="flex gap-3 justify-center pt-4">
                    <button
                        onClick={logout}
                        className="px-4 py-2 bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 rounded-lg flex items-center gap-2 transition-colors"
                    >
                        <LogOut className="w-4 h-4" /> Log Out
                    </button>
                    <button
                        onClick={handleStayLoggedIn}
                        className="px-6 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-bold rounded-lg shadow-lg shadow-cyan-500/20 transition-all transform hover:scale-105"
                    >
                        I'm Still Here
                    </button>
                </div>
            </div>
        </Modal>
    );
};

export default InactivityHandler;
