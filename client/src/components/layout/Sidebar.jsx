import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  FolderOpen,
  Users,
  Share2,
  ClipboardList,
  CalendarRange,
  ScrollText,
  ShieldCheck,
  HardDrive,
  Bell,
  Sparkles,
  UserCircle,
  Settings,
  LogOut,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import Logo from '../common/Logo';
import Avatar from '../common/Avatar';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';

export default function Sidebar({ collapsed, setCollapsed, mobileOpen, setMobileOpen }) {
  const { user, isSuperadmin, logout } = useAuth();
  const { unreadCount } = useSocket();
  const navigate = useNavigate();

  const superadminNav = [
    { label: 'Dashboard', to: '/', icon: LayoutDashboard, end: true },
    { label: 'All Projects', to: '/projects', icon: FolderKanban },
    { label: 'Client Requirements', to: '/client-requirements', icon: ClipboardList },
    { label: 'All Users', to: '/superadmin/users', icon: Users },
    { label: 'Monthly Projects', to: '/monthly', icon: CalendarRange },
    { label: 'Activity Logs', to: '/superadmin/logs', icon: ScrollText },
    { label: 'Security Monitoring', to: '/superadmin/security', icon: ShieldCheck },
    { label: 'Storage Management', to: '/superadmin/storage', icon: HardDrive },
    { label: 'Notifications', to: '/notifications', icon: Bell, badge: unreadCount },
    { label: 'AI Assistant', to: '/ai-assistant', icon: Sparkles },
    { label: 'Settings', to: '/settings', icon: Settings },
  ];

  const adminNav = [
    { label: 'Dashboard', to: '/', icon: LayoutDashboard, end: true },
    { label: 'My Folders', to: '/my-folders', icon: FolderOpen },
    { label: 'Client Requirements', to: '/client-requirements', icon: ClipboardList },
    { label: 'All Shared Projects', to: '/shared', icon: Share2 },
    { label: 'Monthly Projects', to: '/monthly', icon: CalendarRange },
    { label: 'Notifications', to: '/notifications', icon: Bell, badge: unreadCount },
    { label: 'AI Assistant', to: '/ai-assistant', icon: Sparkles },
    { label: 'My Profile', to: '/profile', icon: UserCircle },
    { label: 'Settings', to: '/settings', icon: Settings },
  ];

  const navItems = isSuperadmin ? superadminNav : adminNav;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-[#101010] text-white border-r border-white/[0.08]">
      {/* Brand Header */}
      <div className={`h-16 flex items-center justify-between px-4 border-b border-white/[0.07] shrink-0`}>
        <div className="overflow-hidden">
          <Logo
            dark
            size="sm"
            showWordmark={isMobile || !collapsed}
            subtitle={isSuperadmin ? 'Superadmin Control' : 'Agency Workspace'}
          />
        </div>
        {isMobile ? (
          <button
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="p-1.5 rounded-lg text-white/45 hover:text-white hover:bg-white/10 transition-colors hidden lg:flex"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Role Pill */}
      {(isMobile || !collapsed) && (
        <div className="px-4 pt-4 pb-1">
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
              isSuperadmin
                ? 'bg-[#FF6B00]/15 text-[#FF8C32] border-[#FF6B00]/30'
                : 'bg-white/[0.06] text-white/70 border-white/10'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${isSuperadmin ? 'bg-[#FF6B00]' : 'bg-emerald-400'}`} />
            {isSuperadmin ? 'Superadmin Access' : 'Team Member'}
          </div>
        </div>
      )}

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => isMobile && setMobileOpen(false)}
              title={collapsed && !isMobile ? item.label : undefined}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'text-white shadow-orange'
                    : 'text-white/60 hover:text-white hover:bg-white/[0.06]'
                }`
              }
              style={({ isActive }) =>
                isActive
                  ? { background: 'linear-gradient(135deg, #FF8C32 0%, #FF6B00 55%, #E85D04 100%)' }
                  : undefined
              }
            >
              <Icon className="w-[18px] h-[18px] shrink-0" />
              {(isMobile || !collapsed) && <span className="truncate flex-1">{item.label}</span>}
              {item.badge > 0 && (
                <span
                  className={`${
                    collapsed && !isMobile
                      ? 'absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#FF6B00]'
                      : 'px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-white text-[#101010]'
                  }`}
                >
                  {collapsed && !isMobile ? '' : item.badge > 99 ? '99+' : item.badge}
                </span>
              )}
            </NavLink>
          );
        })}

        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-all duration-200 mt-2"
          title={collapsed && !isMobile ? 'Logout' : undefined}
        >
          <LogOut className="w-[18px] h-[18px] shrink-0" />
          {(isMobile || !collapsed) && <span>Logout</span>}
        </button>
      </nav>

      {/* Bottom User Card */}
      <div className="p-3 border-t border-white/[0.07] shrink-0">
        <button
          onClick={() => {
            navigate('/profile');
            if (isMobile) setMobileOpen(false);
          }}
          className="w-full flex items-center gap-2.5 rounded-xl p-2 hover:bg-white/[0.06] transition-colors text-left"
        >
          <Avatar name={user?.fullName} src={user?.avatarUrl} size="sm" />
          {(isMobile || !collapsed) && (
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-white truncate">{user?.fullName}</p>
              <p className="text-[11px] text-white/45 truncate">@{user?.username}</p>
            </div>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block fixed top-0 left-0 bottom-0 z-40 transition-all duration-300 ${
          collapsed ? 'w-[76px]' : 'w-[260px]'
        }`}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden flex">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-[270px] max-w-[84vw] h-full shadow-2xl">{renderContent(true)}</aside>
        </div>
      )}
    </>
  );
}
