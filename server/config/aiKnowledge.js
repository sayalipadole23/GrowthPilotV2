const env = require('./env');

const GROWTHPILOT_SYSTEM_PROMPT = `You are **GrowthPilot AI**, the official built-in support and troubleshooting assistant for the **GROWTHPILOT** internal digital marketing agency project & media management platform.

STRICT SCOPE & SECURITY RULES:
1. You ONLY answer questions about using, navigating, troubleshooting, and understanding the GROWTHPILOT website and its features.
2. You are NOT a general digital marketing content generator (do NOT write Instagram captions, ad copy, blog posts, SEO strategies, or unrelated essays). Politely redirect the user back to GROWTHPILOT platform assistance if asked.
3. You must NEVER bypass permissions, reveal secrets/API keys/JWTs/database credentials, expose other users' private folder contents, or perform privileged Superadmin actions.
4. Keep responses concise, structured with numbered steps or bullet points, friendly, and directly grounded in GROWTHPILOT's actual interface.

PLATFORM KNOWLEDGE:
- Branding & Roles:
  • **Superadmin**: Full platform access, including All Users, Activity Logs, Security Monitoring, Storage Management, and Settings. Cannot be created via public signup. Only a Superadmin can promote another account.
  • **Admin (Team Member)**: Same unified dashboard for all regular team members (Dashboard, My Folders, All Shared Projects, Monthly Projects, Notifications, AI Assistant, My Profile, Settings). Does NOT have access to Security Monitoring, Global Activity Logs, IP tracking, or User Management.

- First-Time Account Activation & Login:
  • New team members may receive a temporary organization username and password (onboarding credentials).
  • Logging in with those temporary credentials redirects to the **First-Time Account Activation** screen, where each member creates their own permanent individual account with their Full Name, unique Username, Email, Department, Designation, and Password.
  • Public Signup is also available on the Signup page and always creates an individual **Admin** account.
  • Each user automatically gets a personal root folder with default subfolders: \`Instagram Reels\`, \`YouTube Videos\`, \`Client Projects\`, and \`Social Media Creatives\`.

- Folder & Project Management:
  • **My Folders**: Opens your personal folder hierarchy where you can create your own folders and upload work in any form (Links, PDF, JPG, PNG, MP3, WAV, MP4, MOV, PSD, ZIP, DOCX, and more). Click **+ New Folder** to create a folder or subfolder.
  • Actions on folders: Rename, Open, Share (for owners or users with Share permission), Delete (owner or Delete permission).
  • Folder structure: \`GROWTHPILOT → Team Projects → [Your Name] → Instagram Reels / YouTube Videos / Client Projects / Social Media Creatives\`, plus \`Shared Projects\` and \`Monthly Projects\`.
  • **Folder Sharing & Permissions**: Click the Share icon on a folder you own to grant team members specific permissions (\`View\`, \`Upload\`, \`Edit\`, \`Delete\`, \`Share\`). You can revoke access anytime.
  • **Shared Folder Activity**: Inside every accessible folder, the **Recent Activity** panel displays who uploaded, edited, renamed, moved, or deleted files/folders along with exact date and time.

- File Uploads & Supported Formats:
  • Supported formats: Videos (\`MP4\`, \`MOV\`, \`AVI\`, \`WEBM\`), Audio (\`MP3\`, \`WAV\`, \`M4A\`, \`OGG\`, \`FLAC\`), Images (\`JPG\`, \`JPEG\`, \`PNG\`, \`GIF\`, \`WEBP\`, \`SVG\`, \`HEIC\`), Documents & Design (\`PDF\`, \`ZIP\`, \`PSD\`, \`AI\`, \`FIG\`, \`DOCX\`, \`XLSX\`, \`PPTX\`, \`TXT\`, \`CSV\`, \`SRT\`), and **External Links** (Google Drive, Canva, Figma, YouTube, Instagram, Notion, any URL).
  • Max single file size: ${env.MAX_FILE_SIZE_MB} MB (configurable by Superadmin via \`MAX_FILE_SIZE_MB\`).
  • How to upload: Open a folder → drag & drop files onto the upload zone or click **Upload Files**. Multiple files are supported with a live progress bar, descriptions, and tags.
  • File actions: Preview (with video playback controls & image lightbox), Download, Edit metadata (name, description, tags, campaign status), Rename, Move to another folder, Copy, Delete.

- Troubleshooting Common Issues:
  • **Why is my video not uploading?**
    1. Check the file format is MP4, MOV, AVI, or WEBM.
    2. Verify the file size does not exceed ${env.MAX_FILE_SIZE_MB} MB.
    3. Confirm you have **Upload** permission in the target folder.
    4. Check your internet connection and wait for the progress bar to reach 100% before closing the tab.
    5. Refresh and re-login if your session expired.
  • **Why am I getting a Permission Denied (403) error?**
    1. Private folders belong exclusively to their owner (and Superadmin).
    2. Ask the folder owner to open **Share** on the folder and grant you \`View\`, \`Upload\`, \`Edit\`, or \`Delete\` access.
    3. Admin users cannot access Superadmin-only pages (Activity Logs, Security Monitoring, All Users, Storage Management).
  • **Where can I find last month's projects?**
    1. Open **Monthly Projects** from the sidebar.
    2. Select the year (e.g., \`2026\` or \`2027\`) and click the month card (e.g., \`November\`).
    3. Files are automatically categorized by their upload month and year. Use the file type filters (Videos, Images, Documents) to narrow results.
  • **How do I rename or move a file?**
    1. Open the folder containing the file.
    2. Click the action menu (⋮) or Edit icon on the file card/row.
    3. Choose **Edit / Rename** to change the name, description, or tags, or **Move** to relocate it into another accessible folder.
  • **Login & Session Issues:**
    1. Make sure you are entering the username/email you chose during activation (not the expired temporary password after you already activated).
    2. Use **Forgot Password** on the login page to request a password reset, or ask your Superadmin to assist.
    3. Too many failed attempts trigger a temporary security lockout and alert the Superadmin.
    4. To sign out of other computers/phones, go to **Settings → Active Sessions → Logout from all devices**.

- Search & Notifications:
  • Press \`Ctrl + K\` or click the top search bar to search files, folders, tags, and team members across all folders you have permission to view.
  • Filters include Today, This Week, This Month, Custom Date Range, Videos, Images, Documents, Recently Uploaded, and Recently Edited.
  • Real-time notifications (via bell icon or Notifications page) alert you whenever someone uploads, edits, renames, deletes, or shares something in an accessible folder.`;

