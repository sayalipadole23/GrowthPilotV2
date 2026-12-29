import { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

const ToastContext = createContext(null);

const ICONS = {
  success: { icon: CheckCircle2, cls: 'text-emerald-400', bar: 'bg-emerald-500' },
  error: { icon: AlertCircle, cls: 'text-red-400', bar: 'bg-red-500' },
  warning: { icon: AlertTriangle, cls: 'text-amber-400', bar: 'bg-amber-500' },
  info: { icon: Info, cls: 'text-[#FF8C32]', bar: 'bg-[#FF6B00]' },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (message, type = 'info', duration = 4200) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-4), { id, message, type }]);
      setTimeout(() => removeToast(id), duration);
    },
    [removeToast]
  );

  const toast = {
    success: (msg) => pushToast(msg, 'success'),
    error: (msg) => pushToast(msg, 'error', 5200),
    warning: (msg) => pushToast(msg, 'warning'),
    info: (msg) => pushToast(msg, 'info'),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-6 z-[120] flex flex-col gap-2.5 w-[92vw] sm:w-auto sm:max-w-sm pointer-events-none">
        <AnimatePresence>
          {toasts.map((t) => {
            const cfg = ICONS[t.type] || ICONS.info;
            const Icon = cfg.icon;
            return (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ duration: 0.2 }}
                className="pointer-events-auto relative overflow-hidden rounded-xl bg-[#141414] text-white border border-white/10 shadow-glass px-4 py-3 flex items-start gap-3"
              >
                <div className={`absolute left-0 top-0 bottom-0 w-1 ${cfg.bar}`} />
                <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${cfg.cls}`} />
                <p className="text-sm leading-snug text-white/95 flex-1">{t.message}</p>
                <button
                  onClick={() => removeToast(t.id)}
                  className="text-white/40 hover:text-white transition-colors"
                  aria-label="Close notification"
                >
                  <X className="w-4 h-4" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
