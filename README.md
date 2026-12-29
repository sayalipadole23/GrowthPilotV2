# GROWTHPILOT

**Internal Digital Marketing Agency Project & Media Management Platform**

GROWTHPILOT is a production-ready MERN (MongoDB, Express.js, React.js, Node.js) internal asset management, collaboration, and security monitoring platform designed specifically for digital marketing agencies.

---

## ✨ Key Features

- **Role-Based Access Control (2 Access Levels)**
  - **Superadmin**: Full visibility over all agency users, workspaces, projects, monthly analytics, immutable audit logs, security monitoring, storage management, and temporary onboarding credentials.
  - **Admin (Team Member)**: Unified dashboard for every regular team member with personal & shared folders, monthly project archive, real-time notifications, GrowthPilot AI, profile, and session settings. Security Monitoring, Global Activity Logs, IP tracking, and User Management are strictly hidden and blocked at the backend API layer.
- **First-Time Individual Account Activation**
  - Team members can initially log in using the organization's temporary onboarding username & password.
  - They are automatically routed to the **Account Activation** flow to create their own permanent individual identity (unique User ID, username, email, and bcrypt-hashed password) so every upload, edit, rename, and deletion is tracked individually.
  - Superadmin cannot be created via public signup.
- **Project, Folder & Subfolder Management**
  - Every account automatically receives a personal root folder with default subfolders:
    - `Instagram Reels`
    - `YouTube Videos`
    - `Client Projects`
    - `Social Media Creatives`
  - Organization-wide `Shared Projects` folder plus granular per-folder sharing (`View`, `Upload`, `Edit`, `Delete`, `Share`).
  - Create, rename, edit, move, copy, delete, search, filter, and sort files & folders.
- **Media Uploads, Previews & Streaming**
  - Drag-and-drop multi-file uploader with live progress bar (supports MP4, MOV, AVI, WEBM, JPG, JPEG, PNG, GIF, WEBP, PDF, ZIP, PSD, AI, DOCX, XLSX, PPTX, TXT, CSV).
  - Hybrid storage architecture: **Cloudinary**, **AWS S3**, or **Authenticated Local Storage** (never publicly exposed via static routes—served only through JWT + permission-verified streaming endpoints with HTTP Range support for video seeking).
- **Shared Folder Activity Tracking**
  - Real-time **Recent Activity** feed inside every accessible folder powered by Socket.IO.
  - Shows who uploaded, edited, renamed, moved, or deleted assets with local date & time (no IP/device info exposed to non-superadmins).
- **Superadmin Activity Logs & Security Monitoring**
  - Append-only, immutable `ActivityLog` collection (schema hooks block updates & deletions).
  - Tracks auth, file, folder, account, permission, and security events with server-captured IP (`trust proxy`), browser, OS, device, UTC timestamp, and status.
  - Search & filter by username, IP address, category, status, and date range, plus **Export to CSV** (with formula-injection escaping).
  - Security Dashboard showing login trends, active sessions (with force-revoke), unusual IP logins, recent deletions, and permission changes.
- **Monthly Project Management**
  - Automatically categorizes every upload by `uploadYear` and `uploadMonth`.
  - Interactive 12-month calendar grid with video/image/document breakdowns, contributor lists, and Superadmin user filtering.
- **GrowthPilot AI Assistant**
  - Dedicated in-app support assistant strictly scoped to GROWTHPILOT navigation, uploads, permissions, and troubleshooting.
  - Supports **OpenAI API** (`OPENAI_API_KEY`) and includes a built-in grounded platform knowledge fallback so it works out of the box even without an external key.
  - Persists chat history per user in MongoDB (`AIConversation`).
- **Real-Time Notifications & Global Search**
  - Socket.IO notifications for uploads, edits, renames, deletions, shares, new registrations, and security alerts.
  - `Ctrl + K` global search with date, file type, and sort filters strictly respecting folder permissions.

---

## 🏗️ Project Architecture

```text
GrowthPilot/
├── .env.example
├── package.json
├── README.md
├── server/
│   ├── server.js
│   ├── config/          # env, db, storage (local/cloudinary/s3), socket, aiKnowledge
│   ├── models/          # User, Folder, File, ActivityLog, Notification, Session, FolderPermission, AIConversation, OnboardingConfig
│   ├── middleware/      # auth, roles, upload (multer), validate (zod), sanitize, rateLimit, errorHandler
│   ├── utils/           # auditLogger, deviceParser, notifications, tokens, fileHelpers, ensureUserFolders, csvExport
│   ├── controllers/     # auth, user, session, folder, file, monthly, activity, notification, dashboard, search, ai
│   ├── routes/          # authRoutes, userRoutes, folderRoutes, fileRoutes, miscRoutes
│   └── scripts/seed.js  # Initial Superadmin, Shared Projects root, onboarding config
└── client/
    ├── index.html
    ├── vite.config.js
    ├── tailwind.config.js
    └── src/
        ├── api/         # Axios client
        ├── context/     # AuthContext, SocketContext, ToastContext
        ├── utils/       # Formatting & badge helpers
        ├── components/  # common, layout, ai, files
        └── pages/       # auth, shared, superadmin
```

