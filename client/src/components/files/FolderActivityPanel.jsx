import { Activity, Clock, Upload, Edit3, Trash2, FolderPlus, FolderInput } from 'lucide-react';
import { formatLocalDate, formatLocalTime } from '../../utils/format';

function ActionIcon({ action = '' }) {
  if (action.includes('UPLOAD')) return <Upload className="w-3.5 h-3.5 text-[#FF6B00]" />;
  if (action.includes('DELETE')) return <Trash2 className="w-3.5 h-3.5 text-red-500" />;
  if (action.includes('MOVE')) return <FolderInput className="w-3.5 h-3.5 text-purple-600" />;
  if (action.includes('FOLDER_CREATED')) return <FolderPlus className="w-3.5 h-3.5 text-emerald-600" />;
  return <Edit3 className="w-3.5 h-3.5 text-sky-600" />;
}

export default function FolderActivityPanel({ activities = [] }) {
  return (
    <div className="gp-card p-5 h-fit sticky top-20">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#FFF3E8] text-[#FF6B00] flex items-center justify-center">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[#101010]">Recent Activity</h4>
            <p className="text-[11px] text-black/45">Shared folder updates</p>
          </div>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
          Live
        </span>
      </div>

      {activities.length === 0 ? (
        <p className="text-xs text-black/45 text-center py-8 border border-dashed border-black/10 rounded-xl">
          Uploads, edits, renames, and deletions inside this folder will appear here automatically.
        </p>
      ) : (
        <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
          {activities.map((a, idx) => (
            <div key={a._id || idx} className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#F7F7F7] border border-black/[0.04]">
              <div className="w-7 h-7 rounded-lg bg-white border border-black/[0.07] flex items-center justify-center shrink-0 mt-0.5">
                <ActionIcon action={a.action} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-[#101010] leading-snug">
                  <strong className="font-bold">{a.fullName}</strong>{' '}
                  <span className="text-black/70">
                    {a.description?.replace(a.fullName, '').trim() || a.action}
                  </span>
                </p>
                <p className="text-[10px] text-black/45 mt-1 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {formatLocalDate(a.timestamp)} • {formatLocalTime(a.timestamp)}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
