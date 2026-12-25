
import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Storage, Query } from 'appwrite';
import { LogOut, Menu, X } from 'lucide-react';
import { auth } from '../appwrite/Auth';
import {
  account,
  client,
  databases,
  appwriteConfig,
} from '../appwrite/Client';
import logo from '../assets/icons/logo.png';
import { ComTutorNavItems } from '../Utils/constants';
import { useNotifications } from '../hooks/useNotifications';
import { NotificationBell } from './NotificationBell';
import { NotificationDropdown } from './NotificationDropdown';
import { notificationService } from '../services/notificationService';
import type { Notification } from '../types/notification';

interface TutorProfile {
  userId: string;
  name: string;
  avatarUrl: string;
}

const storage = new Storage(client);

const getInitials = (name: string) =>
  name.trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase()).join('') || 'T';

const ComTutorNav = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [userId, setUserId] = useState<string | undefined>();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [profile, setProfile] = useState<TutorProfile>({
    userId: '',
    name: 'Tutor',
    avatarUrl: '',
  });
  const [avatarFailed, setAvatarFailed] = useState(false);

  const { notifications, unreadCount, setNotifications } =
    useNotifications(userId);

  useEffect(() => {
    let isMounted = true;

    const loadTutorProfile = async () => {
      try {
        const accountUser = await account.get();

        if (!isMounted) return;

        const authenticatedUserId = accountUser.$id;
        setUserId(authenticatedUserId);

        setProfile({
          userId: authenticatedUserId,
          name: accountUser.name || 'Tutor',
          avatarUrl: '',
        });

        const response = await databases.listDocuments(
          appwriteConfig.databaseId,
          appwriteConfig.userCollectionId,
          [
            Query.equal('userId', authenticatedUserId),
            Query.limit(1),
          ]
        );

        if (!isMounted) return;

        const userDocument = response.documents[0];
        if (!userDocument) return;

        const tutorName =
          typeof userDocument.name === 'string' && userDocument.name.trim()
            ? userDocument.name.trim()
            : accountUser.name || 'Tutor';

        const avatarFileId =
          typeof userDocument.avatarUrl === 'string'
            ? userDocument.avatarUrl.trim()
            : '';

        let avatarPreviewUrl = '';

        if (avatarFileId) {
          try {
            avatarPreviewUrl = /^https?:\/\//i.test(avatarFileId)
              ? avatarFileId
              : storage.getFilePreview(
                  appwriteConfig.storageId,
                  avatarFileId
                ).toString();
          } catch (error) {
            console.error('Failed to generate tutor avatar URL:', error);
          }
        }

        if (!isMounted) return;

        setProfile({
          userId: authenticatedUserId,
          name: tutorName,
          avatarUrl: avatarPreviewUrl,
        });

        setAvatarFailed(false);
      } catch (error) {
        console.error('Failed to load tutor profile:', error);
      }
    };

    void loadTutorProfile();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? 'hidden' : '';

    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileMenuOpen]);

  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsNotificationOpen(false);
  }, [location.pathname]);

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

  const ProfileDetails = () => (
    <div className="group/profile flex min-w-0 items-center gap-3">
      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-indigo-100 bg-indigo-50 text-xs font-semibold text-indigo-700 transition-all duration-300 group-hover/profile:scale-105 group-hover/profile:shadow-md">
        {profile.avatarUrl && !avatarFailed ? (
          <img
            src={profile.avatarUrl}
            alt={`${profile.name} avatar`}
            className="h-full w-full object-cover transition-transform duration-500 group-hover/profile:scale-110"
            onError={() => setAvatarFailed(true)}
          />
        ) : (
          <span>{getInitials(profile.name)}</span>
        )}

        <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-slate-800 sm:text-sm">
          {profile.name}
        </p>
        <p className="mt-0.5 truncate text-[10px] text-slate-500">
          Community tutor
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Header */}
      <header className="fixed left-3 right-3 top-3 z-50 flex h-[68px] items-center justify-between rounded-2xl border border-slate-200/70 bg-white/90 px-4 shadow-[0_4px_20px_rgba(0,0,0,0.04)] backdrop-blur-xl animate-[headerEnter_450ms_cubic-bezier(0.22,1,0.36,1)] lg:hidden">
        <div className="flex min-w-0 items-center gap-3">
          <img
            src={logo}
            alt="LectCore"
            className="h-9 w-9 shrink-0 rounded-xl object-contain"
          />
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold tracking-tight text-slate-800">
              LectCore
            </h1>
            <p className="truncate text-[10px] font-medium text-slate-400">
              Community Tutor
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <NotificationBell
            unreadCount={unreadCount}
            onClick={() => setIsNotificationOpen((prev) => !prev)}
          />

          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-200/80 text-slate-600 transition-all duration-300 hover:border-indigo-200 hover:bg-indigo-50/50 hover:text-indigo-600 active:scale-90"
            aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? (
              <X size={19} className="animate-[navIcon_200ms_ease-out]" />
            ) : (
              <Menu size={19} className="animate-[navIcon_200ms_ease-out]" />
            )}
          </button>
        </div>
      </header>

      {/* Mobile Overlay */}
      <div
        className={`fixed inset-0 z-40 bg-slate-950/20 backdrop-blur-[2px] transition-all duration-300 lg:hidden ${
          isMobileMenuOpen
            ? 'visible opacity-100'
            : 'invisible pointer-events-none opacity-0'
        }`}
        onClick={() => setIsMobileMenuOpen(false)}
        aria-hidden={!isMobileMenuOpen}
      />

      {/* Mobile Sidebar */}
      <aside
        className={`scrollbar-hide fixed bottom-0 left-0 top-0 z-50 flex w-[285px] flex-col overflow-y-auto border-r border-slate-200/70 bg-white px-5 pb-5 pt-6 shadow-xl shadow-slate-900/5 transition-transform duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] lg:hidden ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="mb-7 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src={logo}
              alt="LectCore"
              className="h-10 w-10 rounded-xl object-contain"
            />
            <div>
              <h1 className="text-sm font-semibold text-slate-800">LectCore</h1>
              <p className="text-[10px] font-medium text-slate-400">Community Tutor</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(false)}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-all duration-200 hover:bg-slate-100 hover:text-slate-700 active:scale-90"
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Mobile Profile */}
        <div className={`mb-6 rounded-2xl border border-slate-100 bg-slate-50/70 p-3 transition-all duration-500 ${
          isMobileMenuOpen ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
        }`}>
          <ProfileDetails />
        </div>

        <div className="mb-4 px-3">
          <p className="text-[10px] font-semibold uppercase tracking-[1.5px] text-slate-400">
            Workspace
          </p>
        </div>

        <nav className="scrollbar-hide flex-1 space-y-1 overflow-y-auto">
          {ComTutorNavItems.map((item, index) => {
            const active = isActive(item.path);
            const Icon = item.icon;

            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNavigation(item.path)}
                style={{ transitionDelay: isMobileMenuOpen ? `${index * 35}ms` : '0ms' }}
                className={`group flex w-full cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-[13px] font-medium transition-all duration-300 active:scale-[0.98] ${
                  isMobileMenuOpen ? 'translate-x-0 opacity-100' : '-translate-x-3 opacity-0'
                } ${
                  active
                    ? 'border-indigo-100 bg-indigo-50/80 font-semibold text-indigo-700 shadow-sm'
                    : 'border-transparent text-slate-500 hover:translate-x-1 hover:bg-slate-50/80 hover:text-slate-800'
                }`}
              >
                <Icon
                  size={18}
                  strokeWidth={active ? 2.2 : 1.8}
                  className={`shrink-0 transition-all duration-300 group-hover:scale-110 ${
                    active ? 'text-indigo-600' : 'text-slate-400 group-hover:text-indigo-500'
                  }`}
                />
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-600 transition-all duration-300 ${
                  active ? 'scale-100 opacity-100' : 'scale-0 opacity-0'
                }`} />
              </button>
            );
          })}
        </nav>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="group flex w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 py-3 text-[13px] font-medium text-slate-500 transition-all duration-300 hover:translate-x-1 hover:bg-rose-50 hover:text-rose-600 active:scale-[0.98]"
          >
            <LogOut size={18} strokeWidth={1.8} className="transition-transform duration-300 group-hover:-translate-x-1" />
            <span>Sign out</span>
          </button>

          <p className="mt-4 px-3 text-[10px] text-slate-400">
            © {new Date().getFullYear()} LectCore
          </p>
        </div>
      </aside>

      {/* Desktop Sidebar */}
      <aside className="scrollbar-hide fixed bottom-4 left-4 top-4 z-40 hidden w-72 flex-col overflow-y-auto rounded-3xl border border-slate-200/70 bg-white/95 px-5 py-6 shadow-[0_4px_30px_rgba(0,0,0,0.03)] backdrop-blur-xl animate-[sidebarEnter_500ms_cubic-bezier(0.22,1,0.36,1)] lg:flex">
        <div className="mb-7 flex items-center justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={logo}
              alt="LectCore"
              className="h-10 w-10 shrink-0 rounded-xl object-contain"
            />
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold tracking-tight text-slate-800">
                LectCore
              </h1>
              <p className="text-[11px] font-medium text-slate-400">
                Community Tutor
              </p>
            </div>
          </div>

          <NotificationBell
            unreadCount={unreadCount}
            onClick={() => setIsNotificationOpen((prev) => !prev)}
          />
        </div>

        {/* Desktop Profile */}
        <div className="mb-6 rounded-2xl border border-slate-100 bg-slate-50/70 p-3 transition-all duration-300 hover:border-indigo-100 hover:bg-indigo-50/40 hover:shadow-sm">
          <ProfileDetails />
        </div>

        <div className="mb-4 px-3">
          <p className="text-[10px] font-semibold uppercase tracking-[1.5px] text-slate-400">
            Workspace
          </p>
        </div>

        <nav className="scrollbar-hide flex-1 space-y-1 overflow-y-auto">
          {ComTutorNavItems.map((item, index) => {
            const active = isActive(item.path);
            const Icon = item.icon;

            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                style={{ animationDelay: `${index * 45}ms` }}
                className={`group flex w-full cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-[13px] font-medium transition-all duration-300 animate-[navItemEnter_450ms_ease-out_both] ${
                  active
                    ? 'border-indigo-100 bg-indigo-50/80 font-semibold text-indigo-700 shadow-sm'
                    : 'border-transparent text-slate-500 hover:translate-x-1 hover:bg-slate-50/80 hover:text-slate-800'
                }`}
              >
                <Icon
                  size={18}
                  strokeWidth={active ? 2.2 : 1.8}
                  className={`shrink-0 transition-all duration-300 group-hover:scale-110 ${
                    active ? 'text-indigo-600' : 'text-slate-400 group-hover:text-indigo-500'
                  }`}
                />
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-600 transition-all duration-300 ${
                  active ? 'scale-100 opacity-100' : 'scale-0 opacity-0'
                }`} />
              </button>
            );
          })}
        </nav>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="group flex w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 py-3 text-[13px] font-medium text-slate-500 transition-all duration-300 hover:translate-x-1 hover:bg-rose-50 hover:text-rose-600"
          >
            <LogOut size={18} strokeWidth={1.8} className="transition-transform duration-300 group-hover:-translate-x-1" />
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

      <style>{`
        @keyframes navIcon {
          from { opacity: 0; transform: rotate(-25deg) scale(0.7); }
          to { opacity: 1; transform: rotate(0) scale(1); }
        }
        @keyframes headerEnter {
          from { opacity: 0; transform: translateY(-12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes sidebarEnter {
          from { opacity: 0; transform: translateX(-16px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes navItemEnter {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            scroll-behavior: auto !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>
    </>
  );
};

export default ComTutorNav;
