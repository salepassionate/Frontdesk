'use client';

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

type Toast = { id: number; message: string; detail?: string; kind: 'success' | 'error' };
type ToastApi = { success: (message: string, detail?: string) => void; error: (message: string, detail?: string) => void };

const ToastContext = createContext<ToastApi | null>(null);
const DURATION_MS = 4000;

/** Bottom-right dark toasts with a red progress line (APP_SPEC §1.3). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = useCallback((id: number) => setToasts(list => list.filter(toast => toast.id !== id)), []);
  const push = useCallback((kind: Toast['kind'], message: string, detail?: string) => {
    const id = Date.now() + Math.random();
    setToasts(list => [...list, { id, kind, message, detail }]);
    setTimeout(() => dismiss(id), DURATION_MS);
  }, [dismiss]);
  const [api] = useState<ToastApi>(() => ({
    success: (message, detail) => push('success', message, detail),
    error: (message, detail) => push('error', message, detail),
  }));

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[60] flex w-80 flex-col gap-3">
        {toasts.map(toast => (
          <div key={toast.id} role="status"
            className="pointer-events-auto relative animate-toast-in overflow-hidden rounded-xl border border-ink-700 bg-ink-800 px-4 py-3 shadow-2xl">
            <div className="flex items-start gap-3">
              {toast.kind === 'success'
                ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-400" />
                : <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-crimson-bright" />}
              <div className="flex-1 text-sm">
                <p className="font-medium text-white">{toast.message}</p>
                {toast.detail && <p className="mt-0.5 text-xs text-muted">{toast.detail}</p>}
              </div>
              <button type="button" aria-label="Dismiss" onClick={() => dismiss(toast.id)} className="text-gray-500 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="absolute inset-x-0 bottom-0 h-[2px] origin-left animate-progress bg-crimson"
              style={{ animationDuration: `${DURATION_MS}ms` }} />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('ToastProvider is required.');
  return context;
}
