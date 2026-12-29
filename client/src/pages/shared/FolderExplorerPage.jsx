import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Folder,
  FolderPlus,
  Share2,
  Edit3,
  Trash2,
  ChevronRight,
  Home,
  Search,
  UploadCloud,
  Link2,
  ExternalLink,
  LayoutGrid,
  List,
  Users,
  Download,
  Eye,
  FolderInput,
  Copy,
  ShieldAlert,
} from 'lucide-react';
import api, { getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import UploadDropzone from '../../components/files/UploadDropzone';
import FileCard from '../../components/files/FileCard';
import FilePreviewModal from '../../components/files/FilePreviewModal';
import CreateFolderModal from '../../components/files/CreateFolderModal';
import FileEditModal from '../../components/files/FileEditModal';
import MoveCopyFileModal from '../../components/files/MoveCopyFileModal';
import FolderShareModal from '../../components/files/FolderShareModal';
import FolderActivityPanel from '../../components/files/FolderActivityPanel';
import { formatBytes, formatLocalDate } from '../../utils/format';

export default function FolderExplorerPage({ mode = 'folder' }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isSuperadmin } = useAuth();
  const { socket, joinFolderRoom, leaveFolderRoom } = useSocket();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [folder, setFolder] = useState(null);
  const [breadcrumbs, setBreadcrumbs] = useState([]);
  const [subfolders, setSubfolders] = useState([]);
  const [files, setFiles] = useState([]);
  const [activities, setActivities] = useState([]);
  const [perms, setPerms] = useState({ view: true, upload: true, edit: true, delete: true, share: true });

  const [search, setSearch] = useState('');
  const [fileType, setFileType] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [order, setOrder] = useState('desc');
  const [viewMode, setViewMode] = useState('grid');
  const [showUpload, setShowUpload] = useState(false);
  const [uploadTab, setUploadTab] = useState('files');

  // Modals
  const [folderModal, setFolderModal] = useState({ open: false, edit: null });
  const [shareFolder, setShareFolder] = useState(null);
  const [previewFile, setPreviewFile] = useState(null);
  const [editFile, setEditFile] = useState(null);
  const [moveCopy, setMoveCopy] = useState({ open: false, file: null, mode: 'move' });
  const [confirmDelete, setConfirmDelete] = useState({ open: false, type: null, item: null });
  const [deleting, setDeleting] = useState(false);

  const loadFolder = useCallback(async () => {
    setLoading(true);
    setAccessDenied(false);
    try {
      if (mode === 'shared') {
        const { data } = await api.get('/folders/shared');
        setFolder(null);
        setBreadcrumbs([]);
        setSubfolders(data.folders || []);
        setFiles([]);
        setActivities([]);
        setPerms({ view: true, upload: false, edit: false, delete: false, share: false });
      } else if (mode === 'all-superadmin') {
        const { data } = await api.get('/folders?scope=all&parentId=null');
        setFolder(null);
        setBreadcrumbs([]);
        setSubfolders(data.folders || []);
        setFiles([]);
        setActivities([]);
        setPerms({ view: true, upload: true, edit: true, delete: true, share: true });
      } else if (mode === 'my-root' || (!id && mode === 'folder')) {
        const { data } = await api.get('/folders/my-root');
        setFolder(data.rootFolder);
        setBreadcrumbs([]);
        setSubfolders(data.subfolders || []);
        setFiles(data.files || []);
        setPerms(data.permissions);
        if (data.rootFolder?._id) {
          const detail = await api.get(`/folders/${data.rootFolder._id}`, {
            params: { sortBy, order, fileType, search },
          });
          setActivities(detail.data.recentActivity || []);
          setFiles(detail.data.files || []);
          setSubfolders(detail.data.subfolders || []);
        }
      } else if (id) {
        const { data } = await api.get(`/folders/${id}`, {
          params: { sortBy, order, fileType, search },
        });
        setFolder(data.folder);
        setBreadcrumbs(data.breadcrumbs || []);
        setSubfolders(data.subfolders || []);
        setFiles(data.files || []);
        setActivities(data.recentActivity || []);
        setPerms(data.permissions);
      }
    } catch (err) {
      if (err.response?.status === 403) {
        setAccessDenied(true);
      } else {
        toast.error(getApiError(err, 'Failed to load folder contents.'));
      }
    } finally {
      setLoading(false);
    }
  }, [mode, id, sortBy, order, fileType, search]);

  useEffect(() => {
    loadFolder();
  }, [loadFolder]);

  // Live Socket.IO shared folder activity updates
  useEffect(() => {
    const activeId = folder?._id;
    if (!activeId || !socket) return;
    joinFolderRoom(activeId);
    const handler = (evt) => {
      setActivities((prev) => [evt, ...prev].slice(0, 40));
    };
    socket.on('folder:activity', handler);
    return () => {
      socket.off('folder:activity', handler);
      leaveFolderRoom(activeId);
    };
  }, [folder?._id, socket, joinFolderRoom, leaveFolderRoom]);

  const executeDelete = async () => {
    const { type, item } = confirmDelete;
    if (!item) return;
    setDeleting(true);
    try {
      if (type === 'folder') {
        await api.delete(`/folders/${item._id}`);
        toast.success(`Folder "${item.name}" deleted.`);
      } else {
        await api.delete(`/files/${item._id}`);
        toast.success(`File "${item.name}" deleted.`);
      }
      setConfirmDelete({ open: false, type: null, item: null });
      loadFolder();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  if (accessDenied) {
    return (
      <div className="py-16">
        <EmptyState
          icon={ShieldAlert}
          title="Permission Denied"
          description="This is a private folder. Ask the folder owner to share it with you using the Share button to gain access."
          action={
            <button onClick={() => navigate('/my-folders')} className="btn-orange">
              Back to My Folders
            </button>
          }
        />
      </div>
    );
  }

  const pageTitle =
    mode === 'shared'
      ? 'All Shared Projects'
      : mode === 'all-superadmin'
      ? 'All Agency Projects & Workspaces'
      : folder?.name || 'My Folders';

  const canUploadHere = Boolean(folder && (perms.upload || perms.isOwner || isSuperadmin));
  const isOverviewListing = mode === 'shared' || mode === 'all-superadmin';

  return (
    <div className="space-y-6">
      {/* Header & Toolbar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 min-w-0">
        <div className="space-y-1.5 min-w-0 flex-1">
          {/* Breadcrumbs */}
          {!isOverviewListing && (
            <nav className="flex items-center flex-wrap gap-1 text-xs font-semibold text-black/50">
              <button
                onClick={() => navigate(isSuperadmin ? '/projects' : '/my-folders')}
                className="inline-flex items-center gap-1 hover:text-[#FF6B00] transition-colors"
              >
                <Home className="w-3.5 h-3.5" /> GROWTHPILOT
              </button>
              {breadcrumbs.map((crumb) => (
                <span key={crumb._id} className="inline-flex items-center gap-1">
                  <ChevronRight className="w-3.5 h-3.5 text-black/30" />
                  <button
                    onClick={() => navigate(`/folders/${crumb._id}`)}
                    className="hover:text-[#FF6B00] transition-colors truncate max-w-[140px]"
                  >
                    {crumb.name}
                  </button>
                </span>
              ))}
              {folder && (
                <span className="inline-flex items-center gap-1 text-[#101010]">
                  <ChevronRight className="w-3.5 h-3.5 text-black/30" />
                  <span className="truncate max-w-[180px]">{folder.name}</span>
                </span>
              )}
            </nav>
          )}
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#101010] truncate">{pageTitle}</h1>
            {folder?.isShared && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FFF3E8] text-[#E85D04] border border-orange-200 shrink-0">
                <Users className="w-3 h-3" /> Shared
              </span>
            )}
          </div>
          {folder?.description && <p className="text-sm text-black/55 max-w-2xl">{folder.description}</p>}
          {mode === 'shared' && (
            <p className="text-sm text-black/55">Agency-wide Shared Projects and folders shared with you by teammates.</p>
          )}
          {mode === 'all-superadmin' && (
            <p className="text-sm text-black/55">Every team member's root workspace and the agency Shared Projects folder.</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-full">
          {folder && (perms.share || perms.isOwner || isSuperadmin) && (
            <button onClick={() => setShareFolder(folder)} className="btn-outline">
              <Share2 className="w-4 h-4 text-[#FF6B00]" /> Share
            </button>
          )}
          {(canUploadHere || mode === 'all-superadmin' || mode === 'shared') && (
            <button onClick={() => setFolderModal({ open: true, edit: null })} className="btn-dark">
              <FolderPlus className="w-4 h-4" /> New Folder
            </button>
          )}
          {canUploadHere && (
            <>
              <button
                onClick={() => {
                  setUploadTab('link');
                  setShowUpload(true);
                }}
                className="btn-outline"
              >
                <Link2 className="w-4 h-4 text-indigo-600" /> Add Link
              </button>
              <button
                onClick={() => {
                  if (showUpload && uploadTab === 'files') {
                    setShowUpload(false);
                  } else {
                    setUploadTab('files');
                    setShowUpload(true);
                  }
                }}
                className="btn-orange"
              >
                <UploadCloud className="w-4 h-4" /> {showUpload && uploadTab === 'files' ? 'Hide Uploader' : 'Upload Work'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Collapsible Drag & Drop Uploader + Link Saver */}
      {showUpload && canUploadHere && folder && (
        <UploadDropzone
          key={uploadTab}
          initialTab={uploadTab}
          folderId={folder._id}
          onUploaded={() => {
            setShowUpload(false);
            loadFolder();
          }}
        />
      )}

      {/* Search / Filter / Sort Bar (inside folders) */}
      {!isOverviewListing && (
        <div className="gp-card p-3 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-black/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter inside this folder..."
              className="gp-input pl-9 py-2 text-xs"
            />
          </div>
          <select
            value={fileType}
            onChange={(e) => setFileType(e.target.value)}
            className="gp-input py-2 text-xs w-auto"
          >
            <option value="">All Work Types</option>
            <option value="video">Videos (MP4/MOV)</option>
            <option value="image">Images (JPG/PNG)</option>
            <option value="audio">Audio (MP3/WAV)</option>
            <option value="link">Links (URLs)</option>
            <option value="document">Documents (PDF/DOC)</option>
            <option value="design">Design (PSD/AI/FIG)</option>
            <option value="archive">Archives (ZIP/RAR)</option>
          </select>
          <select
            value={`${sortBy}:${order}`}
            onChange={(e) => {
              const [s, o] = e.target.value.split(':');
              setSortBy(s);
              setOrder(o);
            }}
            className="gp-input py-2 text-xs w-auto"
          >
            <option value="createdAt:desc">Newest First</option>
            <option value="createdAt:asc">Oldest First</option>
            <option value="name:asc">Name (A → Z)</option>
            <option value="name:desc">Name (Z → A)</option>
            <option value="size:desc">Largest Size</option>
            <option value="category:asc">File Type</option>
          </select>
          <div className="inline-flex rounded-xl border border-black/10 p-0.5 bg-[#F7F7F7]">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg ${viewMode === 'grid' ? 'bg-white shadow text-[#FF6B00]' : 'text-black/45'}`}
              title="Grid view"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg ${viewMode === 'list' ? 'bg-white shadow text-[#FF6B00]' : 'text-black/45'}`}
              title="List view"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <Spinner label="Loading workspace..." />
      ) : (
        <div className={`grid gap-6 ${!isOverviewListing ? 'xl:grid-cols-12' : ''}`}>
          <div className={!isOverviewListing ? 'xl:col-span-9 space-y-6' : 'space-y-6'}>
            {/* Folders Grid */}
            {subfolders.length > 0 && (
              <section className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-black/45">
                  Folders ({subfolders.length})
                </h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {subfolders.map((sub) => {
                    const isCreator = sub.createdBy === user?._id || sub.createdBy?._id === user?._id;
                    const subCanEdit =
                      isSuperadmin || sub.ownerId?._id === user?._id || isCreator || sub.effectivePermissions?.edit;
                    const subCanDelete =
                      !sub.isRoot &&
                      !sub.isOrgSharedRoot &&
                      (isSuperadmin || sub.ownerId?._id === user?._id || isCreator || sub.effectivePermissions?.delete);
                    const subCanShare =
                      isSuperadmin || sub.ownerId?._id === user?._id || isCreator || sub.effectivePermissions?.share;

                    return (
                      <div
                        key={sub._id}
                        className="group gp-card p-4 hover:shadow-card-hover hover:-translate-y-0.5 cursor-pointer flex flex-col justify-between"
                        onClick={() => navigate(`/folders/${sub._id}`)}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm"
                              style={{ backgroundColor: sub.color || '#FF6B00' }}
                            >
                              <Folder className="w-5 h-5 fill-white/20" />
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-sm font-bold text-[#101010] group-hover:text-[#FF6B00] transition-colors truncate">
                                {sub.name}
                              </h4>
                              <p className="text-[11px] text-black/50 truncate">
                                {sub.ownerId?.fullName || 'Agency'}
                              </p>
                            </div>
                          </div>
                          <div
                            className="flex items-center gap-0.5 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {subCanShare && (
                              <button
                                onClick={() => setShareFolder(sub)}
                                className="p-1.5 rounded-lg text-black/50 hover:bg-[#FFF3E8] hover:text-[#FF6B00] transition-colors"
                                title="Share folder"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {subCanEdit && (
                              <button
                                onClick={() => setFolderModal({ open: true, edit: sub })}
                                className="p-1.5 rounded-lg text-black/50 hover:bg-black/5 hover:text-black transition-colors"
                                title="Rename / Edit"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="mt-4 pt-2.5 border-t border-black/[0.05] flex items-center justify-between gap-2 text-[11px] text-black/50">
                          <span>
                            {sub.subfolderCount || 0} folders • {sub.fileCount || 0} files
                          </span>
                          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                            <span className="font-semibold">{formatBytes(sub.totalSize || 0)}</span>
                            {subCanDelete && (
                              <button
                                onClick={() => setConfirmDelete({ open: true, type: 'folder', item: sub })}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-red-600 bg-red-50/80 hover:bg-red-100 border border-red-200/70 transition-colors"
                                title="Delete folder"
                              >
                                <Trash2 className="w-3 h-3" /> Delete
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Files Section */}
            {!isOverviewListing && (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-black/45">
                    Files & Campaign Assets ({files.length})
                  </h3>
                </div>

                {files.length === 0 ? (
                  <EmptyState
                    icon={UploadCloud}
                    title={subfolders.length === 0 ? 'This folder is empty' : 'No work uploaded in this folder yet'}
                    description="Upload your work in any format — PDF, JPG, PNG, MP3, MP4, PSD, ZIP — or save links (Drive, Canva, Figma, YouTube)."
                    action={
                      canUploadHere && (
                        <div className="flex flex-wrap justify-center gap-2">
                          <button
                            onClick={() => {
                              setUploadTab('files');
                              setShowUpload(true);
                            }}
                            className="btn-orange"
                          >
                            <UploadCloud className="w-4 h-4" /> Upload Files
                          </button>
                          <button
                            onClick={() => {
                              setUploadTab('link');
                              setShowUpload(true);
                            }}
                            className="btn-outline"
                          >
                            <Link2 className="w-4 h-4 text-indigo-600" /> Add Link
                          </button>
                        </div>
                      )
                    }
                  />
                ) : viewMode === 'grid' ? (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {files.map((file) => {
                      const isUploader = file.uploadedBy?._id === user?._id;
                      return (
                        <FileCard
                          key={file._id}
                          file={file}
                          canEdit={isSuperadmin || perms.edit || perms.isOwner || isUploader}
                          canDelete={isSuperadmin || perms.delete || perms.isOwner || isUploader}
                          onPreview={setPreviewFile}
                          onEdit={setEditFile}
                          onMove={(f) => setMoveCopy({ open: true, file: f, mode: 'move' })}
                          onCopy={(f) => setMoveCopy({ open: true, file: f, mode: 'copy' })}
                          onDelete={(f) => setConfirmDelete({ open: true, type: 'file', item: f })}
                        />
                      );
                    })}
                  </div>
                ) : (
                  <div className="gp-card overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-[#FAFAFA] border-b border-black/[0.06] text-[11px] uppercase tracking-wider text-black/50">
                        <tr>
                          <th className="text-left px-4 py-3 font-bold">File Name</th>
                          <th className="text-left px-4 py-3 font-bold">Type</th>
                          <th className="text-left px-4 py-3 font-bold">Size</th>
                          <th className="text-left px-4 py-3 font-bold">Uploaded By</th>
                          <th className="text-left px-4 py-3 font-bold">Date</th>
                          <th className="text-right px-4 py-3 font-bold">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.05]">
                        {files.map((file) => {
                          const isUploader = file.uploadedBy?._id === user?._id;
                          const canEd = isSuperadmin || perms.edit || perms.isOwner || isUploader;
                          const canDel = isSuperadmin || perms.delete || perms.isOwner || isUploader;
                          return (
                            <tr key={file._id} className="hover:bg-[#FFF3E8]/40 transition-colors">
                              <td className="px-4 py-3 font-semibold text-[#101010] max-w-[260px] truncate">
                                <button onClick={() => setPreviewFile(file)} className="hover:text-[#FF6B00] truncate">
                                  {file.name}
                                </button>
                              </td>
                              <td className="px-4 py-3 uppercase text-xs font-bold text-black/50">{file.category}</td>
                              <td className="px-4 py-3 text-xs text-black/60">{file.category === 'link' ? file.linkDomain || 'URL' : formatBytes(file.size)}</td>
                              <td className="px-4 py-3 text-xs text-black/70">{file.uploadedBy?.fullName || 'Team'}</td>
                              <td className="px-4 py-3 text-xs text-black/50">{formatLocalDate(file.createdAt)}</td>
                              <td className="px-4 py-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button onClick={() => setPreviewFile(file)} className="p-1.5 rounded-lg hover:bg-black/5" title="Preview">
                                    <Eye className="w-4 h-4 text-[#FF6B00]" />
                                  </button>
                                  {file.category === 'link' ? (
                                    <a href={file.externalUrl} target="_blank" rel="noopener noreferrer" className="p-1.5 rounded-lg hover:bg-black/5" title="Open Link">
                                      <ExternalLink className="w-4 h-4 text-indigo-600" />
                                    </a>
                                  ) : (
                                    <a href={`/api/files/${file._id}/download`} className="p-1.5 rounded-lg hover:bg-black/5" title="Download">
                                      <Download className="w-4 h-4 text-emerald-600" />
                                    </a>
                                  )}
                                  {canEd && (
                                    <>
                                      <button onClick={() => setEditFile(file)} className="p-1.5 rounded-lg hover:bg-black/5" title="Edit">
                                        <Edit3 className="w-4 h-4 text-sky-600" />
                                      </button>
                                      <button onClick={() => setMoveCopy({ open: true, file, mode: 'move' })} className="p-1.5 rounded-lg hover:bg-black/5" title="Move">
                                        <FolderInput className="w-4 h-4 text-purple-600" />
                                      </button>
                                    </>
                                  )}
                                  <button onClick={() => setMoveCopy({ open: true, file, mode: 'copy' })} className="p-1.5 rounded-lg hover:bg-black/5" title="Copy">
                                    <Copy className="w-4 h-4 text-black/55" />
                                  </button>
                                  {canDel && (
                                    <button onClick={() => setConfirmDelete({ open: true, type: 'file', item: file })} className="p-1.5 rounded-lg hover:bg-red-50" title="Delete">
                                      <Trash2 className="w-4 h-4 text-red-600" />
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
              </section>
            )}

            {isOverviewListing && subfolders.length === 0 && (
              <EmptyState
                icon={Folder}
                title={mode === 'shared' ? 'No shared folders yet' : 'No folders created yet'}
                description={
                  mode === 'shared'
                    ? 'Folders that teammates share with you will appear here automatically.'
                    : 'Create your first workspace folder to get started.'
                }
              />
            )}
          </div>

          {/* Shared Folder Activity Panel */}
          {!isOverviewListing && (
            <div className="xl:col-span-3">
              <FolderActivityPanel activities={activities} />
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      <CreateFolderModal
        open={folderModal.open}
        editFolder={folderModal.edit}
        parentId={folder?._id || null}
        parentFolderName={folder?.name || ''}
        defaultLocation={mode === 'shared' ? 'shared' : folder?._id ? 'current' : 'personal'}
        onClose={() => setFolderModal({ open: false, edit: null })}
        onSaved={(savedFolder, meta) => {
          if (savedFolder && !meta?.isEdit && meta?.location !== 'current' && !isOverviewListing) {
            navigate(`/folders/${savedFolder._id}`);
          } else {
            loadFolder();
          }
        }}
      />

      <FolderShareModal folder={shareFolder} open={Boolean(shareFolder)} onClose={() => setShareFolder(null)} />

      <FilePreviewModal
        file={previewFile}
        open={Boolean(previewFile)}
        onClose={() => setPreviewFile(null)}
        canEdit={previewFile && (isSuperadmin || perms.edit || perms.isOwner || previewFile.uploadedBy?._id === user?._id)}
        canDelete={previewFile && (isSuperadmin || perms.delete || perms.isOwner || previewFile.uploadedBy?._id === user?._id)}
        onEdit={(f) => setEditFile(f)}
        onDelete={(f) => setConfirmDelete({ open: true, type: 'file', item: f })}
      />

      <FileEditModal file={editFile} open={Boolean(editFile)} onClose={() => setEditFile(null)} onSaved={loadFolder} />

      <MoveCopyFileModal
        file={moveCopy.file}
        mode={moveCopy.mode}
        open={moveCopy.open}
        onClose={() => setMoveCopy({ open: false, file: null, mode: 'move' })}
        onDone={loadFolder}
      />

      <ConfirmDialog
        open={confirmDelete.open}
        onClose={() => setConfirmDelete({ open: false, type: null, item: null })}
        onConfirm={executeDelete}
        loading={deleting}
        title={`Delete ${confirmDelete.type === 'folder' ? 'Folder' : 'File'}?`}
        message={
          confirmDelete.type === 'folder'
            ? `Are you sure you want to delete "${confirmDelete.item?.name}" and all subfolders and files inside it? This action cannot be undone.`
            : `Are you sure you want to permanently delete "${confirmDelete.item?.name}"?`
        }
        confirmLabel="Delete Permanently"
      />
    </div>
  );
}
