import { useEffect, useState } from 'react';
import { ScrollText, Download, Search, Lock, ChevronLeft, ChevronRight } from 'lucide-react';
import api, { getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import Spinner from '../../components/common/Spinner';
import { formatLocalDate, formatLocalTime, getActionLabel } from '../../utils/format';

export default function ActivityLogsPage() {
  const toast = useToast();
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    username: '',
    category: 'all',
    status: '',
    ipAddress: '',
    userId: '',
    startDate: '',
    endDate: '',
    page: 1,
  });

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/logs', { params: { ...filters, limit: 30 } });
      setLogs(data.logs || []);
      setPagination(data.pagination || { total: 0, page: 1, pages: 1 });
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(load, 220);
    return () => clearTimeout(t);
  }, [filters]);

  const set = (k) => (e) => setFilters((p) => ({ ...p, [k]: e.target.value, page: 1 }));

  const exportCsv = () => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v && k !== 'page' && v !== 'all') params.append(k, v);
    });
    window.open(`/api/admin/logs/export?${params.toString()}`, '_blank');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#101010] text-[#FF8C32] text-[11px] font-bold uppercase tracking-wider mb-2">
            <Lock className="w-3 h-3" /> Immutable Audit Trail
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#101010]">Activity Logs</h1>
          <p className="text-sm text-black/55 mt-0.5">
            Backend-verified, append-only records stored in UTC and displayed in your local timezone.
          </p>
        </div>
        <button onClick={exportCsv} className="btn-orange">
          <Download className="w-4 h-4" /> Export to CSV
        </button>
      </div>

      {/* Filters */}
      <div className="gp-card p-4 grid sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-black/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={filters.username} onChange={set('username')} placeholder="Username" className="gp-input pl-8 py-2 text-xs" />
        </div>
        <input value={filters.ipAddress} onChange={set('ipAddress')} placeholder="IP Address" className="gp-input py-2 text-xs font-mono" />
        <select value={filters.category} onChange={set('category')} className="gp-input py-2 text-xs">
          <option value="all">All Categories</option>
          <option value="auth">Authentication</option>
          <option value="file">File Activities</option>
          <option value="folder">Folder Activities</option>
          <option value="account">Account Updates</option>
          <option value="permission">Permissions & Roles</option>
          <option value="security">Security Events</option>
        </select>
        <select value={filters.status} onChange={set('status')} className="gp-input py-2 text-xs">
          <option value="">All Status</option>
          <option value="success">Success</option>
          <option value="warning">Warning</option>
          <option value="failed">Failed</option>
        </select>
        <input type="date" value={filters.startDate} onChange={set('startDate')} className="gp-input py-2 text-xs" title="Start date" />
        <input type="date" value={filters.endDate} onChange={set('endDate')} className="gp-input py-2 text-xs" title="End date" />
      </div>

      {loading ? (
        <Spinner label="Loading audit logs..." />
      ) : (
        <div className="gp-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs min-w-[1050px]">
              <thead className="bg-[#101010] text-white/75 text-[10px] uppercase tracking-wider">
                <tr>
                  <th className="text-left px-4 py-3 font-bold">Activity ID / Time</th>
                  <th className="text-left px-4 py-3 font-bold">User</th>
                  <th className="text-left px-4 py-3 font-bold">Action</th>
                  <th className="text-left px-4 py-3 font-bold">Description / Target</th>
                  <th className="text-left px-4 py-3 font-bold">IP Address</th>
                  <th className="text-left px-4 py-3 font-bold">Device / Browser / OS</th>
                  <th className="text-left px-4 py-3 font-bold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05]">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-12 text-black/45">
                      <ScrollText className="w-8 h-8 mx-auto mb-2 text-black/25" />
                      No matching audit log records found.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log._id} className="hover:bg-[#FFF3E8]/35 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-[#101010]">{log.activityCode}</div>
                        <div className="text-[10px] text-black/45">
                          {formatLocalDate(log.timestamp)} • {formatLocalTime(log.timestamp)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#101010]">{log.fullName}</div>
                        <div className="text-[10px] text-black/50">@{log.username}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-black/[0.05] text-[10px] font-bold uppercase text-black/75">
                          {getActionLabel(log.action)}
                        </span>
                        <div className="text-[10px] text-[#FF6B00] font-semibold mt-0.5 uppercase">{log.category}</div>
                      </td>
                      <td className="px-4 py-3 max-w-[300px]">
                        <p className="text-black/80 leading-snug">{log.description}</p>
                        {log.targetName && <p className="text-[10px] text-black/45 font-mono mt-0.5 truncate">Target: {log.targetName}</p>}
                      </td>
                      <td className="px-4 py-3 font-mono text-black/70 whitespace-nowrap">{log.ipAddress}</td>
                      <td className="px-4 py-3 text-black/60 whitespace-nowrap">
                        <div>{log.browser}</div>
                        <div className="text-[10px] text-black/45">{log.os} • {log.device}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            log.status === 'failed'
                              ? 'bg-red-50 text-red-600'
                              : log.status === 'warning'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {log.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 bg-[#FAFAFA] border-t border-black/[0.06] flex items-center justify-between text-xs">
            <span className="text-black/55">
              Showing page <strong>{pagination.page}</strong> of <strong>{pagination.pages}</strong> ({pagination.total} records)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                disabled={pagination.page <= 1}
                onClick={() => setFilters((p) => ({ ...p, page: p.page - 1 }))}
                className="p-1.5 rounded-lg border border-black/10 bg-white disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={pagination.page >= pagination.pages}
                onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))}
                className="p-1.5 rounded-lg border border-black/10 bg-white disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
