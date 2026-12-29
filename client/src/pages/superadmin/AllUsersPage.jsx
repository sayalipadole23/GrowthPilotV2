import { useEffect, useState } from 'react';
import { Users, Search, Shield, UserX, UserCheck, KeyRound } from 'lucide-react';
import api, { getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Avatar from '../../components/common/Avatar';
import Spinner from '../../components/common/Spinner';
import Modal from '../../components/common/Modal';
import { formatBytes, formatLocalDateTime } from '../../utils/format';

export default function AllUsersPage() {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [resetModal, setResetModal] = useState(null);
  const [newPassword, setNewPassword] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/users', {
        params: { search, role: roleFilter, status: statusFilter, limit: 100 },
      });
      setUsers(data.users || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [search, roleFilter, statusFilter]);

  const changeRole = async (target, nextRole) => {
    try {
      const { data } = await api.patch(`/users/${target._id}/role`, { role: nextRole });
      toast.success(data.message);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const toggleStatus = async (target) => {
    try {
      const { data } = await api.patch(`/users/${target._id}/toggle-status`);
      toast.success(data.message);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const submitResetPassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) return toast.warning('Password must be at least 8 characters.');
    try {
      const { data } = await api.post(`/users/${resetModal._id}/reset-password`, { newPassword });
      toast.success(data.message);
      setResetModal(null);
      setNewPassword('');
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#101010] text-[#FF8C32] text-[11px] font-bold uppercase tracking-wider mb-2">
            <Users className="w-3.5 h-3.5" /> Superadmin Directory
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#101010]">All Team Users</h1>
          <p className="text-sm text-black/55 mt-0.5">Manage accounts, roles, activation status, and password resets.</p>
        </div>
      </div>

      <div className="gp-card p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-black/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, username, email, or User ID..." className="gp-input pl-9 py-2 text-xs" />
        </div>
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="gp-input py-2 text-xs w-auto">
          <option value="">All Roles</option>
          <option value="superadmin">Superadmin</option>
          <option value="admin">Admin (Team Member)</option>
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="gp-input py-2 text-xs w-auto">
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Deactivated</option>
        </select>
      </div>

      {loading ? (
        <Spinner label="Loading user directory..." />
      ) : (
        <div className="gp-card overflow-x-auto">
          <table className="w-full text-sm min-w-[900px]">
            <thead className="bg-[#FAFAFA] border-b border-black/[0.06] text-[11px] uppercase tracking-wider text-black/50">
              <tr>
                <th className="text-left px-4 py-3 font-bold">Member</th>
                <th className="text-left px-4 py-3 font-bold">User ID</th>
                <th className="text-left px-4 py-3 font-bold">Role</th>
                <th className="text-left px-4 py-3 font-bold">Workspace</th>
                <th className="text-left px-4 py-3 font-bold">Last Login</th>
                <th className="text-left px-4 py-3 font-bold">Status</th>
                <th className="text-right px-4 py-3 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05]">
              {users.map((u) => {
                const isSelf = u._id === currentUser?._id;
                return (
                  <tr key={u._id} className="hover:bg-[#FFF3E8]/35 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={u.fullName} src={u.avatarUrl} size="sm" />
                        <div className="min-w-0">
                          <p className="font-bold text-[#101010] flex items-center gap-1.5">
                            {u.fullName}
                            {u.resetRequestedAt && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold uppercase">
                                Reset Req
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-black/50">@{u.username} • {u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-black/65">{u.userCode}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                          u.role === 'superadmin'
                            ? 'bg-[#101010] text-[#FF8C32]'
                            : 'bg-black/[0.06] text-black/70'
                        }`}
                      >
                        {u.role === 'superadmin' && <Shield className="w-3 h-3" />}
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-black/65">
                      {u.folderCount} folders • {u.fileCount} files ({formatBytes(u.computedStorageBytes)})
                    </td>
                    <td className="px-4 py-3 text-xs text-black/55">
                      <div>{formatLocalDateTime(u.lastLoginAt)}</div>
                      {u.lastLoginIp && <div className="font-mono text-[10px] text-black/40">{u.lastLoginIp}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          u.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'
                        }`}
                      >
                        {u.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {!isSelf && (
                          <button
                            onClick={() => changeRole(u, u.role === 'superadmin' ? 'admin' : 'superadmin')}
                            className="px-2.5 py-1.5 rounded-lg border border-black/10 bg-white text-[11px] font-bold hover:border-[#FF6B00] hover:text-[#FF6B00]"
                          >
                            {u.role === 'superadmin' ? 'Make Admin' : 'Make Superadmin'}
                          </button>
                        )}
                        <button
                          onClick={() => setResetModal(u)}
                          className="p-1.5 rounded-lg border border-black/10 bg-white hover:border-[#FF6B00] text-black/60 hover:text-[#FF6B00]"
                          title="Reset password"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                        </button>
                        {!isSelf && (
                          <button
                            onClick={() => toggleStatus(u)}
                            className={`p-1.5 rounded-lg border transition-colors ${
                              u.isActive
                                ? 'border-red-200 text-red-600 hover:bg-red-50'
                                : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50'
                            }`}
                            title={u.isActive ? 'Deactivate account' : 'Activate account'}
                          >
                            {u.isActive ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={Boolean(resetModal)} onClose={() => setResetModal(null)} title={`Reset Password for ${resetModal?.fullName}`} size="sm">
        <form onSubmit={submitResetPassword} className="space-y-4">
          <p className="text-xs text-black/60">
            Setting a temporary password will immediately sign out all active device sessions for <strong>@{resetModal?.username}</strong>.
          </p>
          <div>
            <label className="gp-label">New Temporary Password</label>
            <input required type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Min. 8 characters" className="gp-input" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setResetModal(null)} className="btn-outline">
              Cancel
            </button>
            <button type="submit" className="btn-orange">
              Reset Password
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
