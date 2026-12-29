import { useEffect, useState } from 'react';
import { Folder } from 'lucide-react';
import Modal from '../common/Modal';
import api, { getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function MoveCopyFileModal({ file, mode = 'move', open, onClose, onDone }) {
  const [folders, setFolders] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    api
      .get('/folders?scope=accessible')
      .then(({ data }) => setFolders(data.folders || []))
      .catch(() => setFolders([]))
      .finally(() => setLoading(false));
    setSelectedId('');
  }, [open]);

  const handleConfirm = async () => {
    if (!file || !selectedId) return toast.warning('Select a destination folder.');
    setSubmitting(true);
    try {
      const endpoint = mode === 'copy' ? `/files/${file._id}/copy` : `/files/${file._id}/move`;
      const { data } = await api.post(endpoint, { targetFolderId: selectedId });
      toast.success(data.message);
      onDone?.();
      onClose();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'copy' ? 'Copy File to Folder' : 'Move File to Folder'}
      subtitle={file?.name}
      size="md"
    >
      <div className="space-y-4">
        {loading ? (
          <p className="text-sm text-black/50 py-6 text-center">Loading accessible folders...</p>
        ) : (
          <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
            {folders
              .filter((f) => mode === 'copy' || f._id !== file?.folderId)
              .map((f) => (
                <button
                  key={f._id}
                  type="button"
                  onClick={() => setSelectedId(f._id)}
                  className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                    selectedId === f._id
                      ? 'border-[#FF6B00] bg-[#FFF3E8]'
                      : 'border-black/[0.07] hover:border-[#FF6B00]/40 bg-white'
                  }`}
                >
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: f.color || '#FF6B00' }}
                  >
                    <Folder className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#101010] truncate">{f.name}</p>
                    <p className="text-[11px] text-black/50 truncate">Owner: {f.ownerId?.fullName || 'Agency'}</p>
                  </div>
                </button>
              ))}
          </div>
        )}
        <div className="flex justify-end gap-2.5 pt-2">
          <button onClick={onClose} className="btn-outline">
            Cancel
          </button>
          <button onClick={handleConfirm} disabled={!selectedId || submitting} className="btn-orange">
            {submitting ? 'Working...' : mode === 'copy' ? 'Copy Here' : 'Move Here'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
