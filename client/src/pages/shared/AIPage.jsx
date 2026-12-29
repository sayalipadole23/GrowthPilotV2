import { Sparkles, HelpCircle, ShieldCheck } from 'lucide-react';
import ChatInterface from '../../components/ai/ChatInterface';

export default function AIPage() {
  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#101010] text-[#FF8C32] text-[11px] font-bold uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5" /> Built-In Platform Guide
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#101010]">GrowthPilot AI</h1>
          <p className="text-sm text-black/55 mt-1">
            Ask step-by-step questions about folders, uploads, permissions, Monthly Projects, and troubleshooting errors.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-black/60 bg-white px-3 py-2 rounded-xl border border-black/[0.08]">
          <ShieldCheck className="w-4 h-4 text-[#FF6B00]" />
          Platform support only • Never bypasses permissions
        </div>
      </div>

      <ChatInterface />

      <div className="grid sm:grid-cols-3 gap-3 text-xs">
        {[
          { title: 'Upload Troubleshooting', desc: 'Fix format, size, and permission errors on videos and creatives.' },
          { title: 'Folder & Sharing Help', desc: 'Learn subfolder organization, renaming, moving, and team sharing.' },
          { title: 'Account & Security', desc: 'Manage passwords, active sessions, and Monthly Projects lookup.' },
        ].map((card) => (
          <div key={card.title} className="gp-card p-4 flex items-start gap-2.5">
            <HelpCircle className="w-4 h-4 text-[#FF6B00] shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[#101010]">{card.title}</p>
              <p className="text-black/55 mt-0.5">{card.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
