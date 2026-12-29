export function formatBytes(bytes = 0) {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, i);
  return `${val >= 100 ? val.toFixed(0) : val >= 10 ? val.toFixed(1) : val.toFixed(2)} ${units[i]}`;
}

export function formatLocalDate(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatLocalTime(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export function formatLocalDateTime(dateInput) {
  if (!dateInput) return '—';
  return `${formatLocalDate(dateInput)}, ${formatLocalTime(dateInput)}`;
}

export function formatRelativeTime(dateInput) {
  if (!dateInput) return '—';
  const diffMs = Date.now() - new Date(dateInput).getTime();
  const sec = Math.floor(diffMs / 1000);
  if (sec < 60) return 'Just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  return formatLocalDate(dateInput);
}

export function getInitials(name = 'GP') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export function getFileBadgeStyle(category = 'other') {
  switch (category) {
    case 'video':
      return { bg: 'bg-orange-50', text: 'text-[#E85D04]', border: 'border-orange-200', label: 'Video' };
    case 'audio':
      return { bg: 'bg-pink-50', text: 'text-pink-700', border: 'border-pink-200', label: 'Audio' };
    case 'link':
      return { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200', label: 'Link' };
    case 'image':
      return { bg: 'bg-sky-50', text: 'text-sky-700', border: 'border-sky-200', label: 'Image' };
    case 'design':
      return { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200', label: 'Design' };
    case 'archive':
      return { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', label: 'Archive' };
    case 'document':
      return { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', label: 'Document' };
    default:
      return { bg: 'bg-zinc-100', text: 'text-zinc-700', border: 'border-zinc-200', label: 'File' };
  }
}

export function getStatusBadgeStyle(status = 'draft') {
  switch (status) {
    case 'published':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'approved':
      return 'bg-orange-50 text-[#E85D04] border-orange-200';
    case 'in-review':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'archived':
      return 'bg-zinc-100 text-zinc-600 border-zinc-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export function getActionLabel(action = '') {
  return action
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function renderInlineMarkdown(text = '') {
  return text.split('\n');
}