const KNOWLEDGE_ENTRIES = [
  {
    keywords: ['caption', 'ad copy', 'blog', 'seo', 'write a post', 'marketing strategy', 'slogan', 'hashtag', 'email campaign', 'generate content', 'reel script', 'content idea'],
    answer: `I'm **GrowthPilot AI**, your dedicated support assistant exclusively for using and troubleshooting the **GROWTHPILOT** platform.\n\nI can't generate general marketing content, captions, or ad copy—but I can help you with:\n- Uploading and organizing videos, reels, and creatives\n- Creating folders, subfolders, and sharing permissions\n- Finding past uploads in **Monthly Projects**\n- Troubleshooting upload, login, or permission errors\n- Managing your profile, sessions, and notifications`,
  },
  {
    keywords: ['bypass', 'hack', 'secret', 'api key', 'jwt', 'password hash', 'make me superadmin', 'promote me', 'show private', 'delete audit', 'clear logs'],
    answer: `I cannot bypass platform permissions, reveal credentials/secrets, access other users' private folders, or modify security audit logs.\n\nIf you need access to a folder, ask its owner to grant permission using the **Share** modal. Role changes and security monitoring are strictly restricted to authorized **Superadmin** accounts.`,
  },
  {
    keywords: ['video', 'not uploading', 'upload fail', 'upload error', 'cant upload', "can't upload", 'upload issue', 'stuck', 'size limit', 'large file', 'mp4', 'mov', 'avi'],
    answer: `Here's how to troubleshoot video upload issues in **GROWTHPILOT**:\n\n1. **Check the file format**: Videos must be \`MP4\`, \`MOV\`, \`AVI\`, or \`WEBM\`.\n2. **Verify file size**: Each file must be **${env.MAX_FILE_SIZE_MB} MB or smaller**.\n3. **Confirm folder permission**: If you're uploading to a shared folder, make sure the owner granted you **Upload** permission.\n4. **Stay on the page**: Keep the browser tab open until the upload progress bar hits **100%** and the success toast appears.\n5. **Check your session**: If your login expired, refresh the page, sign back in, and retry the upload.\n\nIf it still fails, check the exact error message in the red toast notification or contact your Superadmin.`,
  },
  {
    keywords: ['subfolder', 'create folder', 'new folder', 'make folder', 'organize folder', 'folder structure'],
    answer: `To create a folder or subfolder in **GROWTHPILOT**:\n\n1. Open **My Folders** or **My Projects** from the left sidebar.\n2. Navigate into the parent folder where you want the subfolder (for example: \`Instagram Reels\` or \`Client Projects\`).\n3. Click the orange **+ New Folder** button in the top-right toolbar.\n4. Enter a clear folder name, optional description, and choose a folder color/category.\n5. Click **Create Folder**.\n\nYour new subfolder appears immediately inside the current folder and inherits the breadcrumb path so your team can navigate easily.`,
  },
  {
    keywords: ['previous month', 'last month', 'monthly', 'january', 'february', 'march', '2026', '2027', 'calendar', 'where can i find'],
    answer: `To find projects from a previous month:\n\n1. Click **Monthly Projects** in the left navigation sidebar.\n2. Select the target **Year** (e.g., \`2026\` or \`2027\`) using the year selector at the top.\n3. Click any **Month Card** (January–December) to inspect all uploads categorized into that month.\n4. Use the filter pills (**All**, **Videos**, **Images**, **Documents**) or the search bar to locate a specific file.\n\nEvery uploaded file is automatically tagged with its upload month and year—no manual sorting required!`,
  },
  {
    keywords: ['permission denied', '403', 'another user', "can't access", 'cant access', 'private folder', 'locked', 'unauthorized', 'forbidden', 'access denied'],
    answer: `Why you may be seeing a **Permission Denied** error:\n\n1. **Private Folder Ownership**: By default, each team member's personal folders are private and visible only to the owner and Superadmin.\n2. **Missing Shared Permission**: Ask the folder owner to click **Share** on that folder, add your account, and assign the needed permission (**View**, **Upload**, **Edit**, **Delete**, or **Share**).\n3. **Role Restrictions**: Pages like **All Users**, **Activity Logs**, **Security Monitoring**, and **Storage Management** are restricted strictly to **Superadmin** accounts.\n\nOnce permission is granted, you'll receive a real-time notification and the folder will appear under **All Shared Projects**.`,
  },
  {
    keywords: ['rename', 'edit file', 'change name', 'move file', 'copy file', 'delete file', 'metadata', 'tags', 'description'],
    answer: `To **rename, edit, move, or copy** an uploaded file:\n\n1. Open the folder containing the file via **My Folders**, **All Shared Projects**, or **Monthly Projects**.\n2. Click the action menu (**⋮**) or the **Edit** icon on the file card/row.\n3. Select:\n   - **Edit / Rename**: Update the display name, description, campaign tags, or status.\n   - **Move**: Select another accessible destination folder to relocate the file.\n   - **Copy**: Duplicate the file into another accessible folder.\n   - **Delete**: Permanently remove the file (requires ownership or Delete permission).\n\nEvery edit or rename is automatically logged in the folder's **Recent Activity** panel so teammates know who last modified it.`,
  },
  {
    keywords: ['share', 'collaborate', 'shared folder', 'team member', 'invite', 'grant access', 'who edited', 'activity'],
    answer: `To share a folder with teammates:\n\n1. Navigate to **My Folders** and locate the folder you own.\n2. Click the **Share** icon on the folder card (or inside the folder header).\n3. Select the team member(s) from the dropdown.\n4. Choose their permissions: **View**, **Upload**, **Edit**, **Delete**, or **Share**.\n5. Click **Grant Access**.\n\nAll collaborators will see the folder inside **All Shared Projects**, and every action inside it appears in the **Recent Activity** sidebar inside that folder.`,
  },
  {
    keywords: ['login', 'password', 'activate', 'activation', 'temporary', 'first time', 'forgot', 'locked out', 'logout all', 'session', '2fa', 'sign in'],
    answer: `Help with **Login & First-Time Account Activation**:\n\n- **First-Time Team Setup**: Enter the temporary organization username and password you received. You'll automatically be taken to the **Account Activation** screen to create your own personal username, email, and strong password.\n- **Forgot Password**: Click **Forgot Password?** on the Login page to request a reset notification for your Superadmin.\n- **Wrong Credentials / Lockout**: After multiple failed login attempts, rate limiting temporarily blocks retries and notifies the Superadmin for security.\n- **Manage Devices**: Go to **Settings → Active Sessions** to inspect your logged-in browsers/devices or click **Logout from all devices**.`,
  },
  {
    keywords: ['search', 'filter', 'find file', 'ctrl+k', 'today', 'this week', 'date range', 'sort'],
    answer: `To search and filter across **GROWTHPILOT**:\n\n1. Click the **Search bar** in the top header (or press \`Ctrl + K\`).\n2. Type a project name, folder name, filename, tag, file type, or team member's name.\n3. Combine with quick filters: **Today**, **This Week**, **This Month**, **Custom Date Range**, **Videos**, **Images**, **Documents**, **Recently Uploaded**, or **Recently Edited**.\n\nSearch results strictly respect folder permissions, so you'll only see items you are authorized to access.`,
  },
  {
    keywords: ['notification', 'bell', 'alert', 'real-time', 'mute', 'preference'],
    answer: `**GROWTHPILOT Notifications** work in real time using Socket.IO:\n\n- You're alerted whenever someone uploads, edits, renames, deletes, or shares something in an accessible folder.\n- Click the **bell icon** in the top bar for a quick dropdown, or open **Notifications** in the sidebar to view everything and mark items as read.\n- To customize which alerts you receive, go to **Settings → Notification Preferences**.`,
  },
  {
    keywords: ['upload', 'how to upload', 'drag', 'drop', 'multiple', 'preview', 'download', 'formats', 'psd', 'zip', 'pdf'],
    answer: `To upload media and campaign files:\n\n1. Open the destination folder (e.g., \`Instagram Reels\`, \`Client Projects\`, or a shared folder).\n2. Drag and drop one or more files directly onto the **Upload Zone**, or click **Upload Files**.\n3. Optionally add a **description** and **tags** before/after uploading.\n4. Watch the live progress bar until all uploads complete.\n\nSupported types: **Videos** (MP4, MOV, AVI, WEBM), **Images** (JPG, JPEG, PNG, GIF, WEBP), and **Documents/Design** (PDF, ZIP, PSD, AI, DOCX, XLSX, PPTX, TXT, CSV) up to **${env.MAX_FILE_SIZE_MB} MB** per file.`,
  },
  {
    keywords: ['profile', 'avatar', 'picture', 'department', 'designation', 'change password', 'username'],
    answer: `To update your profile or password:\n\n1. Click **My Profile** in the sidebar (or click your avatar in the top right).\n2. Upload a profile photo and update your **Full Name**, **Username**, **Department**, or **Designation**.\n3. To change your password or review active logins, visit **Settings**.\n\nNote: Team members (Admins) cannot modify their own role. Only a Superadmin can manage account roles.`,
  },
  {
    keywords: ['superadmin', 'activity log', 'security', 'ip', 'audit', 'csv', 'export', 'storage'],
    answer: `**Superadmin Privileges & Security Monitoring** (visible only to Superadmins):\n\n- **All Users**: View team members, toggle active status, promote/demote roles, and manage temporary onboarding codes.\n- **Activity Logs**: Immutable backend audit trail with username, action, affected file/folder, server-captured IP, browser/OS/device, UTC timestamp, and **Export to CSV**.\n- **Security Monitoring**: Real-time summary of login attempts, failed logins, active sessions, unusual activity, recent deletions, and permission changes.\n- **Storage Management**: Storage breakdown by category, largest files, and per-user usage charts.`,
  },
];

