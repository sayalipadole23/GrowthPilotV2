import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ClipboardList,
  Plus,
  Search,
  Paperclip,
  Link2,
  ExternalLink,
  Download,
  Trash2,
  Send,
  Edit3,
  Clock,
  Calendar,
  UploadCloud,
  Users,
  Music,
  Film,
  Image as ImageIcon,
  FileText,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
} from 'lucide-react';
import api, { getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import Avatar from '../../components/common/Avatar';
import { formatBytes, formatLocalDate, formatLocalDateTime, formatRelativeTime } from '../../utils/format';

const STATUS_META = {
  new: { label: 'New', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  'in-progress': { label: 'In Progress', cls: 'bg-orange-50 text-[#E85D04] border-orange-200' },
  'awaiting-client': { label: 'Awaiting Client', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  completed: { label: 'Completed', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  'on-hold': { label: 'On Hold', cls: 'bg-zinc-100 text-zinc-600 border-zinc-200' },
};

const PRIORITY_META = {
  low: { label: 'Low', cls: 'bg-slate-100 text-slate-600' },
  medium: { label: 'Medium', cls: 'bg-sky-100 text-sky-700' },
  high: { label: 'High', cls: 'bg-orange-100 text-[#E85D04]' },
  urgent: { label: 'Urgent', cls: 'bg-red-100 text-red-700' },
};

function AttIcon({ category }) {
  if (category === 'video') return <Film className="w-4 h-4 text-[#FF6B00]" />;
  if (category === 'image') return <ImageIcon className="w-4 h-4 text-sky-600" />;
  if (category === 'audio') return <Music className="w-4 h-4 text-pink-600" />;
  if (category === 'link') return <Link2 className="w-4 h-4 text-indigo-600" />;
  return <FileText className="w-4 h-4 text-emerald-600" />;
}

export default function ClientRequirementsPage() {
  const { user, isSuperadmin } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({ total: 0, inProgress: 0, urgentHigh: 0, completed: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');

  // Create / Edit modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState({
    clientName: '',
    projectTitle: '',
    description: '',
    deliverables: '',
    priority: 'medium',
    status: 'new',
    dueDate: '',
  });
  const [saving, setSaving] = useState(false);

  // Detail modal
  const [activeItem, setActiveItem] = useState(null);
  const [comment, setComment] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [savingLink, setSavingLink] = useState(false);

  // Preview inline attachment
  const [previewAtt, setPreviewAtt] = useState(null);

  // Confirm delete
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadList = useCallback(async () => {
    try {
      const { data } = await api.get('/requirements', {
        params: { search, status: statusFilter, priority: priorityFilter },
      });
      setItems(data.requirements || []);
      setSummary(data.summary || { total: 0, inProgress: 0, urgentHigh: 0, completed: 0 });
      if (activeItem) {
        const updated = (data.requirements || []).find((r) => r._id === activeItem._id);
        if (updated) setActiveItem(updated);
      }
    } catch (err) {
      toast.error(getApiError(err, 'Failed to load client requirements.'));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, priorityFilter]);

  useEffect(() => {
    const t = setTimeout(loadList, 180);
    return () => clearTimeout(t);
  }, [loadList]);

  // Live Socket.IO updates so everyone sees changes immediately
  useEffect(() => {
    if (!socket) return;
    const handler = () => loadList();
    socket.on('requirement:changed', handler);
    return () => socket.off('requirement:changed', handler);
  }, [socket, loadList]);

  const openCreate = () => {
    setEditingItem(null);
    setForm({
      clientName: '',
      projectTitle: '',
      description: '',
      deliverables: '',
      priority: 'medium',
      status: 'new',
      dueDate: '',
    });
    setFormOpen(true);
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setForm({
      clientName: item.clientName || '',
      projectTitle: item.projectTitle || '',
      description: item.description || '',
      deliverables: (item.deliverables || []).join(', '),
      priority: item.priority || 'medium',
      status: item.status || 'new',
      dueDate: item.dueDate ? new Date(item.dueDate).toISOString().slice(0, 10) : '',
    });
    setFormOpen(true);
  };

  const saveRequirement = async (e) => {
    e.preventDefault();
    if (!form.clientName.trim() || !form.projectTitle.trim()) {
      return toast.warning('Client name and project title are required.');
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        dueDate: form.dueDate || null,
      };
      if (editingItem) {
        const { data } = await api.put(`/requirements/${editingItem._id}`, payload);
        toast.success(data.message);
        if (activeItem?._id === editingItem._id) setActiveItem(data.requirement);
      } else {
        const { data } = await api.post('/requirements', payload);
        toast.success(data.message);
        setActiveItem(data.requirement);
      }
      setFormOpen(false);
      loadList();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const postUpdate = async (e) => {
    e.preventDefault();
    if (!comment.trim() || !activeItem) return;
    setPostingComment(true);
    try {
      const { data } = await api.post(`/requirements/${activeItem._id}/updates`, { message: comment.trim() });
      setActiveItem(data.requirement);
      setComment('');
      toast.success('Update posted & visible to everyone!');
      loadList();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setPostingComment(false);
    }
  };

  const handleUploadAttachments = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length || !activeItem) return;
    const fd = new FormData();
    files.forEach((f) => fd.append('files', f));
    setUploadingFiles(true);
    try {
      const { data } = await api.post(`/requirements/${activeItem._id}/attachments`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setActiveItem(data.requirement);
      toast.success(data.message);
      loadList();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setUploadingFiles(false);
      e.target.value = '';
    }
  };

  const handleAddLink = async (e) => {
    e.preventDefault();
    if (!linkTitle.trim() || !linkUrl.trim() || !activeItem) return;
    setSavingLink(true);
    try {
      const { data } = await api.post(`/requirements/${activeItem._id}/links`, {
        title: linkTitle.trim(),
        url: linkUrl.trim(),
      });
      setActiveItem(data.requirement);
      setLinkTitle('');
      setLinkUrl('');
      setShowLinkForm(false);
      toast.success(data.message);
      loadList();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSavingLink(false);
    }
  };

  const handleDeleteConfirmed = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      if (confirmDelete.type === 'requirement') {
        await api.delete(`/requirements/${confirmDelete.reqId}`);
        toast.success('Client requirement deleted.');
        setActiveItem(null);
      } else {
        const { data } = await api.delete(`/requirements/${confirmDelete.reqId}/attachments/${confirmDelete.attId}`);
        setActiveItem(data.requirement);
        toast.success(data.message);
      }
      setConfirmDelete(null);
      loadList();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFF3E8] text-[#E85D04] text-[11px] font-bold uppercase tracking-wider mb-2">
            <Users className="w-3.5 h-3.5" /> Visible to All Team Members & Superadmin
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#101010]">Client Requirements</h1>
          <p className="text-sm text-black/55 mt-1">
            Post, update, and attach briefs, links, PDFs, images, audio, or videos — synced live for the entire agency.
          </p>
        </div>
        <button onClick={openCreate} className="btn-orange shrink-0">
          <Plus className="w-4 h-4" /> New Client Requirement
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          { label: 'Total Requirements', val: summary.total, icon: ClipboardList, dark: true },
          { label: 'In Progress', val: summary.inProgress, icon: Clock },
          { label: 'High / Urgent', val: summary.urgentHigh, icon: AlertCircle },
          { label: 'Completed', val: summary.completed, icon: CheckCircle2 },
        ].map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.label}
              className={`rounded-2xl p-4 border flex items-center justify-between ${
                s.dark ? 'bg-[#101010] text-white border-white/10' : 'bg-white text-[#101010] border-black/[0.06] shadow-card'
              }`}
            >
              <div>
                <p className={`text-[11px] font-bold uppercase tracking-wider ${s.dark ? 'text-white/55' : 'text-black/45'}`}>
                  {s.label}
                </p>
                <p className="text-2xl font-extrabold mt-1">{s.val}</p>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${s.dark ? 'bg-white/10 text-[#FF8C32]' : 'bg-[#FFF3E8] text-[#FF6B00]'}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Search & Filters */}
      <div className="gp-card p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-black/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by client name, project, deliverable, or ID..."
            className="gp-input pl-9 py-2 text-xs"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="gp-input py-2 text-xs w-auto">
          <option value="all">All Status</option>
          <option value="new">New</option>
          <option value="in-progress">In Progress</option>
          <option value="awaiting-client">Awaiting Client</option>
          <option value="on-hold">On Hold</option>
          <option value="completed">Completed</option>
        </select>
        <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="gp-input py-2 text-xs w-auto">
          <option value="all">All Priorities</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      {/* Requirements Grid */}
      {loading ? (
        <Spinner label="Loading client requirements..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No client requirements posted yet"
          description="Add a client brief with deliverables, files, or reference links so every team member and the Superadmin stay aligned."
          action={
            <button onClick={openCreate} className="btn-orange">
              <Plus className="w-4 h-4" /> Post First Requirement
            </button>
          }
        />
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {items.map((item) => {
            const st = STATUS_META[item.status] || STATUS_META.new;
            const pr = PRIORITY_META[item.priority] || PRIORITY_META.medium;
            return (
              <button
                key={item._id}
                onClick={() => {
                  setActiveItem(item);
                  setShowLinkForm(false);
                }}
                className="group text-left gp-card p-5 hover:shadow-card-hover hover:-translate-y-0.5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#FF6B00] truncate">
                      {item.clientName}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${pr.cls}`}>
                      {pr.label}
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-[#101010] group-hover:text-[#FF6B00] transition-colors leading-snug">
                    {item.projectTitle}
                  </h3>
                  {item.description && (
                    <p className="text-xs text-black/60 line-clamp-2 leading-relaxed">{item.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${st.cls}`}>
                      {st.label}
                    </span>
                    {item.dueDate && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F7F7F7] text-black/60">
                        <Calendar className="w-3 h-3" /> Due {formatLocalDate(item.dueDate)}
                      </span>
                    )}
                    <span className="font-mono text-[10px] text-black/40 ml-auto">{item.reqCode}</span>
                  </div>
                  {item.deliverables?.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {item.deliverables.slice(0, 3).map((d, i) => (
                        <span key={i} className="px-2 py-0.5 rounded-md bg-[#F7F7F7] text-[10px] font-semibold text-black/65">
                          {d}
                        </span>
                      ))}
                      {item.deliverables.length > 3 && (
                        <span className="px-1.5 py-0.5 text-[10px] font-bold text-black/45">
                          +{item.deliverables.length - 3}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-black/[0.06] flex items-center justify-between gap-2 text-[11px] text-black/50">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar name={item.lastUpdatedBy?.fullName || item.createdBy?.fullName || 'Team'} src={item.lastUpdatedBy?.avatarUrl} size="xs" />
                    <span className="truncate">{item.lastUpdatedBy?.fullName || 'Team'} • {formatRelativeTime(item.updatedAt)}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 font-bold" onClick={(e) => e.stopPropagation()}>
                    <span className="inline-flex items-center gap-1">
                      <Paperclip className="w-3 h-3 text-[#FF6B00]" /> {item.attachments?.length || 0}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="w-3 h-3 text-black/45" /> {item.updates?.length || 0}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="p-1 rounded-lg text-black/50 hover:bg-[#FFF3E8] hover:text-[#FF6B00]"
                      title="Edit requirement"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({
                          type: 'requirement',
                          reqId: item._id,
                          label: `${item.clientName} — ${item.projectTitle}`,
                        })
                      }
                      className="p-1 rounded-lg text-red-600 hover:bg-red-50"
                      title="Delete requirement"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingItem ? `Edit Requirement (${editingItem.reqCode})` : 'New Client Requirement'}
        subtitle="Automatically shared with every team member and the Superadmin"
        size="lg"
      >
        <form onSubmit={saveRequirement} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="gp-label">Client Name</label>
              <input required value={form.clientName} onChange={(e) => setForm({ ...form, clientName: e.target.value })} placeholder="e.g. Nike India" className="gp-input" />
            </div>
            <div>
              <label className="gp-label">Project / Campaign Title</label>
              <input required value={form.projectTitle} onChange={(e) => setForm({ ...form, projectTitle: e.target.value })} placeholder="e.g. Winter Launch Reels" className="gp-input" />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="gp-label">Priority</label>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="gp-input">
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className="gp-label">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="gp-input">
                <option value="new">New</option>
                <option value="in-progress">In Progress</option>
                <option value="awaiting-client">Awaiting Client</option>
                <option value="on-hold">On Hold</option>
                <option value="completed">Completed</option>
              </select>
            </div>
            <div>
              <label className="gp-label">Target Due Date</label>
              <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="gp-input" />
            </div>
          </div>

          <div>
            <label className="gp-label">Deliverables (comma separated)</label>
            <input
              value={form.deliverables}
              onChange={(e) => setForm({ ...form, deliverables: e.target.value })}
              placeholder="e.g. 4 Instagram Reels, 6 Carousels, 1 Voiceover MP3"
              className="gp-input"
            />
          </div>

          <div>
            <label className="gp-label">Detailed Requirements / Client Brief</label>
            <textarea
              rows={4}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Write all client instructions, tone, references, brand guidelines, deadlines, etc."
              className="gp-input resize-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="btn-outline">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-orange">
              {saving ? 'Saving...' : editingItem ? 'Save & Notify Team' : 'Publish to Team'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Requirement Detail Modal */}
      <Modal
        open={Boolean(activeItem)}
        onClose={() => {
          setActiveItem(null);
          setPreviewAtt(null);
        }}
        size="full"
        title={activeItem ? `${activeItem.clientName} — ${activeItem.projectTitle}` : ''}
        subtitle={activeItem ? `${activeItem.reqCode} • Posted by ${activeItem.createdBy?.fullName || 'Team'} • Visible to everyone` : ''}
      >
        {activeItem && (
          <div className="grid lg:grid-cols-12 gap-6">
            {/* Left: Brief + Attachments */}
            <div className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase border ${(STATUS_META[activeItem.status] || STATUS_META.new).cls}`}>
                    {(STATUS_META[activeItem.status] || STATUS_META.new).label}
                  </span>
                  <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase ${(PRIORITY_META[activeItem.priority] || PRIORITY_META.medium).cls}`}>
                    {(PRIORITY_META[activeItem.priority] || PRIORITY_META.medium).label}
                  </span>
                  {activeItem.dueDate && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F7F7F7] text-black/70">
                      <Calendar className="w-3.5 h-3.5 text-[#FF6B00]" /> Due {formatLocalDate(activeItem.dueDate)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => openEdit(activeItem)} className="btn-outline py-1.5 px-3 text-xs">
                    <Edit3 className="w-3.5 h-3.5 text-[#FF6B00]" /> Edit Requirement
                  </button>
                  <button
                    onClick={() =>
                      setConfirmDelete({
                        type: 'requirement',
                        reqId: activeItem._id,
                        label: `${activeItem.clientName} — ${activeItem.projectTitle}`,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>

              {/* Brief */}
              <div className="rounded-2xl bg-[#F7F7F7] border border-black/[0.06] p-4 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-black/45">Client Requirements Brief</p>
                <p className="text-sm text-[#101010] whitespace-pre-wrap leading-relaxed">
                  {activeItem.description || 'No detailed brief added yet. Click "Edit Requirement" to add instructions.'}
                </p>
                {activeItem.deliverables?.length > 0 && (
                  <div className="pt-2 flex flex-wrap gap-1.5">
                    {activeItem.deliverables.map((d, i) => (
                      <span key={i} className="px-2.5 py-1 rounded-lg bg-white border border-black/[0.07] text-xs font-semibold text-[#101010]">
                        {d}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Attachments */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-[#101010] flex items-center gap-1.5">
                    <Paperclip className="w-4 h-4 text-[#FF6B00]" /> Files & Reference Links ({activeItem.attachments?.length || 0})
                  </h4>
                  <div className="flex items-center gap-2">
                    <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleUploadAttachments} />
                    <button
                      onClick={() => setShowLinkForm((s) => !s)}
                      className="btn-outline py-1.5 px-3 text-xs"
                    >
                      <Link2 className="w-3.5 h-3.5 text-indigo-600" /> Add Link
                    </button>
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingFiles}
                      className="btn-orange py-1.5 px-3 text-xs"
                    >
                      <UploadCloud className="w-3.5 h-3.5" /> {uploadingFiles ? 'Uploading...' : 'Upload Files'}
                    </button>
                  </div>
                </div>

                {showLinkForm && (
                  <form onSubmit={handleAddLink} className="p-3.5 rounded-xl bg-indigo-50/60 border border-indigo-200 grid sm:grid-cols-12 gap-2">
                    <input
                      required
                      value={linkTitle}
                      onChange={(e) => setLinkTitle(e.target.value)}
                      placeholder="Link title (e.g. Brand Kit)"
                      className="gp-input py-2 text-xs sm:col-span-4"
                    />
                    <input
                      required
                      value={linkUrl}
                      onChange={(e) => setLinkUrl(e.target.value)}
                      placeholder="https://drive.google.com/..."
                      className="gp-input py-2 text-xs sm:col-span-6"
                    />
                    <button type="submit" disabled={savingLink} className="btn-orange py-2 px-3 text-xs sm:col-span-2">
                      {savingLink ? '...' : 'Save'}
                    </button>
                  </form>
                )}

                {previewAtt && (
                  <div className="rounded-2xl bg-[#101010] p-4 border border-white/10 space-y-2">
                    <div className="flex items-center justify-between text-xs text-white">
                      <span className="font-bold truncate">{previewAtt.name}</span>
                      <button onClick={() => setPreviewAtt(null)} className="text-white/60 hover:text-white">Close Preview</button>
                    </div>
                    {previewAtt.category === 'image' ? (
                      <img src={`/api/requirements/${activeItem._id}/attachments/${previewAtt._id}/stream`} alt={previewAtt.name} className="max-h-72 mx-auto rounded-lg" />
                    ) : previewAtt.category === 'video' ? (
                      <video src={`/api/requirements/${activeItem._id}/attachments/${previewAtt._id}/stream`} controls className="w-full max-h-72 rounded-lg bg-black" />
                    ) : previewAtt.category === 'audio' ? (
                      <audio src={`/api/requirements/${activeItem._id}/attachments/${previewAtt._id}/stream`} controls className="w-full" />
                    ) : previewAtt.extension === '.pdf' ? (
                      <iframe src={`/api/requirements/${activeItem._id}/attachments/${previewAtt._id}/stream`} title={previewAtt.name} className="w-full h-72 bg-white rounded-lg" />
                    ) : null}
                  </div>
                )}

                {(activeItem.attachments || []).length === 0 ? (
                  <p className="text-xs text-black/45 text-center py-6 border border-dashed border-black/15 rounded-xl">
                    No files or links attached yet. Upload PDFs, JPGs, MP3s, MP4s, or paste Drive/Canva/Figma links.
                  </p>
                ) : (
                  <div className="divide-y divide-black/[0.06] rounded-xl border border-black/[0.08] overflow-hidden">
                    {activeItem.attachments.map((att) => {
                      const isLink = att.category === 'link' || att.storageProvider === 'external';
                      const canDel = true;
                      const canInlinePreview = ['image', 'video', 'audio'].includes(att.category) || att.extension === '.pdf';
                      return (
                        <div key={att._id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white hover:bg-[#FFF3E8]/35">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-[#F7F7F7] flex items-center justify-center shrink-0">
                              <AttIcon category={att.category} />
                            </div>
                            <div className="min-w-0">
                              <button
                                onClick={() => (isLink ? window.open(att.externalUrl, '_blank', 'noopener,noreferrer') : canInlinePreview && setPreviewAtt(att))}
                                className="text-xs font-bold text-[#101010] hover:text-[#FF6B00] truncate block text-left"
                              >
                                {att.name}
                              </button>
                              <p className="text-[10px] text-black/45 truncate">
                                By {att.uploadedByName || 'Team'} • {isLink ? att.linkDomain : formatBytes(att.size)} • {formatLocalDate(att.uploadedAt)}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {isLink ? (
                              <a href={att.externalUrl} target="_blank" rel="noopener noreferrer" className="p-1.5 rounded-lg hover:bg-indigo-50 text-indigo-600" title="Open Link">
                                <ExternalLink className="w-4 h-4" />
                              </a>
                            ) : (
                              <a href={`/api/requirements/${activeItem._id}/attachments/${att._id}/download`} className="p-1.5 rounded-lg hover:bg-emerald-50 text-emerald-600" title="Download">
                                <Download className="w-4 h-4" />
                              </a>
                            )}
                            {canDel && (
                              <button
                                onClick={() =>
                                  setConfirmDelete({
                                    type: 'attachment',
                                    reqId: activeItem._id,
                                    attId: att._id,
                                    label: att.name,
                                  })
                                }
                                className="p-1.5 rounded-lg hover:bg-red-50 text-red-600"
                                title="Delete attachment"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Live Team Updates Timeline */}
            <div className="lg:col-span-5 flex flex-col rounded-2xl bg-[#FAFAFA] border border-black/[0.08] overflow-hidden max-h-[68vh]">
              <div className="px-4 py-3 border-b border-black/[0.06] bg-white flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-[#101010]">Team Updates Timeline</h4>
                  <p className="text-[11px] text-black/45">Live for everyone & Superadmin</p>
                </div>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">Live</span>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {(activeItem.updates || []).slice().reverse().map((u, idx) => (
                  <div key={u._id || idx} className="flex items-start gap-2.5 bg-white p-3 rounded-xl border border-black/[0.05]">
                    <Avatar name={u.authorName || 'Team'} src={u.authorAvatarUrl} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-[#101010]">{u.authorName}</span>
                        {u.authorRole === 'superadmin' && (
                          <span className="px-1.5 py-0.5 rounded bg-[#101010] text-[#FF8C32] text-[9px] font-bold uppercase">
                            Superadmin
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-black/75 mt-1 leading-relaxed whitespace-pre-wrap">{u.message}</p>
                      <p className="text-[10px] text-black/40 mt-1">{formatLocalDateTime(u.createdAt)}</p>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={postUpdate} className="p-3 bg-white border-t border-black/[0.06] flex items-center gap-2">
                <input
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Post a client update or progress note..."
                  className="gp-input py-2 text-xs flex-1"
                  disabled={postingComment}
                />
                <button type="submit" disabled={postingComment || !comment.trim()} className="btn-orange py-2 px-3">
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDeleteConfirmed}
        loading={deleting}
        title={confirmDelete?.type === 'requirement' ? 'Delete Client Requirement?' : 'Delete Attachment?'}
        message={`Are you sure you want to permanently delete "${confirmDelete?.label}"?`}
        confirmLabel="Delete Permanently"
      />
    </div>
  );
}
