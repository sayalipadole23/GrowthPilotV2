import { useEffect, useState } from 'react';
import { Lock, Bell, MonitorSmartphone, LogOut, ShieldCheck, KeyRound } from 'lucide-react';
import api, { getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatLocalDateTime } from '../../utils/format';

export default function SettingsPage() {
  const { user, updateUser, isSuperadmin } = useAuth();
  const toast = useToast();

  // Password state
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [savingPw, setSavingPw] = useState(false);

  // Notification prefs
  const [prefs, setPrefs] = useState({
    fileUploads: user?.notificationPreferences?.fileUploads ?? true,
    fileEdits: user?.notificationPreferences?.fileEdits ?? true,
    fileDeletes: user?.notificationPreferences?.fileDeletes ?? true,
    folderShares: user?.notificationPreferences?.folderShares ?? true,
    securityAlerts: user?.notificationPreferences?.securityAlerts ?? true,
  });
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Active sessions
  const [sessions, setSessions] = useState([]);

  // Superadmin onboarding credentials config
  const [onboard, setOnboard] = useState({ tempUsername: 'team.onboard', tempPassword: '', enabled: true, maxActivations: 500 });
  const [onboardStats, setOnboardStats] = useState(null);

  const loadSessions = async () => {
    try {
      const { data } = await api.get('/sessions');
      setSessions(data.sessions || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadSessions();
    if (isSuperadmin) {
      api
        .get('/users/onboarding/config')
        .then(({ data }) => {
          if (data.config) {
            setOnboardStats(data.config);
            setOnboard((prev) => ({
              ...prev,
              tempUsername: data.config.tempUsername || 'team.onboard',
              enabled: data.config.enabled,
              maxActivations: data.config.maxActivations || 500,
            }));
          }
        })
        .catch(() => {});
    }
  }, [isSuperadmin]);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (pw.newPassword.length < 8) return toast.warning('New password must be at least 8 characters.');
    if (pw.newPassword !== pw.confirmPassword) return toast.warning('New passwords do not match.');
    setSavingPw(true);
    try {
      const { data } = await api.post('/auth/change-password', {
        currentPassword: pw.currentPassword,
        newPassword: pw.newPassword,
      });
      toast.success(data.message);
      setPw({ currentPassword: '', newPassword: '', confirmPassword: '' });
      loadSessions();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSavingPw(false);
    }
  };

  const handleSavePrefs = async () => {
    setSavingPrefs(true);
    try {
      const { data } = await api.put('/users/profile', { notificationPreferences: prefs });
      updateUser(data.user);
      toast.success('Notification preferences saved!');
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSavingPrefs(false);
    }
  };

  const revokeSession = async (id) => {
    try {
      await api.delete(`/sessions/${id}`);
      toast.success('Device session revoked.');
      loadSessions();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const revokeAllOther = async () => {
    try {
      const { data } = await api.post('/sessions/revoke-all', { includeCurrent: false });
      toast.success(data.message);
      loadSessions();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const saveOnboarding = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.put('/users/onboarding/config', onboard);
      setOnboardStats(data.config);
      setOnboard((prev) => ({ ...prev, tempPassword: '' }));
      toast.success('Temporary team onboarding credentials updated!');
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#101010]">Settings</h1>
        <p className="text-sm text-black/55 mt-0.5">Security, password, notifications, and active device sessions.</p>
      </div>

      {/* Change Password */}
      <form onSubmit={handlePasswordChange} className="gp-card p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-black/[0.06] pb-3">
          <Lock className="w-5 h-5 text-[#FF6B00]" />
          <h3 className="text-base font-bold text-[#101010]">Change Password</h3>
        </div>
        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="gp-label">Current Password</label>
            <input required type="password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} className="gp-input" />
          </div>
          <div>
            <label className="gp-label">New Password</label>
            <input required type="password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} className="gp-input" />
          </div>
          <div>
            <label className="gp-label">Confirm New Password</label>
            <input required type="password" value={pw.confirmPassword} onChange={(e) => setPw({ ...pw, confirmPassword: e.target.value })} className="gp-input" />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={savingPw} className="btn-orange">
            {savingPw ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>

      {/* Notification Preferences */}
      <div className="gp-card p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-black/[0.06] pb-3">
          <Bell className="w-5 h-5 text-[#FF6B00]" />
          <h3 className="text-base font-bold text-[#101010]">Notification Preferences</h3>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          {[
            { key: 'fileUploads', label: 'File Uploads', desc: 'Alert when new media is uploaded in accessible folders' },
            { key: 'fileEdits', label: 'Edits, Renames & Moves', desc: 'Alert when someone modifies a shared project' },
            { key: 'fileDeletes', label: 'Deletions', desc: 'Alert when a shared file or folder is deleted' },
            { key: 'folderShares', label: 'Folder Sharing', desc: 'Alert when a teammate shares a folder with you' },
            { key: 'securityAlerts', label: 'Account & Security Alerts', desc: 'Important login and permission updates' },
          ].map((item) => (
            <label key={item.key} className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F7F7F7] cursor-pointer">
              <input
                type="checkbox"
                checked={prefs[item.key]}
                onChange={(e) => setPrefs((p) => ({ ...p, [item.key]: e.target.checked }))}
                className="mt-1 rounded text-[#FF6B00] focus:ring-[#FF6B00]"
              />
              <div>
                <p className="text-sm font-bold text-[#101010]">{item.label}</p>
                <p className="text-xs text-black/55">{item.desc}</p>
              </div>
            </label>
          ))}
        </div>
        <div className="flex justify-end">
          <button onClick={handleSavePrefs} disabled={savingPrefs} className="btn-dark">
            {savingPrefs ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </div>

      {/* Active Sessions */}
      <div className="gp-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-black/[0.06] pb-3">
          <div className="flex items-center gap-2">
            <MonitorSmartphone className="w-5 h-5 text-[#FF6B00]" />
            <h3 className="text-base font-bold text-[#101010]">Active Device Sessions ({sessions.length})</h3>
          </div>
          <button onClick={revokeAllOther} className="btn-outline text-xs py-2 text-red-600 border-red-200 hover:border-red-400 hover:text-red-700">
            <LogOut className="w-3.5 h-3.5" /> Logout From Other Devices
          </button>
        </div>
        <div className="space-y-2.5">
          {sessions.map((s) => (
            <div key={s._id} className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F7F7F7] border border-black/[0.05]">
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#101010] flex items-center gap-2">
                  {s.browser} on {s.os}
                  {s.isCurrent && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      This Device
                    </span>
                  )}
                </p>
                <p className="text-xs text-black/50 mt-0.5">
                  {s.device} • Last active: {formatLocalDateTime(s.lastActiveAt)}
                </p>
              </div>
              {!s.isCurrent && (
                <button onClick={() => revokeSession(s._id)} className="text-xs font-bold text-red-600 hover:underline shrink-0">
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Superadmin-ONLY Onboarding Credential Controls */}
      {isSuperadmin && (
        <form onSubmit={saveOnboarding} className="gp-card p-6 bg-[#101010] text-white border-white/10 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-[#FF8C32]" />
              <div>
                <h3 className="text-base font-bold">Superadmin: Team Onboarding Credentials</h3>
                <p className="text-xs text-white/55">Temporary username & password that redirects new hires to individual account activation</p>
              </div>
            </div>
            <ShieldCheck className="w-5 h-5 text-[#FF6B00] shrink-0" />
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-semibold uppercase text-white/60 mb-1.5 block">Temp Username</label>
              <input value={onboard.tempUsername} onChange={(e) => setOnboard({ ...onboard, tempUsername: e.target.value })} className="gp-input-dark" />
            </div>
            <div>
              <label className="text-xs font-semibold uppercase text-white/60 mb-1.5 block">New Temp Password</label>
              <input type="password" value={onboard.tempPassword} onChange={(e) => setOnboard({ ...onboard, tempPassword: e.target.value })} placeholder="Leave blank to keep" className="gp-input-dark" />
            </div>
            <div>
              <label className="text-xs font-semibold uppercase text-white/60 mb-1.5 block">Max Activations</label>
              <input type="number" value={onboard.maxActivations} onChange={(e) => setOnboard({ ...onboard, maxActivations: Number(e.target.value) })} className="gp-input-dark" />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-white/80 cursor-pointer">
              <input type="checkbox" checked={onboard.enabled} onChange={(e) => setOnboard({ ...onboard, enabled: e.target.checked })} className="rounded text-[#FF6B00]" />
              Enable first-time onboarding credentials
              {onboardStats && <span className="text-white/45 ml-2">({onboardStats.activationCount} activated so far)</span>}
            </label>
            <button type="submit" className="btn-orange text-xs">
              Save Onboarding Config
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
