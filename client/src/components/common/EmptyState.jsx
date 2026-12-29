export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 rounded-2xl border border-dashed border-black/15 bg-white/70">
      {Icon && (
        <div className="w-14 h-14 rounded-2xl bg-[#FFF3E8] text-[#FF6B00] flex items-center justify-center mb-4">
          <Icon className="w-7 h-7" />
        </div>
      )}
      <h4 className="text-base font-bold text-[#101010]">{title}</h4>
      {description && <p className="text-sm text-black/55 mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
