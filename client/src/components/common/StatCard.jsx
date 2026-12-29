import { motion } from 'framer-motion';

export default function StatCard({ label, value, hint, icon: Icon, accent = 'orange', dark = false, index = 0 }) {
  const iconBg = dark
    ? 'bg-white/10 text-[#FF8C32]'
    : accent === 'black'
    ? 'bg-[#101010] text-white'
    : accent === 'soft'
    ? 'bg-[#FFF3E8] text-[#FF6B00]'
    : 'text-white shadow-orange';

  const iconStyle =
    !dark && accent === 'orange'
      ? { background: 'linear-gradient(135deg, #FF8C32 0%, #FF6B00 60%, #E85D04 100%)' }
      : undefined;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      whileHover={{ y: -2 }}
      className={`rounded-2xl p-5 border transition-all duration-200 ${
        dark
          ? 'bg-[#101010] text-white border-white/10 shadow-glass'
          : 'bg-white text-[#101010] border-black/[0.06] shadow-card hover:shadow-card-hover'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={`text-xs font-semibold uppercase tracking-wide ${dark ? 'text-white/55' : 'text-black/50'}`}>
            {label}
          </p>
          <p className="text-3xl font-extrabold tracking-tight mt-2">{value}</p>
          {hint && (
            <p className={`text-xs mt-1.5 font-medium ${dark ? 'text-[#FF8C32]' : 'text-black/50'}`}>{hint}</p>
          )}
        </div>
        {Icon && (
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}
            style={iconStyle}
          >
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </motion.div>
  );
}
