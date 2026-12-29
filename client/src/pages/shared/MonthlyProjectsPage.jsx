import { useEffect, useState } from 'react';
import { CalendarRange, Film, Image, FileText, Users, ArrowLeft, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import api, { getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import FileCard from '../../components/files/FileCard';
import FilePreviewModal from '../../components/files/FilePreviewModal';
import FileEditModal from '../../components/files/FileEditModal';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Avatar from '../../components/common/Avatar';
import { formatBytes } from '../../utils/format';

export default function MonthlyProjectsPage() {
  const { user, isSuperadmin } = useAuth();
  const toast = useToast();

  const [year, setYear] = useState(new Date().getFullYear());
  const [selectedUserId, setSelectedUserId] = useState('');
  const [directory, setDirectory] = useState([]);
  const [overview, setOverview] = useState(null);
  const [activeMonth, setActiveMonth] = useState(null);
  const [monthData, setMonthData] = useState(null);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMonth, setLoadingMonth] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);
  const [editFile, setEditFile] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const reloadMonthAndOverview = async () => {
    try {
      const ovParams = { year };
      if (isSuperadmin && selectedUserId) ovParams.userId = selectedUserId;
      const ovRes = await api.get('/monthly', { params: ovParams });
      setOverview(ovRes.data);
      if (activeMonth) {
        const mParams = { category, search };
        if (isSuperadmin && selectedUserId) mParams.userId = selectedUserId;
        const mRes = await api.get(`/monthly/${year}/${activeMonth}`, { params: mParams });
        setMonthData(mRes.data);
      }
    } catch {
      // ignore
    }
  };

  const confirmDeleteFile = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/files/${deleteTarget._id}`);
      toast.success(`"${deleteTarget.name}" deleted.`);
      setDeleteTarget(null);
      await reloadMonthAndOverview();
    } catch (err) {
      toast.error(getApiError(err, 'Could not delete this item.'));
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    if (isSuperadmin) {
      api.get('/users/directory').then(({ data }) => setDirectory(data.members || [])).catch(() => {});
    }
  }, [isSuperadmin]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const params = { year };
        if (isSuperadmin && selectedUserId) params.userId = selectedUserId;
        const { data } = await api.get('/monthly', { params });
        setOverview(data);
      } catch (err) {
        toast.error(getApiError(err));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [year, selectedUserId, isSuperadmin]);

  useEffect(() => {
    if (!activeMonth) return;
    const loadMonth = async () => {
      setLoadingMonth(true);
      try {
        const params = { category, search };
        if (isSuperadmin && selectedUserId) params.userId = selectedUserId;
        const { data } = await api.get(`/monthly/${year}/${activeMonth}`, { params });
        setMonthData(data);
      } catch (err) {
        toast.error(getApiError(err));
      } finally {
        setLoadingMonth(false);
      }
    };
    loadMonth();
  }, [activeMonth, year, category, search, selectedUserId, isSuperadmin]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFF3E8] text-[#E85D04] text-[11px] font-bold uppercase tracking-wider mb-2">
            <CalendarRange className="w-3.5 h-3.5" /> Auto-Categorized Archive
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#101010]">
            {activeMonth && monthData ? `${monthData.monthName} ${year}` : `Monthly Projects — ${year}`}
          </h1>
          <p className="text-sm text-black/55 mt-1">
            {isSuperadmin
              ? 'View every team member’s monthly uploads organized automatically by upload date.'
              : 'Your uploads and shared folder projects organized automatically month-by-month.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activeMonth && (
            <button onClick={() => setActiveMonth(null)} className="btn-outline">
              <ArrowLeft className="w-4 h-4" /> All Months
            </button>
          )}
          {isSuperadmin && (
            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="gp-input w-auto py-2 text-xs"
            >
              <option value="">All Team Members</option>
              {directory.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.fullName} (@{m.username})
                </option>
              ))}
            </select>
          )}
          <div className="inline-flex items-center gap-1 rounded-xl bg-white border border-black/10 p-1">
            <button onClick={() => setYear((y) => y - 1)} className="p-1.5 rounded-lg hover:bg-black/5">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-sm font-extrabold text-[#101010]">{year}</span>
            <button onClick={() => setYear((y) => y + 1)} className="p-1.5 rounded-lg hover:bg-black/5">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Year Summary Strip */}
      {!activeMonth && overview?.totals && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            { label: `${year} Total Projects`, val: overview.totals.total, dark: true },
            { label: 'Total Videos', val: overview.totals.videos },
            { label: 'Total Images', val: overview.totals.images },
            { label: 'Documents & Size', val: `${overview.totals.documents} • ${formatBytes(overview.totals.totalSize)}` },
          ].map((item) => (
            <div
              key={item.label}
              className={`rounded-2xl p-4 border ${
                item.dark ? 'bg-[#101010] text-white border-white/10' : 'bg-white text-[#101010] border-black/[0.06] shadow-card'
              }`}
            >
              <p className={`text-[11px] font-bold uppercase tracking-wider ${item.dark ? 'text-white/55' : 'text-black/45'}`}>
                {item.label}
              </p>
              <p className="text-xl font-extrabold mt-1">{item.val}</p>
            </div>
          ))}
        </div>
      )}

      {!activeMonth ? (
        loading ? (
          <Spinner label="Loading monthly calendar..." />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {(overview?.months || []).map((m) => {
              const hasData = m.total > 0;
              return (
                <button
                  key={m.month}
                  onClick={() => setActiveMonth(m.month)}
                  className={`group text-left rounded-2xl p-5 border transition-all duration-200 hover:-translate-y-1 ${
                    hasData
                      ? 'bg-white border-black/[0.08] shadow-card hover:shadow-card-hover hover:border-[#FF6B00]/50'
                      : 'bg-white/60 border-dashed border-black/15 hover:border-[#FF6B00]/40 hover:bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[#FF6B00]">
                        {String(m.month).padStart(2, '0')} / {year}
                      </span>
                      <h3 className="text-lg font-extrabold text-[#101010] group-hover:text-[#FF6B00] transition-colors">
                        {m.name}
                      </h3>
                    </div>
                    <span
                      className={`min-w-[34px] h-[34px] px-2 rounded-xl flex items-center justify-center text-sm font-extrabold ${
                        hasData ? 'bg-[#101010] text-white' : 'bg-black/5 text-black/40'
                      }`}
                    >
                      {m.total}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <div className="rounded-lg bg-[#FFF3E8] px-2 py-1.5 text-[#E85D04] font-semibold flex items-center gap-1">
                      <Film className="w-3 h-3 shrink-0" /> {m.videos}
                    </div>
                    <div className="rounded-lg bg-sky-50 px-2 py-1.5 text-sky-700 font-semibold flex items-center gap-1">
                      <Image className="w-3 h-3 shrink-0" /> {m.images}
                    </div>
                    <div className="rounded-lg bg-emerald-50 px-2 py-1.5 text-emerald-700 font-semibold flex items-center gap-1">
                      <FileText className="w-3 h-3 shrink-0" /> {m.documents}
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-black/[0.05] flex items-center justify-between text-[11px] text-black/50">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3 h-3" /> {m.uploaderCount} member{m.uploaderCount === 1 ? '' : 's'}
                    </span>
                    <span className="font-semibold">{formatBytes(m.totalSize)}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-5">
          {/* Active month filters */}
          <div className="gp-card p-3 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-black/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search files in this month..."
                className="gp-input pl-9 py-2 text-xs"
              />
            </div>
            {['all', 'video', 'image', 'audio', 'link', 'document'].map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize border transition-all ${
                  category === cat
                    ? 'bg-[#101010] text-white border-[#101010]'
                    : 'bg-white text-black/65 border-black/10 hover:border-[#FF6B00]/50'
                }`}
              >
                {cat === 'all' ? 'All Assets' : `${cat}s`}
              </button>
            ))}
          </div>

          {monthData?.uploadingMembers?.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-black/45 mr-1">Contributors:</span>
              {monthData.uploadingMembers.map((m) => (
                <div key={m._id} className="inline-flex items-center gap-2 rounded-full bg-white border border-black/[0.08] pl-1 pr-3 py-1 text-xs">
                  <Avatar name={m.fullName} src={m.avatarUrl} size="xs" />
                  <span className="font-semibold text-[#101010]">{m.fullName}</span>
                  <span className="text-[#FF6B00] font-bold">{m.count}</span>
                </div>
              ))}
            </div>
          )}

          {loadingMonth ? (
            <Spinner label="Loading month uploads..." />
          ) : (monthData?.files || []).length === 0 ? (
            <EmptyState
              icon={CalendarRange}
              title={`No uploads in ${monthData?.monthName || 'this month'} ${year}`}
              description="Files uploaded during this month appear here automatically."
            />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {monthData.files.map((file) => {
                const canManage = isSuperadmin || file.uploadedBy?._id === user?._id || file.ownerId === user?._id;
                return (
                  <FileCard
                    key={file._id}
                    file={file}
                    canEdit={canManage}
                    canDelete={canManage}
                    onPreview={setPreviewFile}
                    onEdit={setEditFile}
                    onDelete={setDeleteTarget}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}

      <FilePreviewModal
        file={previewFile}
        open={Boolean(previewFile)}
        onClose={() => setPreviewFile(null)}
        canEdit={previewFile && (isSuperadmin || previewFile.uploadedBy?._id === user?._id || previewFile.ownerId === user?._id)}
        canDelete={previewFile && (isSuperadmin || previewFile.uploadedBy?._id === user?._id || previewFile.ownerId === user?._id)}
        onEdit={setEditFile}
        onDelete={setDeleteTarget}
      />

      <FileEditModal file={editFile} open={Boolean(editFile)} onClose={() => setEditFile(null)} onSaved={reloadMonthAndOverview} />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteFile}
        loading={deleting}
        title="Delete Uploaded Item?"
        message={`Are you sure you want to permanently delete "${deleteTarget?.name}"?`}
        confirmLabel="Delete Permanently"
      />
    </div>
  );
}
