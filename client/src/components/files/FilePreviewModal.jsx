import { Download, Edit3, Trash2, Calendar, User, HardDrive, Tag, FileText, Building2, Music, Link2, ExternalLink } from 'lucide-react';
import Modal from '../common/Modal';
import { formatBytes, formatLocalDateTime, getStatusBadgeStyle } from '../../utils/format';

export default function FilePreviewModal({ file, open, onClose, canEdit = false, canDelete = false, onEdit, onDelete }) {
  if (!file) return null;
  const streamUrl = `/api/files/${file._id}/stream`;
  const downloadUrl = `/api/files/${file._id}/download`;
  const isLink = file.category === 'link' || file.storageProvider === 'external';

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="full"
      title={file.name}
      subtitle={`File ID: ${file.fileCode} • ${isLink ? file.linkDomain || 'External Link' : formatBytes(file.size)}`}
    >
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Media Viewer */}
        <div className="lg:col-span-8 rounded-2xl overflow-hidden bg-[#101010] border border-black/10 flex items-center justify-center min-h-[340px] max-h-[65vh]">
          {isLink ? (
            <div className="text-center text-white/80 p-10 space-y-4 max-w-lg">
              <div className="w-16 h-16 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 flex items-center justify-center mx-auto">
                <Link2 className="w-8 h-8" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-300">{file.linkDomain || 'External URL'}</p>
                <p className="text-lg font-extrabold text-white mt-1 break-words">{file.name}</p>
                <p className="text-xs text-white/55 mt-2 break-all bg-white/5 border border-white/10 rounded-xl px-3 py-2 font-mono">
                  {file.externalUrl}
                </p>
              </div>
              <a
                href={file.externalUrl || streamUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-orange inline-flex"
              >
                <ExternalLink className="w-4 h-4" /> Open Link in New Tab
              </a>
            </div>
          ) : file.category === 'audio' ? (
            <div className="w-full max-w-md p-8 text-center space-y-5">
              <div className="w-20 h-20 rounded-3xl bg-pink-500/20 border border-pink-400/30 text-pink-300 flex items-center justify-center mx-auto">
                <Music className="w-10 h-10" />
              </div>
              <div>
                <p className="text-base font-bold text-white break-words">{file.name}</p>
                <p className="text-xs text-white/50 mt-1 uppercase">{file.extension?.replace('.', '') || 'Audio'} • {formatBytes(file.size)}</p>
              </div>
              <audio src={streamUrl} controls className="w-full" />
            </div>
          ) : file.category === 'video' ? (
            <video src={streamUrl} controls autoPlay={false} className="w-full h-full max-h-[65vh] object-contain bg-black" />
          ) : file.category === 'image' ? (
            <img src={streamUrl} alt={file.name} className="max-w-full max-h-[65vh] object-contain" />
          ) : file.extension === '.pdf' ? (
            <iframe src={streamUrl} title={file.name} className="w-full h-[65vh] bg-white" />
          ) : (
            <div className="text-center text-white/75 p-10 space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-white/10 text-[#FF8C32] flex items-center justify-center mx-auto">
                <FileText className="w-8 h-8" />
              </div>
              <div>
                <p className="text-base font-bold text-white">Preview unavailable for {file.extension || 'this'} files</p>
                <p className="text-xs text-white/50 mt-1">Download the asset to open it in its native application.</p>
              </div>
              <a href={downloadUrl} className="btn-orange inline-flex">
                <Download className="w-4 h-4" /> Download File
              </a>
            </div>
          )}
        </div>

        {/* Metadata Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center gap-2">
            {isLink ? (
              <a href={file.externalUrl || streamUrl} target="_blank" rel="noopener noreferrer" className="btn-orange flex-1">
                <ExternalLink className="w-4 h-4" /> Open Link
              </a>
            ) : (
              <a href={downloadUrl} className="btn-orange flex-1">
                <Download className="w-4 h-4" /> Download
              </a>
            )}
            {canEdit && (
              <button
                onClick={() => {
                  onClose();
                  onEdit?.(file);
                }}
                className="btn-outline"
              >
                <Edit3 className="w-4 h-4" /> Edit
              </button>
            )}
            {canDelete && (
              <button
                onClick={() => {
                  onClose();
                  onDelete?.(file);
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-100 transition-colors"
                title="Delete uploaded item"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="rounded-2xl bg-[#F7F7F7] border border-black/[0.06] p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-black/50">Status</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${getStatusBadgeStyle(file.status)}`}>
                {file.status || 'draft'}
              </span>
            </div>
            <div className="flex items-center gap-2 text-black/75">
              <User className="w-4 h-4 text-[#FF6B00] shrink-0" />
              <span>
                Uploaded by <strong>{file.uploadedBy?.fullName || 'Team'}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2 text-black/75">
              <Calendar className="w-4 h-4 text-[#FF6B00] shrink-0" />
              <span>{formatLocalDateTime(file.createdAt)}</span>
            </div>
            <div className="flex items-center gap-2 text-black/75">
              <User className="w-4 h-4 text-black/45 shrink-0" />
              <span>
                Last modified by <strong>{file.lastModifiedBy?.fullName || file.uploadedBy?.fullName || 'Team'}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2 text-black/75">
              <Calendar className="w-4 h-4 text-black/45 shrink-0" />
              <span>{formatLocalDateTime(file.updatedAt)}</span>
            </div>
            <div className="flex items-center gap-2 text-black/75">
              <HardDrive className="w-4 h-4 text-black/45 shrink-0" />
              <span>
                {formatBytes(file.size)} • {file.mimeType}
              </span>
            </div>
            {file.clientName && (
              <div className="flex items-center gap-2 text-black/75">
                <Building2 className="w-4 h-4 text-black/45 shrink-0" />
                <span>Client: <strong>{file.clientName}</strong></span>
              </div>
            )}
          </div>

          {file.description && (
            <div className="rounded-2xl bg-white border border-black/[0.06] p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-black/45 mb-1.5">Description</p>
              <p className="text-sm text-black/75 leading-relaxed">{file.description}</p>
            </div>
          )}

          {file.tags?.length > 0 && (
            <div className="rounded-2xl bg-white border border-black/[0.06] p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-black/45 mb-2 flex items-center gap-1">
                <Tag className="w-3 h-3" /> Tags
              </p>
              <div className="flex flex-wrap gap-1.5">
                {file.tags.map((t) => (
                  <span key={t} className="px-2.5 py-1 rounded-full bg-[#FFF3E8] text-[#E85D04] text-xs font-semibold">
                    #{t}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
