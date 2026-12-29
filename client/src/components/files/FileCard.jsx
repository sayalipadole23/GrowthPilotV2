import { useState, useRef, useEffect } from 'react';
import {
  Image as ImageIcon,
  FileText,
  Palette,
  Archive,
  Music,
  Link2,
  ExternalLink,
  MoreVertical,
  Eye,
  Download,
  Edit3,
  FolderInput,
  Copy,
  Trash2,
  Play,
} from 'lucide-react';
import { formatBytes, formatLocalDate, getFileBadgeStyle, getStatusBadgeStyle } from '../../utils/format';

export default function FileCard({
  file,
  canEdit = false,
  canDelete = false,
  onPreview,
  onEdit,
  onMove,
  onCopy,
  onDelete,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const badge = getFileBadgeStyle(file.category);

  useEffect(() => {
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const streamUrl = `/api/files/${file._id}/stream`;
  const downloadUrl = `/api/files/${file._id}/download`;
  const isLink = file.category === 'link' || file.storageProvider === 'external';

  const renderThumb = () => {
    if (isLink) {
      return (
        <div className="w-full h-full bg-gradient-to-br from-[#101010] via-[#1C1C1C] to-indigo-950 flex flex-col items-center justify-center gap-2 px-4 text-center">
          <div className="w-13 h-13 p-3.5 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 flex items-center justify-center">
            <Link2 className="w-6 h-6" />
          </div>
          <span className="text-[11px] font-bold text-white/85 truncate max-w-full">
            {file.linkDomain || 'External Link'}
          </span>
        </div>
      );
    }
    if (file.category === 'audio') {
      return (
        <div className="w-full h-full bg-gradient-to-br from-[#101010] via-[#1C1C1C] to-[#3A1727] flex flex-col items-center justify-center gap-2">
          <div className="w-14 h-14 rounded-2xl bg-pink-500/20 border border-pink-400/30 text-pink-300 flex items-center justify-center">
            <Music className="w-7 h-7" />
          </div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-white/70">
            {file.extension?.replace('.', '') || 'AUDIO'}
          </span>
        </div>
      );
    }
    if (file.category === 'image') {
      return (
        <img
          src={streamUrl}
          alt={file.name}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
      );
    }
    if (file.category === 'video') {
      return (
        <div className="relative w-full h-full bg-[#101010] flex items-center justify-center overflow-hidden">
          <video
            src={`${streamUrl}#t=0.5`}
            preload="metadata"
            muted
            className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20 flex items-center justify-center">
            <div className="w-12 h-12 rounded-full bg-[#FF6B00]/95 text-white flex items-center justify-center shadow-orange group-hover:scale-110 transition-transform">
              <Play className="w-5 h-5 fill-white ml-0.5" />
            </div>
          </div>
        </div>
      );
    }

    const Icon =
      file.category === 'design'
        ? Palette
        : file.category === 'archive'
        ? Archive
        : file.category === 'document'
        ? FileText
        : ImageIcon;

    return (
      <div className="w-full h-full bg-gradient-to-br from-[#F7F7F7] to-[#ECECEC] flex flex-col items-center justify-center gap-2">
        <div className={`w-14 h-14 rounded-2xl border ${badge.bg} ${badge.text} ${badge.border} flex items-center justify-center`}>
          <Icon className="w-7 h-7" />
        </div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-black/45">
          {file.extension?.replace('.', '') || file.category}
        </span>
      </div>
    );
  };

  return (
    <div className="group gp-card overflow-visible flex flex-col hover:shadow-card-hover hover:-translate-y-0.5">
      {/* Preview Area */}
      <button
        type="button"
        onClick={() => onPreview?.(file)}
        className="relative h-40 w-full overflow-hidden rounded-t-2xl text-left bg-[#101010]"
      >
        {renderThumb()}
        <span
          className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border backdrop-blur-sm ${badge.bg} ${badge.text} ${badge.border}`}
        >
          {badge.label}
        </span>
        {file.status && (
          <span
            className={`absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border backdrop-blur-sm ${getStatusBadgeStyle(file.status)}`}
          >
            {file.status}
          </span>
        )}
      </button>

      {/* Info */}
      <div className="p-3.5 flex flex-col flex-1">
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onPreview?.(file)}
            className="text-sm font-bold text-[#101010] hover:text-[#FF6B00] transition-colors truncate text-left flex-1"
            title={file.name}
          >
            {file.name}
          </button>
          <div className="relative shrink-0" ref={menuRef}>
            <button
              onClick={() => setMenuOpen((o) => !o)}
              className="p-1 rounded-lg text-black/45 hover:bg-black/5 hover:text-black transition-colors"
              aria-label="File actions"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-1 w-44 rounded-xl bg-white border border-black/10 shadow-xl py-1.5 z-30 text-xs font-semibold">
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onPreview?.(file);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 hover:bg-[#FFF3E8] text-[#101010]"
                >
                  <Eye className="w-3.5 h-3.5 text-[#FF6B00]" /> {isLink ? 'View Details' : 'Preview'}
                </button>
                {isLink ? (
                  <a
                    href={file.externalUrl || streamUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMenuOpen(false)}
                    className="w-full flex items-center gap-2 px-3 py-2 hover:bg-[#FFF3E8] text-[#101010]"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-indigo-600" /> Open Link
                  </a>
                ) : (
                  <a
                    href={downloadUrl}
                    onClick={() => setMenuOpen(false)}
                    className="w-full flex items-center gap-2 px-3 py-2 hover:bg-[#FFF3E8] text-[#101010]"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-600" /> Download
                  </a>
                )}
                {canEdit && (
                  <>
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        onEdit?.(file);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 hover:bg-[#FFF3E8] text-[#101010]"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-sky-600" /> Edit / Rename
                    </button>
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        onMove?.(file);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 hover:bg-[#FFF3E8] text-[#101010]"
                    >
                      <FolderInput className="w-3.5 h-3.5 text-purple-600" /> Move File
                    </button>
                  </>
                )}
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onCopy?.(file);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 hover:bg-[#FFF3E8] text-[#101010]"
                >
                  <Copy className="w-3.5 h-3.5 text-black/60" /> Copy File
                </button>
                {canDelete && (
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onDelete?.(file);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 hover:bg-red-50 text-red-600 border-t border-black/[0.06] mt-1 pt-2"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between text-[11px] text-black/50">
          <span className="truncate max-w-[65%]">By {file.uploadedBy?.fullName || 'Team'}</span>
          <span className="font-semibold shrink-0">{isLink ? file.linkDomain || 'URL' : formatBytes(file.size)}</span>
        </div>
        <div className="mt-1 flex items-center justify-between text-[10px] text-black/40">
          <span>{formatLocalDate(file.createdAt)}</span>
          <span className="font-mono">{file.fileCode}</span>
        </div>

        {file.tags?.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1">
            {file.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="px-1.5 py-0.5 rounded bg-[#F7F7F7] text-[10px] font-medium text-black/60">
                #{tag}
              </span>
            ))}
          </div>
        )}

        {(canDelete || isLink) && (
          <div className="mt-auto pt-3 border-t border-black/[0.05] flex items-center justify-between gap-2">
            {isLink ? (
              <a
                href={file.externalUrl || streamUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800"
              >
                <ExternalLink className="w-3 h-3" /> Open Link
              </a>
            ) : (
              <a
                href={downloadUrl}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-black/55 hover:text-[#FF6B00]"
              >
                <Download className="w-3 h-3" /> Download
              </a>
            )}
            {canDelete && (
              <button
                type="button"
                onClick={() => onDelete?.(file)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-red-600 hover:bg-red-50 transition-colors"
                title="Delete uploaded item"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
