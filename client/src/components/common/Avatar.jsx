import { getInitials } from '../../utils/format';

export default function Avatar({ name = 'User', src = '', size = 'md', ring = false }) {
  const sizes = {
    xs: 'w-6 h-6 text-[10px]',
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-14 h-14 text-lg',
    xl: 'w-20 h-20 text-2xl',
  };
  const cls = sizes[size] || sizes.md;

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={`${cls} rounded-full object-cover shrink-0 ${ring ? 'ring-2 ring-[#FF6B00] ring-offset-2 ring-offset-white' : 'border border-black/10'}`}
      />
    );
  }

  return (
    <div
      className={`${cls} rounded-full flex items-center justify-center font-bold text-white shrink-0 select-none ${ring ? 'ring-2 ring-[#FF6B00] ring-offset-2 ring-offset-white' : ''}`}
      style={{ background: 'linear-gradient(135deg, #FF8C32 0%, #FF6B00 60%, #1C1C1C 100%)' }}
      title={name}
    >
      {getInitials(name)}
    </div>
  );
}
