import { useEffect, useState } from 'react';
import { ShieldCheck, ShieldAlert, MonitorSmartphone, Trash2, KeyRound, CheckCircle2, XCircle } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import api, { getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import StatCard from '../../components/common/StatCard';
import Avatar from '../../components/common/Avatar';
import Spinner from '../../components/common/Spinner';
import { formatLocalDateTime, formatRelativeTime } from '../../utils/format';

export default function SecurityMonitoringPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/security');
      setData(res.data);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const revokeSession = async (id) => {
    try {
      const res = await api.delete(`/admin/sessions/${id}`);
      toast.success(res.data.message);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  if (loading) return <Spinner label="Scanning security telemetry..." />;
  if (!data) return null;

  const s = data.summary || {};

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#101010] text-[#FF8C32] text-[11px] font-bold uppercase tracking-wider mb-2">
          <ShieldCheck className="w-3.5 h-3.5" /> Real-Time Defense Overview
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#101010]">Security Monitoring</h1>
        <p className="text-sm text-black/55 mt-0.5">Track authentication health, unusual IPs, active sessions, deletions, and permission changes.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard label="Total Login Attempts" value={s.totalLoginAttempts || 0} hint="Last 30 days" icon={ShieldCheck} accent="orange" />
        <StatCard label="Successful Logins" value={s.successfulLogins || 0} hint="Verified sessions" icon={CheckCircle2} accent="soft" />
        <StatCard label="Failed Attempts" value={s.failedLogins || 0} hint={`${s.unusualEventCount || 0} flagged events`} icon={XCircle} accent="black" />
        <StatCard label="Active Sessions" value={s.activeSessions || 0} hint="Connected browsers/devices" icon={MonitorSmartphone} dark />
      </div>

      {/* Login Trend Chart */}
      <div className="gp-card p-6">
        <h3 className="text-base font-bold text-[#101010]">14-Day Authentication Trend</h3>
        <p className="text-xs text-black/50 mb-4">Successful vs failed login attempts</p>
        <div className="h-[250px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.loginTrend || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#666' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#666' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ backgroundColor: '#101010', border: 'none', borderRadius: '12px', color: '#fff', fontSize: '12px' }} />
              <Legend />
              <Bar dataKey="success" name="Successful" fill="#FF6B00" radius={[6, 6, 0, 0]} />
              <Bar dataKey="failed" name="Failed" fill="#101010" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* Active Sessions */}
        <div className="gp-card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <MonitorSmartphone className="w-5 h-5 text-[#FF6B00]" />
            <h3 className="text-base font-bold text-[#101010]">Active Sessions ({(data.activeSessions || []).length})</h3>
          </div>
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {(data.activeSessions || []).map((sess) => (
              <div key={sess._id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F7F7F7]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar name={sess.userId?.fullName || 'User'} src={sess.userId?.avatarUrl} size="sm" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#101010] truncate">
                      {sess.userId?.fullName} (@{sess.userId?.username})
                    </p>
                    <p className="text-[11px] text-black/50 truncate">
                      {sess.browser} / {sess.os} • <span className="font-mono">{sess.ipAddress}</span>
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => revokeSession(sess._id)}
                  className="text-[11px] font-bold text-red-600 hover:bg-red-50 px-2.5 py-1.5 rounded-lg shrink-0"
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Unusual / Failed Login Activity */}
        <div className="gp-card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-red-500" />
            <h3 className="text-base font-bold text-[#101010]">Unusual & Failed Activity</h3>
          </div>
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {(data.unusualLogins || []).length === 0 ? (
              <p className="text-xs text-emerald-700 bg-emerald-50 p-4 rounded-xl text-center font-semibold">
                All clear — no suspicious login attempts or unauthorized accesses recorded.
              </p>
            ) : (
              data.unusualLogins.map((evt) => (
                <div key={evt._id} className="p-3 rounded-xl bg-red-50/60 border border-red-100">
                  <p className="text-xs font-bold text-red-900">{evt.description}</p>
                  <p className="text-[10px] text-red-700/80 mt-1 font-mono">
                    IP: {evt.ipAddress} • {evt.browser} • {formatLocalDateTime(evt.timestamp)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent File Deletions */}
        <div className="gp-card p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Trash2 className="w-5 h-5 text-[#FF6B00]" />
            <h3 className="text-base font-bold text-[#101010]">Recent File & Folder Deletions</h3>
          </div>
          {(data.recentDeletions || []).length === 0 ? (
            <p className="text-xs text-black/45 py-6 text-center">No recent deletions.</p>
          ) : (
            <div className="divide-y divide-black/[0.05]">
              {data.recentDeletions.slice(0, 8).map((d) => (
                <div key={d._id} className="py-2.5 flex items-start justify-between gap-2 text-xs">
                  <span className="text-black/75">{d.description}</span>
                  <span className="text-[10px] text-black/45 shrink-0">{formatRelativeTime(d.timestamp)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Permission Changes */}
        <div className="gp-card p-6 space-y-3">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[#FF6B00]" />
            <h3 className="text-base font-bold text-[#101010]">Recent Permission & Role Changes</h3>
          </div>
          {(data.recentPermissionChanges || []).length === 0 ? (
            <p className="text-xs text-black/45 py-6 text-center">No recent permission changes.</p>
          ) : (
            <div className="divide-y divide-black/[0.05]">
              {data.recentPermissionChanges.slice(0, 8).map((p) => (
                <div key={p._id} className="py-2.5 flex items-start justify-between gap-2 text-xs">
                  <span className="text-black/75">{p.description}</span>
                  <span className="text-[10px] text-black/45 shrink-0">{formatRelativeTime(p.timestamp)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
