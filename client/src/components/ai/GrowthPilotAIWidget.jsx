import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles, X } from 'lucide-react';
import ChatInterface from './ChatInterface';

export default function GrowthPilotAIWidget({ open, setOpen }) {
  return (
    <div className="fixed bottom-5 right-5 z-[60] flex flex-col items-end gap-3">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.94 }}
            transition={{ duration: 0.22 }}
            className="w-[92vw] max-w-[390px]"
          >
            <ChatInterface compact />
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setOpen((o) => !o)}
        className="w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-orange border border-white/20"
        style={{ background: 'linear-gradient(135deg, #FF8C32 0%, #FF6B00 55%, #101010 100%)' }}
        title="GrowthPilot AI Assistant"
        aria-label="Toggle GrowthPilot AI Assistant"
      >
        {open ? <X className="w-6 h-6" /> : <Sparkles className="w-6 h-6" />}
      </motion.button>
    </div>
  );
}
