import { useEffect, useState } from 'react';
import { UserPlus, Trash2, Shield } from 'lucide-react';
import Modal from '../common/Modal';
import Avatar from '../common/Avatar';
import api, { getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function FolderShareModal({ folder, open, onClose }) {
  const [directory, setDirectory] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [flags, setFlags] = useState({ view: true, upload: true, edit: false, delete: false, share: false });
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const loadData = async () => {
    if (!folder) return;
    setLoading(true);
    try {
      const [dirRes, permRes] = await Promise.all([
        api.get('/users/directory'),
        api.get(`/folders/${folder._id}/permissions`),
      ]);
      setDirectory(dirRes.data.members || []);
      setPermissions(permRes.data.permissions || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && folder) loadData();
  }, [open, folder]);

  const grant = async () => {
    if (!selectedUserId) return toast.warning('Select a team member.');
    try {
      const { data } = await api.post(`/folders/${folder._id}/permissions`, {
        userId: selectedUserId,
        permissions: flags,
      });
      toast.success(data.message);
      setSelectedUserId('');
      loadData();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const revoke = async (userId) => {
    try {
      await api.delete(`/folders/${folder._id}/permissions/${userId}`);
      toast.success('Access revoked.');
      loadData();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Share "${folder?.name || 'Folder'}"`}
      subtitle="Control exactly which team members can view, upload, edit, or delete inside this folder"
      size="lg"
    >
      <div className="space-y-5">
        <div className="rounded-2xl bg-[#F7F7F7] border border-black/[0.06] p-4 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-black/55">Add / Update Team Member</p>
          <select value={selectedUserId} onChange={(e) => setSelectedUserId(e.target.value)} className="gp-input">
            <option value="">Choose a team member...</option>
            {directory.map((m) => (
              <option key={m._id} value={m._id}>
                {m.fullName} (@{m.username}) — {m.department}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap gap-3 pt-1">
            {[
              { key: 'view', label: 'View', locked: true },
              { key: 'upload', label: 'Upload' },
              { key: 'edit', label: 'Edit / Rename' },
              { key: 'delete', label: 'Delete' },
              { key: 'share', label: 'Share' },
            ].map((p) => (
              <label key={p.key} className="inline-flex items-center gap-1.5 text-xs font-semibold text-black/75 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={p.locked}
                  checked={flags[p.key]}
                  onChange={(e) => setFlags((prev) => ({ ...prev, [p.key]: e.target.checked }))}
                  className="rounded text-[#FF6B00] focus:ring-[#FF6B00]"
                />
                {p.label}
              </label>
            ))}
          </div>

          <button onClick={grant} className="btn-orange text-xs py-2 px-4">
            <UserPlus className="w-4 h-4" /> Grant Access
          </button>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-black/50 mb-2.5 flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-[#FF6B00]" /> People With Access ({permissions.length})
          </p>
          {loading ? (
            <p className="text-xs text-black/45 py-4 text-center">Loading permissions...</p>
          ) : permissions.length === 0 ? (
            <p className="text-xs text-black/45 py-5 text-center border border-dashed border-black/15 rounded-xl">
              This folder is private. Only the owner and Superadmin can access it.
            </p>
          ) : (
            <div className="divide-y divide-black/[0.06] rounded-xl border border-black/[0.07] overflow-hidden">
              {permissions.map((perm) => (
                <div key={perm._id} className="flex items-center justify-between gap-3 px-4 py-3 bg-white">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={perm.userId?.fullName} src={perm.userId?.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#101010] truncate">{perm.userId?.fullName}</p>
                      <p className="text-[11px] text-black/50 truncate">
                        @{perm.userId?.username} •{' '}
                        {Object.entries(perm.permissions || {})
                          .filter(([, v]) => v)
                          .map(([k]) => k)
                          .join(', ')}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => revoke(perm.userId?._id)}
                    className="p-2 rounded-lg text-red-500 hover:bg-red-50 transition-colors"
                    title="Revoke access"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
