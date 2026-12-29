import { useEffect, useState } from 'react';
import { Lock, Users, FolderOpen } from 'lucide-react';
import Modal from '../common/Modal';
import api, { getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';

const COLORS = ['#FF6B00', '#E85D04', '#FF8C32', '#101010', '#1C1C1C', '#2563EB', '#7C3AED', '#059669'];

export default function CreateFolderModal({
  open,
  onClose,
  parentId = null,
  parentFolderName = '',
  defaultLocation = null,
  editFolder = null,
  onSaved,
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#FF6B00');
  const [category, setCategory] = useState('general');
  const [location, setLocation] = useState('personal');
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (editFolder) {
      setName(editFolder.name || '');
      setDescription(editFolder.description || '');
      setColor(editFolder.color || '#FF6B00');
      setCategory(editFolder.category || 'general');
    } else {
      setName('');
      setDescription('');
      setColor('#FF6B00');
      setCategory(defaultLocation === 'shared' ? 'shared' : 'general');
      setLocation(defaultLocation || (parentId ? 'current' : 'personal'));
    }
  }, [editFolder, open, parentId, defaultLocation]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return toast.warning('Please enter a folder name.');
    setSaving(true);
    try {
      if (editFolder) {
        const { data } = await api.put(`/folders/${editFolder._id}`, { name: name.trim(), description, color, category });
        toast.success('Folder updated!');
        onSaved?.(data.folder, { isEdit: true, location });
      } else {
        const { data } = await api.post('/folders', {
          name: name.trim(),
          description,
          color,
          category,
          parentId: location === 'current' ? parentId : null,
          location,
        });
        toast.success(`Folder "${data.folder.name}" created!`);
        onSaved?.(data.folder, { isEdit: false, location });
      }
      onClose();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const locationOptions = [
    ...(parentId
      ? [
          {
            id: 'current',
            label: parentFolderName ? `Inside "${parentFolderName}"` : 'Current Folder',
            desc: 'Create as a subfolder right here',
            icon: FolderOpen,
          },
        ]
      : []),
    {
      id: 'personal',
      label: 'My Personal Folder',
      desc: 'Private — only you (and people you share with)',
      icon: Lock,
    },
    {
      id: 'shared',
      label: 'Shared Team Folder',
      desc: 'Visible to the whole team in Shared Projects',
      icon: Users,
    },
  ];

  return (
    <Modal open={open} onClose={onClose} title={editFolder ? 'Edit / Rename Folder' : 'Create New Folder'} size="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="gp-label">Folder Name</label>
          <input
            autoFocus
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Diwali Campaign 2027"
            className="gp-input"
          />
        </div>

        {!editFolder && (
          <div>
            <label className="gp-label">Folder Location & Visibility</label>
            <div className={`grid gap-2 ${locationOptions.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
              {locationOptions.map((opt) => {
                const Icon = opt.icon;
                const active = location === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLocation(opt.id)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      active
                        ? 'border-[#FF6B00] bg-[#FFF3E8] shadow-sm'
                        : 'border-black/10 bg-white hover:border-[#FF6B00]/40'
                    }`}
                  >
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center mb-1.5 ${active ? 'bg-[#FF6B00] text-white' : 'bg-[#F7F7F7] text-black/55'}`}>
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <p className="text-xs font-bold text-[#101010] leading-tight truncate">{opt.label}</p>
                    <p className="text-[10px] text-black/50 mt-0.5 leading-snug">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <label className="gp-label">Description (optional)</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What campaign or media assets live in this folder?"
            className="gp-input resize-none"
          />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="gp-label">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="gp-input">
              <option value="general">General</option>
              <option value="reels">Instagram Reels</option>
              <option value="videos">YouTube Videos</option>
              <option value="client">Client Projects</option>
              <option value="creatives">Social Media Creatives</option>
              <option value="shared">Shared Campaign</option>
            </select>
          </div>
          <div>
            <label className="gp-label">Folder Accent Color</label>
            <div className="flex items-center gap-2 pt-1.5 flex-wrap">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-7 h-7 rounded-lg transition-transform ${
                    color === c ? 'ring-2 ring-offset-2 ring-[#FF6B00] scale-110' : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2.5 pt-2">
          <button type="button" onClick={onClose} className="btn-outline">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-orange">
            {saving ? 'Saving...' : editFolder ? 'Save Changes' : 'Create Folder'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
