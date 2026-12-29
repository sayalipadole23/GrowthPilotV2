const Folder = require('../models/Folder');
const User = require('../models/User');

const DEFAULT_SUBFOLDERS = [
  { name: 'Instagram Reels', category: 'reels', color: '#FF6B00', description: 'Short-form vertical videos, edits, and reel exports' },
  { name: 'YouTube Videos', category: 'videos', color: '#E85D04', description: 'Long-form YouTube edits, thumbnails, and raw footage' },
  { name: 'Client Projects', category: 'client', color: '#1C1C1C', description: 'Client campaign deliverables, briefs, and revisions' },
  { name: 'Social Media Creatives', category: 'creatives', color: '#FF8C32', description: 'Carousels, static posts, stories, and ad banners' },
];

async function ensureUserFolders(user) {
  if (user.rootFolderId) {
    const exists = await Folder.findOne({ _id: user.rootFolderId, isDeleted: false });
    if (exists) return exists;
  }

  const root = await Folder.create({
    name: user.fullName,
    description: `Personal workspace folder for ${user.fullName}`,
    color: '#FF6B00',
    category: 'personal',
    ownerId: user._id,
    parentId: null,
    ancestors: [],
    isRoot: true,
    isShared: false,
    createdBy: user._id,
    lastModifiedBy: user._id,
  });

  const subDocs = DEFAULT_SUBFOLDERS.map((sub) => ({
    ...sub,
    ownerId: user._id,
    parentId: root._id,
    ancestors: [root._id],
    isRoot: false,
    isShared: false,
    createdBy: user._id,
    lastModifiedBy: user._id,
  }));

  await Folder.insertMany(subDocs);

  await User.findByIdAndUpdate(user._id, { rootFolderId: root._id });
  user.rootFolderId = root._id;
  return root;
}

module.exports = { ensureUserFolders, DEFAULT_SUBFOLDERS };
