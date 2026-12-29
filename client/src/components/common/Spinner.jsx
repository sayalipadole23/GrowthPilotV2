export default function Spinner({ label = 'Loading...', fullScreen = false }) {
  const inner = (
    <div className="flex flex-col items-center justify-center gap-3 py-10">
      <div className="relative w-10 h-10">
        <div className="absolute inset-0 rounded-full border-4 border-[#FF6B00]/15" />
        <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-[#FF6B00] animate-spin" />
      </div>
      {label && <span className="text-xs font-semibold tracking-wide text-black/50 uppercase">{label}</span>}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[#F7F7F7]">
        {inner}
      </div>
    );
  }
  return inner;
}
