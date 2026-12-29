import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Folder, Film, Image, Music, Link2, FileText, Palette, Archive, X, ArrowRight, Filter } from 'lucide-react';
import api from '../../api/client';
import Modal from '../common/Modal';
import { formatBytes, formatLocalDate } from '../../utils/format';

const TYPE_PILLS = [
  { id: 'all', label: 'All' },
  { id: 'video', label: 'Videos' },
  { id: 'image', label: 'Images' },
  { id: 'audio', label: 'Audio' },
  { id: 'link', label: 'Links' },
  { id: 'document', label: 'Documents' },
];

const DATE_PILLS = [
  { id: 'all', label: 'Any Date' },
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month' },
  { id: 'custom', label: 'Custom Range' },
];

const SORT_OPTIONS = [
  { id: 'recent', label: 'Recently Uploaded' },
  { id: 'edited', label: 'Recently Edited' },
  { id: 'name', label: 'Name (A-Z)' },
  { id: 'size', label: 'Largest First' },
];

function CategoryIcon({ category }) {
  if (category === 'video') return <Film className="w-4 h-4 text-[#FF6B00]" />;
  if (category === 'audio') return <Music className="w-4 h-4 text-pink-600" />;
  if (category === 'link') return <Link2 className="w-4 h-4 text-indigo-600" />;
  if (category === 'image') return <Image className="w-4 h-4 text-sky-600" />;
  if (category === 'design') return <Palette className="w-4 h-4 text-purple-600" />;
  if (category === 'archive') return <Archive className="w-4 h-4 text-amber-600" />;
  return <FileText className="w-4 h-4 text-emerald-600" />;
}

export default function GlobalSearchModal({ open, onClose }) {
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [sort, setSort] = useState('recent');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [results, setResults] = useState({ files: [], folders: [] });
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = { q: query, type, dateFilter, sort };
        if (dateFilter === 'custom') {
          if (startDate) params.startDate = startDate;
          if (endDate) params.endDate = endDate;
        }
        const { data } = await api.get('/search', { params });
        setResults({ files: data.files || [], folders: data.folders || [] });
      } catch {
        setResults({ files: [], folders: [] });
      } finally {
        setLoading(false);
      }
    }, 240);
    return () => clearTimeout(timer);
  }, [open, query, type, dateFilter, sort, startDate, endDate]);

  const goFolder = (id) => {
    onClose();
    navigate(`/folders/${id}`);
  };

  return (
    <Modal open={open} onClose={onClose} size="xl" title="Global Search" subtitle="Searches only folders & projects you have permission to access">
      <div className="space-y-4">
        <div className="relative">
          <Search className="w-5 h-5 text-[#FF6B00] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by project, folder, filename, tag, file type, or team member..."
            className="gp-input pl-11 pr-9 py-3 text-base"
          />
          {query && (
            <button onClick={() => setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-black/40 hover:text-black">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <Filter className="w-4 h-4 text-black/40 mr-1" />
          {TYPE_PILLS.map((p) => (
            <button
              key={p.id}
              onClick={() => setType(p.id)}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                type === p.id
                  ? 'bg-[#101010] text-white border-[#101010]'
                  : 'bg-white text-black/65 border-black/10 hover:border-[#FF6B00]/50'
              }`}
            >
              {p.label}
            </button>
          ))}
          <span className="h-4 w-px bg-black/10 mx-1" />
          {DATE_PILLS.map((d) => (
            <button
              key={d.id}
              onClick={() => setDateFilter(d.id)}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                dateFilter === d.id
                  ? 'bg-[#FF6B00] text-white border-[#FF6B00]'
                  : 'bg-white text-black/65 border-black/10 hover:border-[#FF6B00]/50'
              }`}
            >
              {d.label}
            </button>
          ))}
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="ml-auto rounded-lg border border-black/10 bg-white px-2.5 py-1 text-xs font-semibold text-black/70 outline-none focus:border-[#FF6B00]"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        {dateFilter === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-[#F7F7F7] border border-black/[0.06]">
            <label className="text-xs font-semibold text-black/60 flex items-center gap-2">
              From:
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="gp-input py-1.5 w-auto" />
            </label>
            <label className="text-xs font-semibold text-black/60 flex items-center gap-2">
              To:
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="gp-input py-1.5 w-auto" />
            </label>
          </div>
        )}

        {/* Results */}
        <div className="space-y-5 max-h-[50vh] overflow-y-auto pr-1">
          {loading ? (
            <div className="py-10 text-center text-sm text-black/45">Searching GROWTHPILOT...</div>
          ) : results.folders.length === 0 && results.files.length === 0 ? (
            <div className="py-10 text-center text-sm text-black/45">
              No matching folders or files found with your current permissions and filters.
            </div>
          ) : (
            <>
              {results.folders.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-black/45 mb-2">
                    Folders ({results.folders.length})
                  </h4>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {results.folders.map((f) => (
                      <button
                        key={f._id}
                        onClick={() => goFolder(f._id)}
                        className="flex items-center gap-3 p-3 rounded-xl border border-black/[0.07] hover:border-[#FF6B00]/50 hover:bg-[#FFF3E8]/40 text-left transition-all"
                      >
                        <div
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: f.color || '#FF6B00' }}
                        >
                          <Folder className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-[#101010] truncate">{f.name}</p>
                          <p className="text-[11px] text-black/50 truncate">Owner: {f.ownerId?.fullName || 'Team'}</p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-black/30" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.files.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-black/45 mb-2">
                    Files & Projects ({results.files.length})
                  </h4>
                  <div className="divide-y divide-black/[0.05] rounded-xl border border-black/[0.07] overflow-hidden">
                    {results.files.map((file) => (
                      <button
                        key={file._id}
                        onClick={() => file.folderId?._id && goFolder(file.folderId._id)}
                        className="w-full flex items-center gap-3 px-3.5 py-2.5 hover:bg-[#FFF3E8]/40 text-left transition-colors"
                      >
                        <div className="w-8 h-8 rounded-lg bg-[#F7F7F7] flex items-center justify-center shrink-0">
                          <CategoryIcon category={file.category} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[#101010] truncate">{file.name}</p>
                          <p className="text-[11px] text-black/50 truncate">
                            {file.folderId?.name || 'Folder'} • Uploaded by {file.uploadedBy?.fullName || 'Team'} •{' '}
                            {formatLocalDate(file.createdAt)}
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-black/45 shrink-0">{formatBytes(file.size)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
