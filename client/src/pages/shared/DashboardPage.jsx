import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  FolderOpen,
  FolderPlus,
  Film,
  HardDrive,
  UploadCloud,
  Activity,
  ShieldCheck,
  CalendarRange,
  ArrowUpRight,
  Clock,
  Bell,
  Sparkles,
  FileText,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import api, { getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import StatCard from '../../components/common/StatCard';
import Avatar from '../../components/common/Avatar';
import Spinner from '../../components/common/Spinner';
import CreateFolderModal from '../../components/files/CreateFolderModal';
import { formatBytes, formatRelativeTime, getActionLabel } from '../../utils/format';

const PIE_COLORS = ['#FF6B00', '#101010', '#FF8C32', '#64748B', '#E85D04', '#94A3B8'];

export default function DashboardPage() {
  const { user, isSuperadmin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showNewFolder, setShowNewFolder] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/dashboard');
        setData(res.data);
      } catch (err) {
        toast.error(getApiError(err, 'Failed to load dashboard overview.'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) return <Spinner label="Loading workspace overview..." />;
  if (!data) return null;

  const pieData = (data.categoryBreakdown || []).map((c) => ({
    name: (c._id || 'other').charAt(0).toUpperCase() + (c._id || 'other').slice(1),
    value: c.count,
  }));

  if (isSuperadmin) {
    const s = data.stats || {};
    return (
      <div className="space-y-6">
        {/* Hero Banner */}
        <div className="relative overflow-hidden rounded-3xl bg-[#101010] text-white p-6 sm:p-8 hero-grid-bg border border-white/10">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FF6B00]/20 text-[#FF8C32] text-[11px] font-bold uppercase tracking-wider mb-3">
                <ShieldCheck className="w-3.5 h-3.5" /> Superadmin Command Center
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Welcome back, {user?.fullName?.split(' ')[0]}
              </h1>
              <p className="text-white/60 text-sm mt-1.5 max-w-xl">
                Monitor agency-wide uploads, active team members, storage utilization, and real-time security logs across GROWTHPILOT.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              <button onClick={() => setShowNewFolder(true)} className="btn-outline bg-white/10 border-white/15 text-white hover:bg-white/20 hover:text-white">
                <FolderPlus className="w-4 h-4 text-[#FF8C32]" /> New Folder
              </button>
              <button onClick={() => navigate('/superadmin/security')} className="btn-outline bg-white/10 border-white/15 text-white hover:bg-white/20 hover:text-white">
                <ShieldCheck className="w-4 h-4 text-[#FF8C32]" /> Security Monitor
              </button>
              <button onClick={() => navigate('/projects')} className="btn-orange">
                <FolderOpen className="w-4 h-4" /> Explore Projects
              </button>
            </div>
          </div>
        </div>

        {/* Stat Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard index={0} label="Registered Users" value={s.totalUsers || 0} hint={`${s.activeUsers || 0} active accounts`} icon={Users} accent="orange" />
          <StatCard index={1} label="Total Uploaded Files" value={s.totalFiles || 0} hint={`${s.monthlyUploads || 0} uploaded this month`} icon={Film} accent="black" />
          <StatCard index={2} label="Total Folders" value={s.totalFolders || 0} hint="Personal & shared workspaces" icon={FolderOpen} accent="soft" />
          <StatCard index={3} label="Storage Utilization" value={formatBytes(s.storageUsedBytes)} hint={`${s.activeSessions || 0} active live sessions`} icon={HardDrive} dark />
        </div>

        {/* Charts Row */}
        <div className="grid lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 gp-card p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-[#101010]">Monthly Upload Velocity</h3>
                <p className="text-xs text-black/50">Total files uploaded across all team members this year</p>
              </div>
              <button onClick={() => navigate('/monthly')} className="text-xs font-bold text-[#FF6B00] hover:text-[#E85D04] inline-flex items-center gap-1">
                Monthly View <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.monthlyChart || []}>
                  <defs>
                    <linearGradient id="gpOrangeGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#FF6B00" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#FF6B00" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#666' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#666' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#101010',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '12px',
                      color: '#fff',
                      fontSize: '12px',
                    }}
                  />
                  <Area type="monotone" dataKey="uploads" stroke="#FF6B00" strokeWidth={3} fill="url(#gpOrangeGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="gp-card p-6">
            <h3 className="text-base font-bold text-[#101010]">Asset Breakdown</h3>
            <p className="text-xs text-black/50 mb-4">Distribution by file category</p>
            {pieData.length === 0 ? (
              <div className="h-[220px] flex items-center justify-center text-xs text-black/45">
                No files uploaded yet.
              </div>
            ) : (
              <>
                <div className="h-[190px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={78} paddingAngle={3}>
                        {pieData.map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {pieData.map((d, i) => (
                    <span key={d.name} className="inline-flex items-center gap-1.5 text-xs font-medium text-black/70 bg-[#F7F7F7] px-2.5 py-1 rounded-full">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                      {d.name}: <strong>{d.value}</strong>
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Bottom Row: Activity Logs + Most Active Users */}
        <div className="grid lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 gp-card p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Activity className="w-5 h-5 text-[#FF6B00]" />
                <h3 className="text-base font-bold text-[#101010]">Recent Global Activities</h3>
              </div>
              <button onClick={() => navigate('/superadmin/logs')} className="text-xs font-bold text-[#FF6B00] hover:text-[#E85D04]">
                View All Logs →
              </button>
            </div>
            <div className="divide-y divide-black/[0.05]">
              {(data.recentActivities || []).length === 0 ? (
                <p className="text-sm text-black/45 py-8 text-center">No activity logged yet.</p>
              ) : (
                data.recentActivities.slice(0, 7).map((act) => (
                  <div key={act._id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#101010] leading-snug">{act.description}</p>
                      <p className="text-[11px] text-black/45 mt-0.5">
                        @{act.username} • {getActionLabel(act.action)} • IP: <span className="font-mono">{act.ipAddress}</span>
                      </p>
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        act.status === 'failed'
                          ? 'bg-red-50 text-red-600'
                          : act.status === 'warning'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {formatRelativeTime(act.timestamp)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="gp-card p-6">
            <h3 className="text-base font-bold text-[#101010] mb-1">Most Active Users</h3>
            <p className="text-xs text-black/50 mb-4">Last 30 days of platform actions</p>
            <div className="space-y-3">
              {(data.mostActiveUsers || []).length === 0 ? (
                <p className="text-sm text-black/45 py-6 text-center">No activity data yet.</p>
              ) : (
                data.mostActiveUsers.map((u, idx) => (
                  <div key={u._id} className="flex items-center gap-3 p-2.5 rounded-xl bg-[#F7F7F7]">
                    <span className="w-6 text-xs font-extrabold text-[#FF6B00]">#{idx + 1}</span>
                    <Avatar name={u.fullName} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#101010] truncate">{u.fullName}</p>
                      <p className="text-[11px] text-black/50">@{u.username}</p>
                    </div>
                    <span className="text-xs font-extrabold text-[#101010] bg-white px-2.5 py-1 rounded-lg border border-black/[0.06]">
                      {u.actions}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <CreateFolderModal
          open={showNewFolder}
          onClose={() => setShowNewFolder(false)}
          defaultLocation="personal"
          onSaved={(created) => created?._id && navigate(`/folders/${created._id}`)}
        />
      </div>
    );
  }

  // ==================== ADMIN / TEAM MEMBER DASHBOARD ====================
  const s = data.stats || {};
  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl bg-[#101010] text-white p-6 sm:p-8 hero-grid-bg border border-white/10">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-[#FF8C32] text-[11px] font-bold uppercase tracking-wider mb-3">
              <Sparkles className="w-3.5 h-3.5" /> {user?.department || 'Digital Marketing'} Workspace
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Ready to create, {user?.fullName?.split(' ')[0]}?
            </h1>
            <p className="text-white/60 text-sm mt-1.5 max-w-xl">
              Manage your reels, client projects, and social media creatives in one fast, organized workspace.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button onClick={() => setShowNewFolder(true)} className="btn-outline bg-white/10 border-white/15 text-white hover:bg-white/20 hover:text-white">
              <FolderPlus className="w-4 h-4 text-[#FF8C32]" /> New Folder
            </button>
            <button onClick={() => navigate('/monthly')} className="btn-outline bg-white/10 border-white/15 text-white hover:bg-white/20 hover:text-white">
              <CalendarRange className="w-4 h-4 text-[#FF8C32]" /> Monthly Projects
            </button>
            <button onClick={() => navigate('/my-folders')} className="btn-orange">
              <UploadCloud className="w-4 h-4" /> Open My Folders
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard index={0} label="My Total Projects" value={s.myTotalProjects || 0} hint="Uploaded files & assets" icon={Film} accent="orange" />
        <StatCard index={1} label="My Total Folders" value={s.myTotalFolders || 0} hint="Personal workspace folders" icon={FolderOpen} accent="black" />
        <StatCard index={2} label="Monthly Uploads" value={s.monthlyUploads || 0} hint="Accessible uploads this month" icon={CalendarRange} accent="soft" />
        <StatCard index={3} label="Storage Usage" value={formatBytes(s.storageUsedBytes)} hint="Total size of your uploads" icon={HardDrive} dark />
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 gp-card p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#101010]">Monthly Upload Summary</h3>
              <p className="text-xs text-black/50">Projects uploaded in your workspace & shared folders</p>
            </div>
            <button onClick={() => navigate('/monthly')} className="text-xs font-bold text-[#FF6B00] hover:text-[#E85D04]">
              Explore Calendar →
            </button>
          </div>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.monthlyChart || []}>
                <defs>
                  <linearGradient id="gpMemberGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FF6B00" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#FF6B00" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#eee" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#666' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#666' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#101010', border: 'none', borderRadius: '12px', color: '#fff', fontSize: '12px' }} />
                <Area type="monotone" dataKey="uploads" stroke="#FF6B00" strokeWidth={3} fill="url(#gpMemberGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="gp-card p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#FF6B00]" />
              <h3 className="text-base font-bold text-[#101010]">Recent Notifications</h3>
            </div>
            <button onClick={() => navigate('/notifications')} className="text-xs font-bold text-[#FF6B00]">
              All →
            </button>
          </div>
          <div className="space-y-3">
            {(data.recentNotifications || []).length === 0 ? (
              <p className="text-xs text-black/45 text-center py-8">No notifications yet.</p>
            ) : (
              data.recentNotifications.slice(0, 5).map((n) => (
                <button
                  key={n._id}
                  onClick={() => navigate(n.link || '/notifications')}
                  className="w-full text-left p-3 rounded-xl bg-[#F7F7F7] hover:bg-[#FFF3E8] transition-colors"
                >
                  <p className="text-xs font-bold text-[#101010] truncate">{n.title}</p>
                  <p className="text-[11px] text-black/55 line-clamp-2 mt-0.5">{n.message}</p>
                  <p className="text-[10px] text-black/40 mt-1">{formatRelativeTime(n.createdAt)}</p>
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="gp-card p-6">
          <h3 className="text-base font-bold text-[#101010] mb-4">Recent Uploads</h3>
          {(data.recentUploads || []).length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-black/45 mb-3">No files uploaded yet.</p>
              <button onClick={() => navigate('/my-folders')} className="btn-orange text-xs py-2 px-3">
                Upload First Project
              </button>
            </div>
          ) : (
            <div className="divide-y divide-black/[0.05]">
              {data.recentUploads.map((f) => (
                <button
                  key={f._id}
                  onClick={() => f.folderId?._id && navigate(`/folders/${f.folderId._id}`)}
                  className="w-full py-2.5 flex items-center gap-3 hover:bg-[#FFF3E8]/50 px-2 rounded-xl text-left transition-colors"
                >
                  <div className="w-9 h-9 rounded-lg bg-[#FFF3E8] text-[#FF6B00] flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#101010] truncate">{f.name}</p>
                    <p className="text-[11px] text-black/50 truncate">
                      {f.folderId?.name} • by {f.uploadedBy?.fullName}
                    </p>
                  </div>
                  <span className="text-[11px] text-black/45 shrink-0">{formatBytes(f.size)}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="gp-card p-6">
          <h3 className="text-base font-bold text-[#101010] mb-4">Recently Edited Projects</h3>
          {(data.recentlyEdited || []).length === 0 ? (
            <p className="text-sm text-black/45 text-center py-8">No recently edited items yet.</p>
          ) : (
            <div className="divide-y divide-black/[0.05]">
              {data.recentlyEdited.map((f) => (
                <button
                  key={f._id}
                  onClick={() => f.folderId?._id && navigate(`/folders/${f.folderId._id}`)}
                  className="w-full py-2.5 flex items-center gap-3 hover:bg-[#FFF3E8]/50 px-2 rounded-xl text-left transition-colors"
                >
                  <Avatar name={f.lastModifiedBy?.fullName || 'User'} src={f.lastModifiedBy?.avatarUrl} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#101010] truncate">{f.name}</p>
                    <p className="text-[11px] text-black/50 truncate">
                      Edited by {f.lastModifiedBy?.fullName} in {f.folderId?.name}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] text-black/45 shrink-0">
                    <Clock className="w-3 h-3" /> {formatRelativeTime(f.updatedAt)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <CreateFolderModal
        open={showNewFolder}
        onClose={() => setShowNewFolder(false)}
        defaultLocation="personal"
        onSaved={(created) => created?._id && navigate(`/folders/${created._id}`)}
      />
    </div>
  );
}
