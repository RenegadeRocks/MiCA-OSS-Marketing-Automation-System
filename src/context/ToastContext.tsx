import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

type ToastKind = 'success' | 'error' | 'info';

interface Toast {
    id: number;
    kind: ToastKind;
    title: string;
    detail?: string;
}

type ShowToast = (title: string, detail?: string) => void;

interface ToastApi {
    success: ShowToast;
    error: ShowToast;
    info: ShowToast;
}

const ToastContext = createContext<ToastApi | undefined>(undefined);

// Errors stay until dismissed: they usually say how to fix something.
const DURATION_MS: Record<ToastKind, number | null> = { success: 5000, info: 12000, error: null };
const MAX_VISIBLE = 4;

const STYLE: Record<ToastKind, { icon: typeof Info; iconClass: string; border: string }> = {
    success: { icon: CheckCircle2, iconClass: 'text-green-400', border: 'border-green-500/40' },
    error: { icon: AlertTriangle, iconClass: 'text-red-400', border: 'border-red-500/50' },
    info: { icon: Info, iconClass: 'text-sky-400', border: 'border-sky-500/40' },
};

const ToastCard: React.FC<{ toast: Toast; onDismiss: (id: number) => void }> = ({ toast, onDismiss }) => {
    const [held, setHeld] = useState(false);
    const duration = DURATION_MS[toast.kind];

    // Hovering or focusing holds the message so it can be read in full.
    useEffect(() => {
        if (duration === null || held) return;
        const timer = setTimeout(() => onDismiss(toast.id), duration);
        return () => clearTimeout(timer);
    }, [duration, held, onDismiss, toast.id]);

    const { icon: Icon, iconClass, border } = STYLE[toast.kind];
    return (
        <div
            role={toast.kind === 'error' ? 'alert' : 'status'}
            onMouseEnter={() => setHeld(true)}
            onMouseLeave={() => setHeld(false)}
            onFocus={() => setHeld(true)}
            onBlur={() => setHeld(false)}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border ${border} bg-gray-900 text-white p-4 shadow-2xl motion-safe:animate-fade-in`}
        >
            <Icon className={`w-5 h-5 mt-0.5 shrink-0 ${iconClass}`} aria-hidden="true" />
            <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold break-words">{toast.title}</p>
                {toast.detail && <p className="text-sm text-gray-300 mt-1 leading-relaxed break-words">{toast.detail}</p>}
            </div>
            <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Dismiss"
                className="p-1 -m-1 rounded text-gray-400 hover:text-white focus-visible:outline-2 focus-visible:outline-[#FF7A00]"
            >
                <X className="w-4 h-4" />
            </button>
        </div>
    );
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [toasts, setToasts] = useState<Toast[]>([]);
    const nextId = useRef(0);

    const dismiss = useCallback((id: number) => setToasts(prev => prev.filter(t => t.id !== id)), []);

    const api = useMemo<ToastApi>(() => {
        const show = (kind: ToastKind): ShowToast => (title, detail) => {
            const id = ++nextId.current;
            // Repeating an action replaces its earlier message instead of stacking copies.
            setToasts(prev => [
                ...prev.filter(t => t.kind !== kind || t.title !== title),
                { id, kind, title, detail },
            ].slice(-MAX_VISIBLE));
        };
        return { success: show('success'), error: show('error'), info: show('info') };
    }, []);

    return (
        <ToastContext.Provider value={api}>
            {children}
            <div className="fixed top-32 right-4 left-4 sm:left-auto sm:w-96 z-[300] flex flex-col gap-3 pointer-events-none">
                {toasts.map(t => <ToastCard key={t.id} toast={t} onDismiss={dismiss} />)}
            </div>
        </ToastContext.Provider>
    );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => {
    const context = useContext(ToastContext);
    if (context === undefined) throw new Error('useToast must be used within a ToastProvider');
    return context;
};
