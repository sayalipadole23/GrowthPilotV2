import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Trash2, Clock, ShieldAlert, UploadCloud, Share2, Info } from 'lucide-react';
import api, { getApiError } from '../../api/client';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import { formatLocalDateTime } from '../../utils/format';

function NotifIcon({ type = '', severity = 'info' }) {
  if (severity === 'danger' || type === 'security_alert') return <ShieldAlert className="w-5 h-5 text-red-500" />;
  if (type === 'file_upload') return <UploadCloud className="w-5 h-5 text-[#FF6B00]" />;
  if (type === 'folder_share') return <Share2 className="w-5 h-5 text-emerald-600" />;
  return <Info className="w-5 h-5 text-sky-600" />;
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const { setUnreadCount, latestNotification } = useSocket();
  const toast = useToast();
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/notifications${filter === 'unread' ? '?unreadOnly=true' : ''}`);
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [filter]);

  useEffect(() => {
    if (latestNotification) {
      setNotifications((prev) => [latestNotification, ...prev.filter((n) => n._id !== latestNotification._id)]);
    }
  }, [latestNotification]);

  const markRead = async (n) => {
    try {
      if (!n.isRead) {
        const { data } = await api.patch(`/notifications/${n._id}/read`);
        setNotifications((prev) => prev.map((x) => (x._id === n._id ? { ...x, isRead: true } : x)));
        setUnreadCount(data.unreadCount ?? 0);
      }
      if (n.link && n.link !== '/notifications') navigate(n.link);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((x) => ({ ...x, isRead: true })));
      setUnreadCount(0);
      toast.success('All notifications marked as read.');
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const remove = async (id) => {
    try {
      const { data } = await api.delete(`/notifications/${id}`);
      setNotifications((prev) => prev.filter((x) => x._id !== id));
      setUnreadCount(data.unreadCount ?? 0);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#101010]">Notifications</h1>
          <p className="text-sm text-black/55 mt-0.5">Real-time updates for uploads, edits, shares, and alerts.</p>
        </div>
        <div className="flex items-center gap-2">
          {['all', 'unread'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold capitalize border transition-all ${
                filter === f ? 'bg-[#101010] text-white border-[#101010]' : 'bg-white text-black/65 border-black/10'
              }`}
            >
              {f}
            </button>
          ))}
          <button onClick={markAllRead} className="btn-orange text-xs py-2">
            <CheckCheck className="w-4 h-4" /> Mark All Read
          </button>
        </div>
      </div>

      {loading ? (
        <Spinner label="Loading notifications..." />
      ) : notifications.length === 0 ? (
        <EmptyState icon={Bell} title="You're all caught up!" description="New real-time activity alerts will appear here immediately." />
      ) : (
        <div className="gp-card divide-y divide-black/[0.06] overflow-hidden">
          {notifications.map((n) => (
            <div
              key={n._id}
              className={`flex items-start gap-3.5 p-4 transition-colors hover:bg-[#FFF3E8]/35 ${
                !n.isRead ? 'bg-[#FFF3E8]/55' : 'bg-white'
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-white border border-black/[0.07] flex items-center justify-center shrink-0">
                <NotifIcon type={n.type} severity={n.severity} />
              </div>
              <button onClick={() => markRead(n)} className="text-left flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold text-[#101010]">{n.title}</p>
                  {!n.isRead && <span className="w-2 h-2 rounded-full bg-[#FF6B00] shrink-0" />}
                </div>
                <p className="text-sm text-black/65 mt-0.5">{n.message}</p>
                <p className="text-[11px] text-black/45 mt-1.5 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {formatLocalDateTime(n.createdAt)} • By {n.actorName}
                </p>
              </button>
              <button
                onClick={() => remove(n._id)}
                className="p-2 rounded-lg text-black/35 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                title="Dismiss"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
