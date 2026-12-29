import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, Search, Bell, Sparkles, CheckCheck, Shield, Clock } from 'lucide-react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import Avatar from '../common/Avatar';
import { formatRelativeTime } from '../../utils/format';

export default function Topbar({ onMenuClick, onOpenSearch, onOpenAI, pageTitle = '' }) {
  const { user, isSuperadmin } = useAuth();
  const { unreadCount, setUnreadCount, connected } = useSocket();
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState([]);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onDocClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const toggleNotifications = async () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next) {
      setLoadingNotifs(true);
      try {
        const { data } = await api.get('/notifications');
        setNotifs((data.notifications || []).slice(0, 8));
        setUnreadCount(data.unreadCount || 0);
      } catch {
        // ignore
      } finally {
        setLoadingNotifs(false);
      }
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifs((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const openNotif = async (n) => {
    try {
      if (!n.isRead) {
        const { data } = await api.patch(`/notifications/${n._id}/read`);
        setUnreadCount(data.unreadCount ?? Math.max(0, unreadCount - 1));
      }
    } catch {
      // ignore
    }
    setNotifOpen(false);
    navigate(n.link || '/notifications');
  };

  return (
    <header className="sticky top-0 z-30 h-16 glass-panel border-b border-black/[0.06] px-4 sm:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0 flex-1 max-w-md">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-xl border border-black/10 bg-white text-[#101010] hover:border-[#FF6B00]/50 shrink-0"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          onClick={onOpenSearch}
          className="flex items-center gap-2.5 w-full min-w-0 rounded-xl border border-black/10 bg-white/90 px-3.5 py-2 text-sm text-black/45 hover:border-[#FF6B00]/50 transition-all text-left shadow-sm"
        >
          <Search className="w-4 h-4 shrink-0 text-[#FF6B00]" />
          <span className="truncate flex-1">{pageTitle ? `Search projects, reels, team...` : 'Search projects, files, folders...'}</span>
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-bold rounded bg-black/5 text-black/50 border border-black/10">
            Ctrl K
          </kbd>
        </button>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Live status indicator */}
        <div className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-black/[0.07] text-[11px] font-semibold text-black/60">
          <span className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'}`} />
          {connected ? 'Live' : 'Syncing'}
        </div>

        {/* AI Quick Button */}
        <button
          onClick={onOpenAI}
          className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-[#101010] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1C1C1C] transition-all"
          title="Open GrowthPilot AI Assistant"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#FF8C32]" />
          AI Help
        </button>

        {/* Notifications Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={toggleNotifications}
            className="relative p-2.5 rounded-xl bg-white border border-black/10 text-[#101010] hover:border-[#FF6B00]/50 transition-colors"
            aria-label="Notifications"
          >
            <Bell className="w-[18px] h-[18px]" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF6B00] text-white text-[10px] font-bold flex items-center justify-center shadow">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white border border-black/10 shadow-2xl overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-black/[0.06] flex items-center justify-between bg-[#FAFAFA]">
                <div>
                  <h4 className="text-sm font-bold text-[#101010]">Notifications</h4>
                  <p className="text-[11px] text-black/45">{unreadCount} unread</p>
                </div>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllRead}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF6B00] hover:text-[#E85D04]"
                  >
                    <CheckCheck className="w-3.5 h-3.5" /> Mark all
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-black/[0.05]">
                {loadingNotifs ? (
                  <div className="py-8 text-center text-xs text-black/45">Loading notifications...</div>
                ) : notifs.length === 0 ? (
                  <div className="py-8 text-center text-xs text-black/45">You're all caught up!</div>
                ) : (
                  notifs.map((n) => (
                    <button
                      key={n._id}
                      onClick={() => openNotif(n)}
                      className={`w-full text-left px-4 py-3 hover:bg-orange-50/40 transition-colors flex items-start gap-2.5 ${
                        !n.isRead ? 'bg-[#FFF3E8]/50' : ''
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                          n.isRead ? 'bg-black/15' : n.severity === 'danger' ? 'bg-red-500' : 'bg-[#FF6B00]'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#101010] truncate">{n.title}</p>
                        <p className="text-xs text-black/60 line-clamp-2 mt-0.5">{n.message}</p>
                        <p className="text-[10px] text-black/40 mt-1 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {formatRelativeTime(n.createdAt)}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
              <div className="px-4 py-2.5 border-t border-black/[0.06] bg-[#FAFAFA] text-center">
                <button
                  onClick={() => {
                    setNotifOpen(false);
                    navigate('/notifications');
                  }}
                  className="text-xs font-bold text-[#FF6B00] hover:text-[#E85D04]"
                >
                  View all notifications →
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Profile Pill */}
        <button
          onClick={() => navigate('/profile')}
          className="flex items-center gap-2.5 rounded-xl pl-1.5 pr-3 py-1.5 bg-white border border-black/10 hover:border-[#FF6B00]/50 transition-colors"
        >
          <Avatar name={user?.fullName} src={user?.avatarUrl} size="sm" />
          <div className="hidden md:block text-left leading-tight">
            <p className="text-xs font-bold text-[#101010] max-w-[120px] truncate">{user?.fullName}</p>
            <p className="text-[10px] font-semibold text-[#E85D04] flex items-center gap-0.5">
              {isSuperadmin && <Shield className="w-2.5 h-2.5" />}
              {isSuperadmin ? 'Superadmin' : user?.designation || 'Team Member'}
            </p>
          </div>
        </button>
      </div>
    </header>
  );
}
