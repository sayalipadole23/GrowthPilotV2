import { useEffect, useState } from 'react';
import { HardDrive, Cloud, Files, FolderOpen } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import api, { getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import StatCard from '../../components/common/StatCard';
import Avatar from '../../components/common/Avatar';
import Spinner from '../../components/common/Spinner';
import { formatBytes, formatLocalDate } from '../../utils/format';

export default function StorageManagementPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  useEffect(() => {
    api
      .get('/admin/storage')
      .then((res) => setData(res.data))
      .catch((err) => toast.error(getApiError(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner label="Calculating storage usage..." />;
  if (!data) return null;

  const chartData = (data.byCategory || []).map((c) => ({
    category: (c._id || 'other').toUpperCase(),
    sizeMb: Number(((c.size || 0) / (1024 * 1024)).toFixed(2)),
    count: c.count,
  }));

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#101010] text-[#FF8C32] text-[11px] font-bold uppercase tracking-wider mb-2">
          <HardDrive className="w-3.5 h-3.5" /> Infrastructure Analytics
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#101010]">Storage Management</h1>
        <p className="text-sm text-black/55 mt-0.5">Analyze storage usage by media category, team member, and largest files.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard label="Total Storage Used" value={formatBytes(data.totalBytes)} hint="Active assets" icon={HardDrive} dark />
        <StatCard label="Total Files" value={data.totalFiles || 0} hint="Across all workspaces" icon={Files} accent="orange" />
        <StatCard label="Total Folders" value={data.totalFolders || 0} hint="Active folder nodes" icon={FolderOpen} accent="soft" />
        <StatCard
          label="Storage Provider"
          value={(data.storageProvider || 'local').toUpperCase()}
          hint={`Max ${data.maxFileSizeMb} MB / file`}
          icon={Cloud}
          accent="black"
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="gp-card p-6">
          <h3 className="text-base font-bold text-[#101010] mb-1">Storage by Category (MB)</h3>
          <p className="text-xs text-black/50 mb-4">Videos, images, documents, designs & archives</p>
          {chartData.length === 0 ? (
            <p className="text-xs text-black/45 py-16 text-center">No files stored yet.</p>
          ) : (
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" vertical={false} />
                  <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#666' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#666' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: '#101010', border: 'none', borderRadius: '12px', color: '#fff', fontSize: '12px' }} />
                  <Bar dataKey="sizeMb" name="Size (MB)" fill="#FF6B00" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="gp-card p-6">
          <h3 className="text-base font-bold text-[#101010] mb-1">Storage Usage by Team Member</h3>
          <p className="text-xs text-black/50 mb-4">Ranked by total bytes uploaded</p>
          <div className="space-y-3 max-h-[250px] overflow-y-auto pr-1">
            {(data.byUser || []).length === 0 ? (
              <p className="text-xs text-black/45 py-10 text-center">No uploads yet.</p>
            ) : (
              data.byUser.map((u) => {
                const pct = data.totalBytes > 0 ? Math.max(4, Math.round((u.size / data.totalBytes) * 100)) : 0;
                return (
                  <div key={u._id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar name={u.fullName} src={u.avatarUrl} size="xs" />
                        <span className="font-bold text-[#101010] truncate">{u.fullName}</span>
                        <span className="text-black/45">({u.count} files)</span>
                      </div>
                      <span className="font-bold text-[#E85D04] shrink-0">{formatBytes(u.size)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-black/[0.06] overflow-hidden">
                      <div className="h-full rounded-full bg-[#FF6B00]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Largest Files */}
      <div className="gp-card overflow-x-auto">
        <div className="px-6 py-4 border-b border-black/[0.06]">
          <h3 className="text-base font-bold text-[#101010]">Largest Files</h3>
        </div>
        <table className="w-full text-xs min-w-[680px]">
          <thead className="bg-[#FAFAFA] text-[10px] uppercase tracking-wider text-black/50">
            <tr>
              <th className="text-left px-6 py-3 font-bold">File Name</th>
              <th className="text-left px-4 py-3 font-bold">Folder</th>
              <th className="text-left px-4 py-3 font-bold">Uploaded By</th>
              <th className="text-left px-4 py-3 font-bold">Date</th>
              <th className="text-right px-6 py-3 font-bold">Size</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/[0.05]">
            {(data.largestFiles || []).length === 0 ? (
              <tr>
                <td colSpan={5} className="text-center py-8 text-black/45">No files uploaded yet.</td>
              </tr>
            ) : (
              data.largestFiles.map((f) => (
                <tr key={f._id} className="hover:bg-[#FFF3E8]/35">
                  <td className="px-6 py-3 font-bold text-[#101010]">{f.name}</td>
                  <td className="px-4 py-3 text-black/60">{f.folderId?.name || '—'}</td>
                  <td className="px-4 py-3 text-black/65">{f.uploadedBy?.fullName || 'Team'}</td>
                  <td className="px-4 py-3 text-black/50">{formatLocalDate(f.createdAt)}</td>
                  <td className="px-6 py-3 text-right font-extrabold text-[#E85D04]">{formatBytes(f.size)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
