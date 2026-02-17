import React, { useEffect } from 'react';
import { X, AlertTriangle, CheckCircle, Info } from 'lucide-react';

const Modal = ({ isOpen, onClose, title, children, confirmText, cancelText, onConfirm, type = 'info' }) => {
    // Close on Escape key
    useEffect(() => {
        const handleEsc = (e) => {
            if (e.key === 'Escape') onClose();
        };
        if (isOpen) window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    // Type-based styles
    const colors = {
        danger: {
            icon: <AlertTriangle className="w-6 h-6 text-red-500" />,
            border: 'border-red-500/30',
            bg: 'bg-red-500/10',
            btn_primary: 'bg-red-600 hover:bg-red-700 text-white'
        },
        success: {
            icon: <CheckCircle className="w-6 h-6 text-emerald-500" />,
            border: 'border-emerald-500/30',
            bg: 'bg-emerald-500/10',
            btn_primary: 'bg-emerald-600 hover:bg-emerald-700 text-white'
        },
        info: {
            icon: <Info className="w-6 h-6 text-cyan-500" />,
            border: 'border-cyan-500/30',
            bg: 'bg-cyan-500/10',
            btn_primary: 'bg-cyan-600 hover:bg-cyan-700 text-white'
        }
    };

    const style = colors[type] || colors.info;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity animate-fade-in"
                onClick={onClose}
            ></div>

            {/* Modal Content */}
            <div className={`relative w-full max-w-lg glass-panel rounded-xl border ${style.border} shadow-2xl animate-scale-in overflow-hidden transform transition-all`}>
                {/* Header */}
                <div className={`p-4 flex items-center justify-between border-b ${style.border} ${style.bg}`}>
                    <div className="flex items-center gap-3">
                        {style.icon}
                        <h3 className="text-lg font-bold text-white tracking-wide">{title}</h3>
                    </div>
                    <button
                        onClick={onClose}
                        className="text-slate-400 hover:text-white transition-colors p-1 rounded-lg hover:bg-white/10"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 text-slate-300">
                    {children}
                </div>

                {/* Footer */}
                <div className="p-4 bg-slate-900/50 border-t border-white/5 flex justify-end gap-3">
                    {cancelText && (
                        <button
                            onClick={onClose}
                            className="px-4 py-2 text-sm font-medium text-slate-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors border border-transparent hover:border-white/10"
                        >
                            {cancelText}
                        </button>
                    )}
                    {confirmText && onConfirm && (
                        <button
                            onClick={onConfirm}
                            className={`px-4 py-2 text-sm font-bold rounded-lg transition-colors shadow-lg ${style.btn_primary}`}
                        >
                            {confirmText}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Modal;
