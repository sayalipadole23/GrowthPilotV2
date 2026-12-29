import { useRef, useState } from 'react';
import { UploadCloud, X, File as FileIcon, CheckCircle2, Link2 } from 'lucide-react';
import api, { getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { formatBytes } from '../../utils/format';

export default function UploadDropzone({ folderId, onUploaded, compact = false, initialTab = 'files' }) {
  const [tab, setTab] = useState(initialTab);
  const [dragging, setDragging] = useState(false);
  const [queue, setQueue] = useState([]);
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [clientName, setClientName] = useState('');
  const [status, setStatus] = useState('draft');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  // Link fields
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [savingLink, setSavingLink] = useState(false);

  const inputRef = useRef(null);
  const toast = useToast();

  const addFiles = (fileList) => {
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;
    setQueue((prev) => [...prev, ...incoming].slice(0, 20));
  };

  const removeAt = (idx) => {
    setQueue((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpload = async () => {
    if (!queue.length || uploading) return;
    const formData = new FormData();
    formData.append('folderId', folderId);
    if (description.trim()) formData.append('description', description.trim());
    if (tags.trim()) formData.append('tags', tags.trim());
    if (clientName.trim()) formData.append('clientName', clientName.trim());
    formData.append('status', status);
    queue.forEach((f) => formData.append('files', f));

    setUploading(true);
    setProgress(0);
    try {
      const { data } = await api.post('/files/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) {
            setProgress(Math.round((evt.loaded * 100) / evt.total));
          }
        },
      });
      toast.success(data.message || 'Files uploaded successfully!');
      setQueue([]);
      setDescription('');
      setTags('');
      setClientName('');
      setProgress(100);
      onUploaded?.(data.files || []);
    } catch (err) {
      toast.error(getApiError(err, 'Upload failed. Check file type, size, and folder permission.'));
    } finally {
      setUploading(false);
      setTimeout(() => setProgress(0), 1200);
    }
  };

  const handleAddLink = async (e) => {
    e.preventDefault();
    if (!linkTitle.trim() || !linkUrl.trim() || savingLink) {
      return toast.warning('Please enter both a link title and URL.');
    }
    setSavingLink(true);
    try {
      const { data } = await api.post('/files/link', {
        folderId,
        title: linkTitle.trim(),
        url: linkUrl.trim(),
        description: description.trim(),
        clientName: clientName.trim(),
        tags: tags.trim(),
        status,
      });
      toast.success(data.message || 'Link saved!');
      setLinkTitle('');
      setLinkUrl('');
      setDescription('');
      setTags('');
      setClientName('');
      onUploaded?.(data.file ? [data.file] : []);
    } catch (err) {
      toast.error(getApiError(err, 'Could not save link. Please check the URL.'));
    } finally {
      setSavingLink(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Mode Switcher */}
      <div className="inline-flex rounded-xl bg-white border border-black/10 p-1 shadow-sm">
        <button
          type="button"
          onClick={() => setTab('files')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
            tab === 'files' ? 'bg-[#101010] text-white shadow' : 'text-black/60 hover:text-black'
          }`}
        >
          <UploadCloud className="w-3.5 h-3.5 text-[#FF8C32]" /> Upload Files (PDF, JPG, MP3, MP4...)
        </button>
        <button
          type="button"
          onClick={() => setTab('link')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
            tab === 'link' ? 'bg-[#101010] text-white shadow' : 'text-black/60 hover:text-black'
          }`}
        >
          <Link2 className="w-3.5 h-3.5 text-[#FF8C32]" /> Add Link (Drive, Canva, Figma, YouTube...)
        </button>
      </div>

      {tab === 'link' ? (
        <form onSubmit={handleAddLink} className="gp-card p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Link2 className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-[#101010]">Save a Work Link in This Folder</h4>
              <p className="text-xs text-black/50">Google Drive, Canva, Figma, YouTube, Instagram, Notion, Docs, or any web URL</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="gp-label">Link Title</label>
              <input
                required
                value={linkTitle}
                onChange={(e) => setLinkTitle(e.target.value)}
                placeholder="e.g. Diwali Reel Canva Design"
                className="gp-input py-2 text-xs"
                disabled={savingLink}
              />
            </div>
            <div>
              <label className="gp-label">URL / Link</label>
              <input
                required
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://drive.google.com/... or canva.com/..."
                className="gp-input py-2 text-xs"
                disabled={savingLink}
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Client / Campaign (optional)"
              className="gp-input py-2 text-xs"
              disabled={savingLink}
            />
            <input
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="Tags: canva, drive, reel"
              className="gp-input py-2 text-xs"
              disabled={savingLink}
            />
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short note (optional)"
              className="gp-input py-2 text-xs"
              disabled={savingLink}
            />
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="gp-input py-2 text-xs"
              disabled={savingLink}
            >
              <option value="draft">Status: Draft</option>
              <option value="in-review">Status: In Review</option>
              <option value="approved">Status: Approved</option>
              <option value="published">Status: Published</option>
            </select>
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={savingLink} className="btn-orange">
              <Link2 className="w-4 h-4" /> {savingLink ? 'Saving Link...' : 'Save Link to Folder'}
            </button>
          </div>
        </form>
      ) : (
        <>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              addFiles(e.dataTransfer.files);
            }}
            onClick={() => inputRef.current?.click()}
            className={`cursor-pointer rounded-2xl border-2 border-dashed transition-all duration-200 flex flex-col items-center justify-center text-center ${
              compact ? 'px-5 py-6' : 'px-6 py-10'
            } ${
              dragging
                ? 'border-[#FF6B00] bg-[#FFF3E8] scale-[1.01]'
                : 'border-black/15 bg-white hover:border-[#FF6B00]/60 hover:bg-[#FFF3E8]/30'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <div className="w-12 h-12 rounded-2xl bg-[#FFF3E8] text-[#FF6B00] flex items-center justify-center mb-3">
              <UploadCloud className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-[#101010]">
              Drag & drop any work files here — PDF, JPG, PNG, MP3, MP4, PSD, ZIP, DOCX & more
            </p>
            <p className="text-xs text-black/50 mt-1">
              or click to browse • Videos, Audio (MP3/WAV/M4A), Images, Documents, Design files & Archives (up to 20 files at once)
            </p>
          </div>

          {queue.length > 0 && (
            <div className="gp-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-[#101010]">
                  Ready to Upload ({queue.length} file{queue.length > 1 ? 's' : ''})
                </h4>
                <button onClick={() => setQueue([])} disabled={uploading} className="text-xs font-semibold text-red-600 hover:underline">
                  Clear All
                </button>
              </div>

              <div className="max-h-40 overflow-y-auto divide-y divide-black/[0.05] rounded-xl border border-black/[0.07]">
                {queue.map((f, idx) => (
                  <div key={`${f.name}-${idx}`} className="flex items-center gap-3 px-3 py-2 text-xs">
                    <FileIcon className="w-4 h-4 text-[#FF6B00] shrink-0" />
                    <span className="font-semibold text-[#101010] truncate flex-1">{f.name}</span>
                    <span className="text-black/45 shrink-0">{formatBytes(f.size)}</span>
                    {!uploading && (
                      <button onClick={() => removeAt(idx)} className="text-black/40 hover:text-red-500">
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Client / Campaign (optional)"
                  className="gp-input py-2 text-xs"
                  disabled={uploading}
                />
                <input
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="Tags: reel, mp3, pdf"
                  className="gp-input py-2 text-xs"
                  disabled={uploading}
                />
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short description (optional)"
                  className="gp-input py-2 text-xs"
                  disabled={uploading}
                />
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="gp-input py-2 text-xs"
                  disabled={uploading}
                >
                  <option value="draft">Status: Draft</option>
                  <option value="in-review">Status: In Review</option>
                  <option value="approved">Status: Approved</option>
                  <option value="published">Status: Published</option>
                </select>
              </div>

              {uploading && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[#FF6B00]">Uploading to GROWTHPILOT...</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-black/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{
                        width: `${progress}%`,
                        background: 'linear-gradient(90deg, #FF8C32 0%, #FF6B00 100%)',
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <button onClick={handleUpload} disabled={uploading} className="btn-orange">
                  {progress === 100 && !uploading ? <CheckCircle2 className="w-4 h-4" /> : <UploadCloud className="w-4 h-4" />}
                  {uploading ? `Uploading ${progress}%...` : `Upload ${queue.length} File${queue.length > 1 ? 's' : ''}`}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
