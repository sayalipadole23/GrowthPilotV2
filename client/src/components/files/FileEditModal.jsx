import { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import api, { getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function FileEditModal({ file, open, onClose, onSaved }) {
  const [name, setName] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [clientName, setClientName] = useState('');
  const [status, setStatus] = useState('draft');
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const isLink = file?.category === 'link' || file?.storageProvider === 'external';

  useEffect(() => {
    if (file) {
      setName(file.name || '');
      setExternalUrl(file.externalUrl || '');
      setDescription(file.description || '');
      setTags((file.tags || []).join(', '));
      setClientName(file.clientName || '');
      setStatus(file.status || 'draft');
    }
  }, [file, open]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file || !name.trim()) return;
    setSaving(true);
    try {
      const { data } = await api.put(`/files/${file._id}`, {
        name: name.trim(),
        ...(isLink ? { externalUrl: externalUrl.trim() } : {}),
        description,
        tags,
        clientName,
        status,
      });
      toast.success(data.message || 'File updated!');
      onSaved?.(data.file);
      onClose();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Edit / Rename File" size="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="gp-label">{isLink ? 'Link Title' : 'File Name'}</label>
          <input required value={name} onChange={(e) => setName(e.target.value)} className="gp-input" />
        </div>
        {isLink && (
          <div>
            <label className="gp-label">Link URL</label>
            <input required value={externalUrl} onChange={(e) => setExternalUrl(e.target.value)} placeholder="https://..." className="gp-input" />
          </div>
        )}
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="gp-label">Client / Campaign</label>
            <input value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Brand name" className="gp-input" />
          </div>
          <div>
            <label className="gp-label">Workflow Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="gp-input">
              <option value="draft">Draft</option>
              <option value="in-review">In Review</option>
              <option value="approved">Approved</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>
        <div>
          <label className="gp-label">Tags (comma separated)</label>
          <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="reel, diwali, final" className="gp-input" />
        </div>
        <div>
          <label className="gp-label">Description</label>
          <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="gp-input resize-none" />
        </div>
        <div className="flex justify-end gap-2.5 pt-2">
          <button type="button" onClick={onClose} className="btn-outline">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-orange">
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