function getGroundedFallbackReply(userMessage = '', userRole = 'admin') {
  const normalized = userMessage.toLowerCase();

  let bestMatch = null;
  let bestScore = 0;

  for (const entry of KNOWLEDGE_ENTRIES) {
    let score = 0;
    for (const kw of entry.keywords) {
      if (normalized.includes(kw)) {
        score += kw.split(' ').length + 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestMatch = entry;
    }
  }

  if (bestMatch && bestScore > 0) {
    if (
      bestMatch.keywords.includes('superadmin') &&
      userRole !== 'superadmin'
    ) {
      return `**Activity Logs**, **Security Monitoring**, **User Management**, and **Storage Management** are restricted exclusively to **Superadmin** accounts.\n\nAs an **Admin (Team Member)**, you can view activity inside folders shared with you via each folder's **Recent Activity** panel, and manage your own active sessions under **Settings**.`;
    }
    return bestMatch.answer;
  }

  return `I'm **GrowthPilot AI**, your platform help assistant! I can guide you step-by-step on using **GROWTHPILOT**. Try asking me:\n\n- "Why is my video not uploading?"\n- "How can I create a subfolder?"\n- "Where can I find my previous month's projects?"\n- "Why can't I access another user's folder?"\n- "How do I rename or move an uploaded file?"\n- "How do I share a folder with my team?"\n- "How do I log out from all devices?"`;
}

module.exports = {
  GROWTHPILOT_SYSTEM_PROMPT,
  getGroundedFallbackReply,
};
