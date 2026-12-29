import { useRef, useState } from 'react';
import { Camera, Save, Calendar, Shield, Hash, Clock } from 'lucide-react';
import api, { getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Avatar from '../../components/common/Avatar';
import { formatBytes, formatLocalDateTime } from '../../utils/format';

export default function ProfilePage() {
  const { user, updateUser, isSuperadmin } = useAuth();
  const toast = useToast();
  const fileRef = useRef(null);

  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    username: user?.username || '',
    email: user?.email || '',
    department: user?.department || '',
    designation: user?.designation || '',
  });
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const set = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/users/profile', form);
      updateUser(data.user);
      toast.success('Profile updated successfully!');
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('avatar', file);
    setUploadingAvatar(true);
    try {
      const { data } = await api.post('/users/avatar', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      updateUser(data.user);
      toast.success('Profile picture updated!');
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#101010]">My Profile</h1>
        <p className="text-sm text-black/55 mt-0.5">Manage your individual GROWTHPILOT identity and contact details.</p>
      </div>

      {/* Identity Header Card */}
      <div className="gp-card p-6 bg-[#101010] text-white border-white/10 hero-grid-bg">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="relative w-fit">
            <Avatar name={user?.fullName} src={user?.avatarUrl} size="xl" ring />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploadingAvatar}
              className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#FF6B00] text-white flex items-center justify-center border-2 border-[#101010] hover:bg-[#FF8C32] transition-colors"
              title="Upload profile picture"
            >
              <Camera className="w-4 h-4" />
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-2xl font-extrabold">{user?.fullName}</h2>
            <p className="text-sm text-white/65">@{user?.username} • {user?.email}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FF6B00]/20 text-[#FF8C32] text-xs font-bold">
                <Shield className="w-3 h-3" /> {isSuperadmin ? 'Superadmin' : 'Admin (Team Member)'}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 text-white/80 text-xs font-mono">
                <Hash className="w-3 h-3" /> {user?.userCode}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Form */}
      <form onSubmit={handleSave} className="gp-card p-6 space-y-4">
        <h3 className="text-base font-bold text-[#101010] border-b border-black/[0.06] pb-3">Account Information</h3>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="gp-label">Full Name</label>
            <input required value={form.fullName} onChange={set('fullName')} className="gp-input" />
          </div>
          <div>
            <label className="gp-label">Username</label>
            <input required value={form.username} onChange={set('username')} className="gp-input" />
          </div>
          <div>
            <label className="gp-label">Email Address</label>
            <input required type="email" value={form.email} onChange={set('email')} className="gp-input" />
          </div>
          <div>
            <label className="gp-label">Role</label>
            <div className="gp-input bg-[#F7F7F7] font-semibold text-black/65">
              {isSuperadmin ? 'Superadmin' : 'Admin (Team Member)'}
            </div>
          </div>
          <div>
            <label className="gp-label">Designation</label>
            <input value={form.designation} onChange={set('designation')} className="gp-input" />
          </div>
          <div>
            <label className="gp-label">Storage Used</label>
            <div className="gp-input bg-[#F7F7F7] font-semibold text-black/65">
              {formatBytes(user?.storageUsedBytes || 0)}
            </div>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 pt-2 text-xs text-black/55">
          <div className="flex items-center gap-2 rounded-xl bg-[#F7F7F7] px-3.5 py-2.5">
            <Calendar className="w-4 h-4 text-[#FF6B00]" />
            Account created: <strong>{formatLocalDateTime(user?.createdAt)}</strong>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-[#F7F7F7] px-3.5 py-2.5">
            <Clock className="w-4 h-4 text-[#FF6B00]" />
            Last login: <strong>{formatLocalDateTime(user?.lastLoginAt)}</strong>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button type="submit" disabled={saving} className="btn-orange">
            <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
