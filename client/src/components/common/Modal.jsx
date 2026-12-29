import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

export default function Modal({ open, onClose, title, subtitle, size = 'md', children, dark = false }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && open) onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const maxW = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
    full: 'max-w-6xl',
  }[size] || 'max-w-lg';

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className={`relative z-10 w-full ${maxW} rounded-2xl border shadow-2xl overflow-hidden my-auto ${
              dark
                ? 'bg-[#141414] text-white border-white/10'
                : 'bg-white text-[#101010] border-black/10'
            }`}
          >
            {(title || onClose) && (
              <div
                className={`flex items-start justify-between gap-4 px-6 py-4 border-b ${
                  dark ? 'border-white/10' : 'border-black/[0.06]'
                }`}
              >
                <div>
                  {title && <h3 className="text-lg font-bold tracking-tight">{title}</h3>}
                  {subtitle && (
                    <p className={`text-xs mt-0.5 ${dark ? 'text-white/55' : 'text-black/50'}`}>{subtitle}</p>
                  )}
                </div>
                {onClose && (
                  <button
                    onClick={onClose}
                    className={`rounded-lg p-1.5 transition-colors ${
                      dark
                        ? 'text-white/50 hover:bg-white/10 hover:text-white'
                        : 'text-black/40 hover:bg-black/5 hover:text-black'
                    }`}
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>
            )}
            <div className="p-6 max-h-[82vh] overflow-y-auto">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
