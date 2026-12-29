export default function Logo({ size = 'md', dark = true, showWordmark = true, subtitle = '' }) {
  const dim = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-12 h-12' : 'w-9 h-9';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${dim} relative rounded-xl flex items-center justify-center shrink-0 shadow-orange`}
        style={{ background: 'linear-gradient(135deg, #FF8C32 0%, #FF6B00 55%, #E85D04 100%)' }}
      >
        <svg viewBox="0 0 32 32" className="w-[66%] h-[66%]" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path
            d="M6 22L14 14L19 19L26 9"
            stroke="#FFFFFF"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M19.5 9H26V15.5"
            stroke="#FFFFFF"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="6" cy="22" r="2.2" fill="#FFFFFF" fillOpacity="0.9" />
        </svg>
      </div>
      {showWordmark && (
        <div className="leading-none">
          <div className={`font-extrabold tracking-tight ${textSize} ${dark ? 'text-white' : 'text-[#101010]'}`}>
            GROWTH<span className="text-[#FF6B00]">PILOT</span>
          </div>
          {subtitle && (
            <div className={`text-[10px] font-semibold uppercase tracking-[0.14em] mt-1 ${dark ? 'text-white/45' : 'text-black/45'}`}>
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