---

## 🚀 Quick Start

### 1. Prerequisites
- **Node.js** 18+ (tested on Node 24)
- **MongoDB** (local `mongod` or a free **MongoDB Atlas** cluster)

### 2. Install Dependencies
```bash
npm run install:all
```

### 3. Configure Environment Variables
Copy `.env.example` to `server/.env` and update the values:
```bash
cp .env.example server/.env
```
Important variables:
- `MONGODB_URI` — Your MongoDB Atlas or local connection string.
- `JWT_SECRET` — Strong random string (32+ chars).
- `INITIAL_SUPERADMIN_*` — Initial Superadmin credentials used by `npm run seed`.
- `TEMP_ONBOARD_USERNAME` / `TEMP_ONBOARD_PASSWORD` — Temporary credentials that redirect new hires to individual account activation.
- `STORAGE_PROVIDER` — `local` (default, authenticated streaming), `cloudinary`, or `s3`.
- `OPENAI_API_KEY` — Optional; enables live OpenAI replies for GrowthPilot AI.

### 4. Seed Initial Database Records
```bash
npm run seed
```
This safely creates (idempotently):
1. The initial **Superadmin** account (and personal folders).
2. The organization-wide **Shared Projects** root folder.
3. The hashed **Temporary Team Onboarding Credentials**.

### 5. Run Development Servers
In two terminals:
```bash
# Terminal 1 — Backend API (http://localhost:5000)
npm run dev:server

# Terminal 2 — React Vite Frontend (http://localhost:5173)
npm run dev:client
```

### 6. Production Build
```bash
npm run build:client
NODE_ENV=production npm start
```
In production, Express serves the built `client/dist` SPA alongside `/api` and Socket.IO.

---

## 🔐 Default Local Seed Credentials (Change Immediately in Production!)

Unless overridden in `server/.env`, `npm run seed` uses:
- **Superadmin**: `superadmin` / `ChangeMe@2026!`
- **First-Time Team Onboarding**: `team.onboard` / `Welcome@GrowthPilot2026!` (redirects immediately to **Create Individual Account**)

---

## 🛡️ Security Highlights

- Passwords hashed with `bcryptjs` (salt rounds: 12).
- JWT stored in `HttpOnly`, `SameSite=Lax` cookies (`Secure` in production) and backed by a live `Session` collection so revoking a session or logging out from all devices takes effect immediately.
- `server/uploads/` is **never** exposed through `express.static`; every preview/download request is authenticated and permission-checked.
- `ActivityLog` enforces immutability via Mongoose pre-hooks blocking updates and deletes.
- Client IP is derived strictly from `req.ip` (respecting `TRUST_PROXY`)—never from client-supplied headers/body fields.
- Custom recursive NoSQL injection sanitizer removes `$` and `.` keys.
- `helmet`, strict `cors`, `express-rate-limit`, Zod request validation, and Multer extension/size validation protect every route.
- CSV export neutralizes formula injection characters (`=`, `+`, `-`, `@`).

---

## 🗄️ MongoDB Indexes

Core collections include indexed fields for performance:
- `User`: unique `username`, `email`, `userCode`; text index on `fullName`, `username`, `email`, `department`.
- `Folder`: compound `{ ownerId, parentId, isDeleted }`, `{ isShared, isDeleted }`, text index on `name`, `description`.
- `File`: compound `{ uploadYear, uploadMonth, isDeleted }`, `{ folderId, isDeleted, createdAt }`, `{ ownerId, isDeleted, createdAt }`, text index on `name`, `originalName`, `description`, `tags`, `clientName`.
- `ActivityLog`: `{ folderId, timestamp }`, `{ category, timestamp }`, `{ username, timestamp }`.
- `Notification`: `{ recipientId, isRead, createdAt }`.
- `Session`: `{ userId, isActive }` and TTL index on `expiresAt`.
- `FolderPermission`: unique compound `{ folderId, userId }`.
- `AIConversation`: `{ userId, updatedAt }`.
