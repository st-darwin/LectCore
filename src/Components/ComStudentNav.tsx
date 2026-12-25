
import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { LogOut, Menu, X, UserRound } from 'lucide-react';
import { Query, Storage } from 'appwrite';
import { auth } from '../appwrite/Auth';
import { account, databases, appwriteConfig } from '../appwrite/Client';
import logo from '../assets/icons/logo.png';
import { ComStudentNavItems } from '../Utils/constants';
import { useNotifications } from '../hooks/useNotifications';
import { NotificationBell } from './NotificationBell';
import { NotificationDropdown } from './NotificationDropdown';
import { notificationService } from '../services/notificationService';
import type { Notification } from '../types/notification';

const ComStudentNav = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [userId, setUserId] = useState('');
  const [userName, setUserName] = useState('Community Learner');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [avatarError, setAvatarError] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);

  const { notifications, unreadCount, setNotifications } = useNotifications(userId);

  useEffect(() => {
    const getCurrentUser = async () => {
      try {
        const user = await account.get();
        setUserId(user.$id);
        setUserName(user.name || 'Community Learner');

        const profile = await databases.listDocuments(
          appwriteConfig.databaseId,
          appwriteConfig.userCollectionId,
          [Query.equal('userId', user.$id), Query.limit(1)]
        );

        if (profile.documents.length > 0) {
          const userData = profile.documents[0];
          setUserName(userData.name || user.name || 'Community Learner');

          const storedAvatar = userData.avatarUrl || '';
          const avatarFileId = userData.avatarFileId || '';

          if (storedAvatar) {
            setAvatarUrl(storedAvatar);
          } else if (avatarFileId) {
            const storage = new Storage(account.client);
            const preview = storage.getFilePreview(
              appwriteConfig.storageId,
              avatarFileId
            );
            setAvatarUrl(preview.toString());
          }
        }
      } catch (error) {
        console.error('Failed to get user profile:', error);
      }
    };

    getCurrentUser();
  }, []);

  useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? 'hidden' : '';

    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileMenuOpen]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMobileMenuOpen(false);
        setIsNotificationOpen(false);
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
    setIsMobileMenuOpen(false);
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

      setIsNotificationOpen(false);
    } catch (error) {
      console.error('Failed to update notification:', error);
    }
  };

  const isActive = (path: string) => location.pathname === path;

  const initials = userName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  const UserAvatar = ({ size = 'h-10 w-10' }: { size?: string }) => (
    <div
      className={`${size} flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-indigo-50 text-xs font-semibold text-indigo-600`}
    >
      {avatarUrl && !avatarError ? (
        <img
          src={avatarUrl}
          alt={userName}
          className="h-full w-full object-cover"
          onError={() => setAvatarError(true)}
        />
      ) : initials ? (
        initials
      ) : (
        <UserRound size={18} />
      )}
    </div>
  );

  const NavigationItems = ({ mobile = false }: { mobile?: boolean }) => (
    <nav className="scrollbar-hide flex-1 space-y-1 overflow-y-auto">
      {ComStudentNavItems.map((item, index) => {
        const active = isActive(item.path);
        const Icon = item.icon;

        return (
          <button
            key={item.path}
            type="button"
            onClick={() => handleNavigation(item.path)}
            style={mobile ? { transitionDelay: `${index * 35}ms` } : undefined}
            className={`group flex w-full cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-[13px] font-medium transition-all duration-200 ${
              active
                ? 'border-indigo-100 bg-indigo-50/80 font-semibold text-indigo-700 shadow-sm'
                : 'border-transparent text-slate-500 hover:translate-x-0.5 hover:bg-slate-50 hover:text-slate-800'
            }`}
          >
            <Icon
              size={18}
              strokeWidth={active ? 2.2 : 1.8}
              className={
                active
                  ? 'text-indigo-600'
                  : 'text-slate-400 transition-colors group-hover:text-slate-600'
              }
            />

            <span>{item.label}</span>

            {active && (
              <span className="ml-auto h-1.5 w-1.5 rounded-full bg-indigo-600" />
            )}
          </button>
        );
      })}
    </nav>
  );

  const ProfileSection = () => (
    <div className="flex min-w-0 items-center gap-3 rounded-xl bg-slate-50/80 p-3">
      <UserAvatar size="h-10 w-10" />

      <div className="min-w-0 flex-1">
        <p className="truncate text-[12px] font-semibold text-slate-800">
          {userName}
        </p>
        <p className="mt-0.5 text-[10px] text-slate-400">
          Community Learner
        </p>
      </div>
    </div>
  );

  return (
    <>
      <style>
        {`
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
              transition-duration: 0.01ms !important;
              scroll-behavior: auto !important;
            }
          }
        `}
      </style>

      {/* Mobile Header */}
      <header className="fixed left-3 right-3 top-3 z-40 flex h-[68px] items-center justify-between rounded-2xl border border-slate-200/70 bg-white/90 px-4 shadow-sm backdrop-blur-xl transition-all duration-300 lg:hidden">
        <div className="flex min-w-0 items-center gap-3">
          <img
            src={logo}
            alt="LectCore"
            className="h-9 w-9 shrink-0 rounded-xl object-contain"
          />

          <div className="min-w-0">
            <h1 className="text-sm font-semibold tracking-tight text-slate-800">
              LectCore
            </h1>
            <p className="text-[10px] font-medium text-slate-400">
              Community Learner
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <NotificationBell
            unreadCount={unreadCount}
            onClick={() => setIsNotificationOpen((prev) => !prev)}
          />

          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-200/80 text-slate-600 transition-all duration-200 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600 active:scale-95"
            aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
          >
            <span
              className={`transition-transform duration-300 ${
                isMobileMenuOpen ? 'rotate-90' : 'rotate-0'
              }`}
            >
              {isMobileMenuOpen ? <X size={19} /> : <Menu size={19} />}
            </span>
          </button>
        </div>
      </header>

      {/* Mobile Overlay */}
      <div
        onClick={() => setIsMobileMenuOpen(false)}
        className={`fixed inset-0 z-40 bg-slate-950/20 backdrop-blur-[2px] transition-all duration-300 lg:hidden ${
          isMobileMenuOpen
            ? 'pointer-events-auto visible opacity-100'
            : 'pointer-events-none invisible opacity-0'
        }`}
      />

      {/* Mobile Sidebar */}
      <aside
        className={`fixed bottom-0 left-0 top-0 z-50 flex w-[285px] flex-col border-r border-slate-200/70 bg-white px-5 pb-5 pt-6 shadow-xl shadow-slate-900/5 transition-transform duration-300 ease-out lg:hidden ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src={logo}
              alt="LectCore"
              className="h-10 w-10 rounded-xl object-contain"
            />

            <div>
              <h1 className="text-sm font-semibold text-slate-800">
                LectCore
              </h1>
              <p className="text-[10px] font-medium text-slate-400">
                Community Learner
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(false)}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <div
          className={`mb-5 transition-all duration-500 ${
            isMobileMenuOpen
              ? 'translate-y-0 opacity-100'
              : 'translate-y-2 opacity-0'
          }`}
        >
          <ProfileSection />
        </div>

        <div className="mb-4 px-3">
          <p className="text-[10px] font-semibold uppercase tracking-[1.5px] text-slate-400">
            Workspace
          </p>
        </div>

        <div
          className={`flex min-h-0 flex-1 flex-col transition-all duration-500 ${
            isMobileMenuOpen
              ? 'translate-y-0 opacity-100'
              : 'translate-y-3 opacity-0'
          }`}
        >
          <NavigationItems mobile />
        </div>

        <div className="border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 py-3 text-[13px] font-medium text-slate-500 transition-all duration-200 hover:bg-rose-50 hover:text-rose-600 active:scale-[0.98]"
          >
            <LogOut size={18} strokeWidth={1.8} />
            <span>Sign out</span>
          </button>

          <p className="mt-4 px-3 text-[10px] text-slate-400">
            © {new Date().getFullYear()} LectCore
          </p>
        </div>
      </aside>

      {/* Desktop Sidebar */}
      <aside className="fixed bottom-4 left-4 top-4 z-40 hidden w-72 flex-col rounded-3xl border border-slate-200/70 bg-white/95 px-5 py-6 shadow-sm backdrop-blur-xl transition-all duration-300 animate-in fade-in slide-in-from-left-3 lg:flex">
        <div className="mb-7 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src={logo}
              alt="LectCore"
              className="h-10 w-10 rounded-xl object-contain"
            />

            <div>
              <h1 className="text-base font-semibold tracking-tight text-slate-800">
                LectCore
              </h1>
              <p className="text-[11px] font-medium text-slate-400">
                Community Learner
              </p>
            </div>
          </div>

          <NotificationBell
            unreadCount={unreadCount}
            onClick={() => setIsNotificationOpen((prev) => !prev)}
          />
        </div>

        <div className="mb-5 transition-all duration-300">
          <ProfileSection />
        </div>

        <div className="mb-4 px-3">
          <p className="text-[10px] font-semibold uppercase tracking-[1.5px] text-slate-400">
            Workspace
          </p>
        </div>

        <NavigationItems />

        <div className="border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 py-3 text-[13px] font-medium text-slate-500 transition-all duration-200 hover:bg-rose-50 hover:text-rose-600 active:scale-[0.98]"
          >
            <LogOut size={18} strokeWidth={1.8} />
            <span>Sign out</span>
          </button>

          <p className="mt-4 px-3 text-[10px] text-slate-400">
            © {new Date().getFullYear()} LectCore
          </p>
        </div>
      </aside>

      {/* Notification Dropdown */}
      <NotificationDropdown
        notifications={notifications}
        isOpen={isNotificationOpen}
        onClose={() => setIsNotificationOpen(false)}
        onNotificationClick={handleNotificationClick}
        onRefresh={() => {}}
      />
    </>
  );
};

export default ComStudentNav;
