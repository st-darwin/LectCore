
import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { LogOut, Menu, X, UserRound } from 'lucide-react';
import { Query, Storage } from 'appwrite';
import { auth } from '../appwrite/Auth';
import { account, client, databases, appwriteConfig } from '../appwrite/Client';
import { StudentNavItems } from '../Utils/constants';
import logo from '../assets/icons/logo.png';
import { useNotifications } from '../hooks/useNotifications';
import { NotificationBell } from '../Components/NotificationBell';
import { NotificationDropdown } from '../Components/NotificationDropdown';
import { notificationService } from '../services/notificationService';
import { type Notification } from '../types/notification';

const storage = new Storage(client);

export default function StudentNav() {
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userId, setUserId] = useState<string | undefined>();
  const [userName, setUserName] = useState('Student');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  useEffect(() => {
    let active = true;

    const loadUserProfile = async () => {
      try {
        const accountUser = await account.get();

        if (!active) return;

        setUserId(accountUser.$id);
        setUserName(accountUser.name || 'Student');

        const response = await databases.listDocuments(
          appwriteConfig.databaseId,
          appwriteConfig.userCollectionId,
          [
            Query.equal('userId', accountUser.$id),
            Query.limit(1),
          ]
        );

        if (!active || !response.documents.length) return;

        const profile = response.documents[0];
        const name = profile.name as string | undefined;
        const avatar = profile.avatarUrl as string | undefined;

        if (name) setUserName(name);

        if (avatar) {
          if (avatar.startsWith('http://') || avatar.startsWith('https://')) {
            setAvatarUrl(avatar);
          } else {
            const preview = storage.getFilePreview(
              appwriteConfig.storageId,
              avatar
            );

            setAvatarUrl(preview.toString());
          }
        }
      } catch (error) {
        console.error('Failed to load student profile:', error);
      }
    };

    loadUserProfile();

    return () => {
      active = false;
    };
  }, []);

  const { notifications, unreadCount, setNotifications } = useNotifications(userId);

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : '';

    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setIsDropdownOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
        setIsDropdownOpen(false);
      }
    };

    window.addEventListener('keydown', handleEscape);

    return () => window.removeEventListener('keydown', handleEscape);
  }, []);

  const handleLogout = async () => {
    try {
      await auth.logoutUser();
      navigate('/login');
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  const handleNavigation = (path: string) => {
    navigate(path);
    setMobileMenuOpen(false);
  };

  const handleNotificationClick = async (notification: Notification) => {
    try {
      if (!notification.isRead) {
        await notificationService.markAsRead(notification.$id);

        setNotifications((prev) =>
          prev.map((item) =>
            item.$id === notification.$id
              ? { ...item, isRead: true }
              : item
          )
        );
      }

      setIsDropdownOpen(false);
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  };

  const getInitials = () => {
    return userName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase();
  };

  const ProfileAvatar = ({ size = 'w-10 h-10' }: { size?: string }) => (
    <div className={`${size} shrink-0 rounded-2xl overflow-hidden bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 font-semibold text-xs`}>
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={userName}
          className="w-full h-full object-cover"
          onError={() => setAvatarUrl('')}
        />
      ) : (
        getInitials() || <UserRound size={18} />
      )}
    </div>
  );

  return (
    <>
      {/* Mobile Header */}
      <header className="lg:hidden fixed top-3 inset-x-3 sm:inset-x-6 z-50 bg-white/85 backdrop-blur-xl border border-slate-200/60 rounded-2xl px-4 sm:px-6 py-2.5 flex items-center justify-between shadow-[0_4px_20px_rgba(0,0,0,0.04)] animate-[headerEnter_500ms_cubic-bezier(0.22,1,0.36,1)]">
        <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
            <img src={logo} className="w-full h-full rounded-xl object-cover" alt="LectCore" />
          </div>

          <div className="min-w-0">
            <span className="font-semibold text-slate-800 tracking-tight block text-xs sm:text-sm truncate">
              LectCore
            </span>
            <span className="text-[10px] sm:text-xs text-indigo-600 font-medium tracking-wide block truncate">
              Student Portal
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <NotificationBell
            unreadCount={unreadCount}
            onClick={() => setIsDropdownOpen((prev) => !prev)}
          />

          <button
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="p-2 sm:p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 transition-all duration-300 cursor-pointer active:scale-90"
            aria-label="Toggle Menu"
            aria-expanded={mobileMenuOpen}
          >
            <span className="block transition-transform duration-300">
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </span>
          </button>
        </div>
      </header>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-slate-900/25 backdrop-blur-sm flex flex-col pt-20 sm:pt-24 px-3 sm:px-6 pb-6 items-center animate-[overlayEnter_250ms_ease-out]"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-white/95 backdrop-blur-2xl border border-slate-200/85 rounded-3xl p-4 sm:p-6 shadow-[0_20px_60px_rgba(0,0,0,0.12)] flex flex-col max-h-[calc(100vh-7rem)] overflow-y-auto scrollbar-hide animate-[menuEnter_400ms_cubic-bezier(0.16,1,0.3,1)]"
            onClick={(event) => event.stopPropagation()}
          >
            {/* Mobile Profile */}
            <div className="flex items-center gap-3 px-2 pb-5 mb-3 border-b border-slate-100">
              <ProfileAvatar size="w-11 h-11" />

              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-800 truncate">
                  {userName}
                </p>
                <p className="text-xs text-slate-400">
                  Student Account
                </p>
              </div>
            </div>

            <nav className="space-y-1.5 flex-1">
              {StudentNavItems.map((item, index) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;

                return (
                  <button
                    key={item.path}
                    onClick={() => handleNavigation(item.path)}
                    style={{ animationDelay: `${index * 45}ms` }}
                    className={`w-full flex items-center justify-between px-4 py-3.5 sm:py-4 rounded-2xl text-sm sm:text-base font-medium transition-all duration-300 cursor-pointer active:scale-[0.98] animate-[navItemEnter_400ms_cubic-bezier(0.16,1,0.3,1)_both] ${
                      isActive
                        ? 'bg-indigo-50 text-indigo-600 border border-indigo-100/60 font-semibold shadow-sm'
                        : 'hover:bg-slate-50 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                      <Icon
                        size={20}
                        className={`shrink-0 transition-transform duration-300 ${
                          isActive ? 'text-indigo-600' : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </div>

                    {isActive && (
                      <div className="w-2 h-2 rounded-full bg-indigo-600 shrink-0 animate-[activeDot_300ms_ease-out]" />
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="pt-4 mt-4 border-t border-slate-100">
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 sm:gap-4 px-4 py-3.5 sm:py-4 rounded-2xl text-sm sm:text-base font-medium text-rose-500 hover:bg-rose-50/60 transition-all duration-300 cursor-pointer active:scale-[0.98]"
              >
                <LogOut size={20} className="shrink-0" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex fixed left-4 top-4 bottom-4 w-72 bg-white/70 backdrop-blur-2xl border border-slate-200/60 rounded-3xl flex-col justify-between p-6 text-slate-600 shadow-[0_4px_30px_rgba(0,0,0,0.02)] z-20 overflow-y-auto scrollbar-hide animate-[sidebarEnter_550ms_cubic-bezier(0.22,1,0.36,1)]">
        <div>
          {/* Brand and Notifications */}
          <div className="flex items-center justify-between mb-8 px-2">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-2xl flex items-center justify-center">
                <img src={logo} className="w-full h-full rounded-xl object-cover" alt="LectCore" />
              </div>

              <div>
                <span className="font-semibold text-slate-800 tracking-tight block text-sm">
                  LectCore
                </span>
                <span className="text-[10px] text-indigo-600 font-medium tracking-wide">
                  Student Portal
                </span>
              </div>
            </div>

            <NotificationBell
              unreadCount={unreadCount}
              onClick={() => setIsDropdownOpen((prev) => !prev)}
            />
          </div>

          {/* Navigation */}
          <nav className="space-y-1.5">
            {StudentNavItems.map((item, index) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;

              return (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  style={{ animationDelay: `${index * 45}ms` }}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-sm font-medium transition-all duration-300 cursor-pointer group animate-[navItemEnter_450ms_cubic-bezier(0.16,1,0.3,1)_both] ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-600 border border-indigo-100/60 font-semibold shadow-sm'
                      : 'hover:bg-slate-50/80 text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      size={18}
                      className={`shrink-0 transition-all duration-300 group-hover:scale-110 group-hover:-translate-y-0.5 ${
                        isActive
                          ? 'text-indigo-600'
                          : 'text-slate-400 group-hover:text-slate-600'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </div>

                  {isActive && (
                    <div className="w-1.5 h-1.5 rounded-full bg-indigo-600 shrink-0 animate-[activeDot_300ms_ease-out]" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Profile and Logout */}
        <div className="pt-5 mt-6 border-t border-slate-100">
          <div className="flex items-center gap-3 px-2 mb-4 min-w-0">
            <ProfileAvatar size="w-10 h-10" />

            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-800 truncate">
                {userName}
              </p>
              <p className="text-[11px] text-slate-400">
                Student Account
              </p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-medium text-rose-500 hover:bg-rose-50/60 transition-all duration-300 cursor-pointer group"
          >
            <LogOut size={18} className="shrink-0 transition-transform duration-300 group-hover:-translate-x-1" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Notification Dropdown */}
      <NotificationDropdown
        notifications={notifications}
        isOpen={isDropdownOpen}
        onClose={() => setIsDropdownOpen(false)}
        onNotificationClick={handleNotificationClick}
        onRefresh={() => {}}
      />

      {/* Animations and Scrollbar */}
      <style>{`
        @keyframes headerEnter {
          from {
            opacity: 0;
            transform: translateY(-14px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes sidebarEnter {
          from {
            opacity: 0;
            transform: translateX(-24px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        @keyframes overlayEnter {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes menuEnter {
          from {
            opacity: 0;
            transform: translateY(-18px) scale(0.97);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @keyframes navItemEnter {
          from {
            opacity: 0;
            transform: translateY(9px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes activeDot {
          from { transform: scale(0); }
          to { transform: scale(1); }
        }

        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }

        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }

        @media (prefers-reduced-motion: reduce) {
          *,
          *::before,
          *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            scroll-behavior: auto !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>
    </>
  );
}
