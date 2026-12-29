const path = require('path');
const Folder = require('../models/Folder');
const FolderPermission = require('../models/FolderPermission');

const ALLOWED_EXTENSIONS = new Set([
  // Videos
  '.mp4', '.mov', '.avi', '.webm', '.mkv', '.m4v', '.wmv', '.flv',
  // Audio
  '.mp3', '.wav', '.m4a', '.aac', '.ogg', '.opus', '.flac', '.wma',
  // Images
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.bmp', '.tif', '.tiff', '.heic', '.avif', '.ico',
  // Documents, Subtitles & Design & Archives
  '.pdf', '.zip', '.rar', '.7z', '.tar', '.gz',
  '.psd', '.ai', '.eps', '.indd', '.fig', '.sketch', '.xd', '.aep', '.prproj',
  '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.rtf', '.odt', '.ods', '.odp',
  '.txt', '.csv', '.json', '.xml', '.md', '.srt', '.vtt',
]);

function detectFileCategory(ext = '', mimeType = '') {
  const e = ext.toLowerCase();
  if (['.mp4', '.mov', '.avi', '.webm', '.mkv', '.m4v', '.wmv', '.flv'].includes(e) || mimeType.startsWith('video/')) {
    return 'video';
  }
  if (['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.opus', '.flac', '.wma'].includes(e) || mimeType.startsWith('audio/')) {
    return 'audio';
  }
  if (['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.bmp', '.tif', '.tiff', '.heic', '.avif', '.ico'].includes(e) || mimeType.startsWith('image/')) {
    return 'image';
  }
  if (['.psd', '.ai', '.eps', '.indd', '.fig', '.sketch', '.xd', '.aep', '.prproj'].includes(e)) {
    return 'design';
  }
  if (['.zip', '.rar', '.7z', '.tar', '.gz'].includes(e)) {
    return 'archive';
  }
  if (['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.rtf', '.odt', '.ods', '.odp', '.txt', '.csv', '.json', '.xml', '.md', '.srt', '.vtt'].includes(e)) {
    return 'document';
  }
  return 'other';
}

function sanitizeDisplayName(name = '') {
  return String(name)
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .trim()
    .slice(0, 180) || 'Untitled';
}

function isAllowedExtension(filename = '') {
  const ext = path.extname(filename).toLowerCase();
  return ALLOWED_EXTENSIONS.has(ext);
}

/**
 * Resolves effective permissions for a user on a folder (respecting inheritance).
 * Superadmin & folder owner get full permissions.
 */
async function resolveFolderPermissions(folderOrId, user) {
  const none = { view: false, upload: false, edit: false, delete: false, share: false, isOwner: false };
  if (!user || !folderOrId) return none;

  const folder = typeof folderOrId === 'string' || !folderOrId.ownerId
    ? await Folder.findOne({ _id: folderOrId, isDeleted: false })
    : folderOrId;

  if (!folder || folder.isDeleted) return none;

  const userId = (user._id || user.id).toString();
  const ownerIdStr = (folder.ownerId?._id || folder.ownerId)?.toString();
  const creatorIdStr = (folder.createdBy?._id || folder.createdBy)?.toString();
  const isOwner = ownerIdStr === userId;
  const isCreator = Boolean(creatorIdStr && creatorIdStr === userId);

  if (user.role === 'superadmin') {
    return { view: true, upload: true, edit: true, delete: true, share: true, isOwner };
  }

  if (isOwner) {
    return { view: true, upload: true, edit: true, delete: true, share: true, isOwner: true };
  }

  // Organization-wide shared root allows viewing & uploading (creating folders/files) by all team members
  if (folder.isOrgSharedRoot) {
    return { view: true, upload: true, edit: false, delete: false, share: false, isOwner: false };
  }

  const chain = [folder._id, ...(folder.ancestors || [])];
  const perms = await FolderPermission.find({
    folderId: { $in: chain },
    userId,
  });

  if (perms.length === 0) {
    // Check if any ancestor is the org shared root
    const hasOrgSharedAncestor = folder.ancestors?.length
      ? await Folder.exists({ _id: { $in: folder.ancestors }, isOrgSharedRoot: true, isDeleted: false })
      : null;
    if (hasOrgSharedAncestor) {
      return {
        view: true,
        upload: true,
        edit: Boolean(isCreator),
        delete: Boolean(isCreator),
        share: Boolean(isCreator),
        isOwner: Boolean(isCreator),
      };
    }
    return none;
  }

  const merged = { view: false, upload: false, edit: false, delete: false, share: false, isOwner: false };
  for (const p of perms) {
    if (p.permissions.view) merged.view = true;
    if (p.permissions.upload) merged.upload = true;
    if (p.permissions.edit) merged.edit = true;
    if (p.permissions.delete) merged.delete = true;
    if (p.permissions.share) merged.share = true;
  }
  if (merged.view && isCreator) {
    merged.upload = true;
    merged.edit = true;
    merged.delete = true;
  }
  return merged;
}

/**
 * Returns array of all ObjectIds of folders a user can view.
 * Returns null if user is superadmin (meaning unrestricted).
 */
async function getAccessibleFolderIds(user) {
  if (user.role === 'superadmin') return null;

  const userId = user._id || user.id;
  const [ownedFolders, orgSharedFolders, explicitPerms] = await Promise.all([
    Folder.find({ ownerId: userId, isDeleted: false }).select('_id'),
    Folder.find({ isOrgSharedRoot: true, isDeleted: false }).select('_id'),
    FolderPermission.find({ userId, 'permissions.view': true }).select('folderId'),
  ]);

  const directIds = new Set();
  ownedFolders.forEach((f) => directIds.add(f._id.toString()));
  orgSharedFolders.forEach((f) => directIds.add(f._id.toString()));
  explicitPerms.forEach((p) => directIds.add(p.folderId.toString()));

  if (directIds.size === 0) return [];

  // Include all descendants of explicitly shared or org-shared folders
  const sharedRoots = [
    ...orgSharedFolders.map((f) => f._id),
    ...explicitPerms.map((p) => p.folderId),
  ];

  if (sharedRoots.length > 0) {
    const descendants = await Folder.find({
      ancestors: { $in: sharedRoots },
      isDeleted: false,
    }).select('_id');
    descendants.forEach((f) => directIds.add(f._id.toString()));
  }

  return Array.from(directIds);
}

module.exports = {
  ALLOWED_EXTENSIONS,
  detectFileCategory,
  sanitizeDisplayName,
  isAllowedExtension,
  resolveFolderPermissions,
  getAccessibleFolderIds,
};
