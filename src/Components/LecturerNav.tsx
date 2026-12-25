
import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Storage, Query } from 'appwrite';
import { LogOut, Menu, X } from 'lucide-react';
import { auth } from '../appwrite/Auth';
import { account, client, databases, appwriteConfig } from '../appwrite/Client';
import logo from '../assets/icons/logo.png';
import { LecturerNavItems } from '../Utils/constants';
import { useNotifications } from '../hooks/useNotifications';
import { NotificationBell } from '../Components/NotificationBell';
import { NotificationDropdown } from '../Components/NotificationDropdown';
import { notificationService } from '../services/notificationService';
import { type Notification } from '../types/notification';

interface LecturerProfile {
  userId: string;
  name: string;
  avatarUrl: string;
}

const storage = new Storage(client);

const getInitials = (name: string) =>
  name.trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase()).join('') || 'L';

export default function LecturerNav() {
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userId, setUserId] = useState<string | undefined>();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [profile, setProfile] = useState<LecturerProfile>({
    userId: '',
    name: 'Lecturer',
    avatarUrl: '',
  });
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const loadLecturerProfile = async () => {
      try {
        const accountUser = await account.get();
        if (!isMounted) return;

        const authenticatedUserId = accountUser.$id;
        setUserId(authenticatedUserId);

        setProfile({
          userId: authenticatedUserId,
          name: accountUser.name || 'Lecturer',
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

        const lecturerName =
          typeof userDocument.name === 'string' && userDocument.name.trim()
            ? userDocument.name.trim()
            : accountUser.name || 'Lecturer';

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
            console.error('Failed to generate lecturer avatar URL:', error);
          }
        }

        if (!isMounted) return;

        setProfile({
          userId: authenticatedUserId,
          name: lecturerName,
          avatarUrl: avatarPreviewUrl,
        });
        setAvatarFailed(false);
      } catch (error) {
        console.error('Failed to load lecturer profile:', error);
      }
    };

    void loadLecturerProfile();

    return () => {
      isMounted = false;
    };
  }, []);

  const { notifications, unreadCount, setNotifications } =
    useNotifications(userId);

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

  const ProfileDetails = ({ compact = false }: { compact?: boolean }) => (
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
          {compact ? 'Lecturer account' : 'Signed in as lecturer'}
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Header */}
      <header className="fixed inset-x-3 top-3 z-50 flex items-center justify-between rounded-2xl border border-slate-200/60 bg-white/90 px-3 py-2.5 shadow-[0_4px_20px_rgba(0,0,0,0.04)] backdrop-blur-xl animate-[headerEnter_450ms_cubic-bezier(0.22,1,0.36,1)] sm:inset-x-6 sm:px-5 lg:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
            <img src={logo} className="h-full w-full rounded-xl object-contain" alt="LectCore" />
          </div>
          <div className="min-w-0">
            <span className="block truncate text-xs font-semibold tracking-tight text-slate-800">LectCore</span>
            <span className="block truncate text-[10px] font-medium tracking-wide text-indigo-600">Lecturer Portal</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <NotificationBell
            unreadCount={unreadCount}
            onClick={() => setIsDropdownOpen((prev) => !prev)}
          />
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-50 text-slate-600 transition-all duration-300 hover:bg-indigo-50 hover:text-indigo-600 active:scale-90"
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? (
              <X size={19} className="animate-[navIcon_200ms_ease-out]" />
            ) : (
              <Menu size={19} className="animate-[navIcon_200ms_ease-out]" />
            )}
          </button>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      <div
        className={`fixed inset-0 z-40 flex items-start justify-center px-3 pb-5 pt-20 backdrop-blur-sm transition-all duration-300 sm:px-6 sm:pt-24 lg:hidden ${
          mobileMenuOpen
            ? 'pointer-events-auto visible bg-slate-900/20 opacity-100'
            : 'pointer-events-none invisible bg-slate-900/0 opacity-0'
        }`}
        onClick={() => setMobileMenuOpen(false)}
        aria-hidden={!mobileMenuOpen}
      >
        <div
          className={`scrollbar-hide flex max-h-[calc(100dvh-6rem)] w-full max-w-xl flex-col overflow-y-auto rounded-3xl border border-slate-200/80 bg-white/95 p-4 shadow-[0_12px_40px_rgba(0,0,0,0.08)] backdrop-blur-2xl transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:max-h-[calc(100dvh-7rem)] sm:p-6 ${
            mobileMenuOpen
              ? 'translate-y-0 scale-100 opacity-100'
              : '-translate-y-5 scale-[0.97] opacity-0'
          }`}
          onClick={(event) => event.stopPropagation()}
        >
          <div className={`mb-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-3 transition-all duration-500 sm:p-4 ${
            mobileMenuOpen ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
          }`}>
            <ProfileDetails compact />
          </div>

          <nav className="flex-1 space-y-1.5">
            {LecturerNavItems.map((item, index) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;

              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNavigation(item.path)}
                  style={{ transitionDelay: mobileMenuOpen ? `${index * 35}ms` : '0ms' }}
                  className={`group flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-sm font-medium transition-all duration-300 ease-out active:scale-[0.98] sm:py-4 sm:text-base ${
                    mobileMenuOpen ? 'translate-x-0 opacity-100' : '-translate-x-3 opacity-0'
                  } ${
                    isActive
                      ? 'border-indigo-100/60 bg-indigo-50 font-semibold text-indigo-600 shadow-sm'
                      : 'border-transparent text-slate-600 hover:translate-x-1 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                    <Icon
                      size={20}
                      className={`shrink-0 transition-all duration-300 group-hover:scale-110 ${
                        isActive ? 'text-indigo-600' : 'text-slate-400 group-hover:text-indigo-500'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </div>
                  <span className={`h-2 w-2 shrink-0 rounded-full bg-indigo-600 transition-all duration-300 ${
                    isActive ? 'scale-100 opacity-100' : 'scale-0 opacity-0'
                  }`} />
                </button>
              );
            })}
          </nav>

          <div className="mt-4 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="group flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-sm font-medium text-rose-500 transition-all duration-300 hover:translate-x-1 hover:bg-rose-50/60 active:scale-[0.98] sm:py-4 sm:text-base"
            >
              <LogOut size={20} className="shrink-0 transition-transform duration-300 group-hover:-translate-x-1" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>

      {/* Desktop Sidebar */}
      <aside className="scrollbar-hide fixed bottom-4 left-4 top-4 z-20 hidden w-72 flex-col justify-between overflow-y-auto rounded-3xl border border-slate-200/60 bg-white/80 p-6 text-slate-600 shadow-[0_4px_30px_rgba(0,0,0,0.02)] backdrop-blur-2xl animate-[sidebarEnter_500ms_cubic-bezier(0.22,1,0.36,1)] lg:flex">
        <div>
          <div className="mb-7 flex items-center justify-between px-2">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl">
                <img src={logo} className="h-full w-full rounded-xl object-contain" alt="LectCore" />
              </div>
              <div className="min-w-0">
                <span className="block text-sm font-semibold tracking-tight text-slate-800">LectCore</span>
                <span className="text-[10px] font-medium tracking-wide text-indigo-600">Lecturer Portal</span>
              </div>
            </div>
            <NotificationBell
              unreadCount={unreadCount}
              onClick={() => setIsDropdownOpen((prev) => !prev)}
            />
          </div>

          <div className="mb-7 rounded-2xl border border-slate-100 bg-slate-50/70 p-3 transition-all duration-300 hover:border-indigo-100 hover:bg-indigo-50/40 hover:shadow-sm">
            <ProfileDetails />
          </div>

          <nav className="space-y-1.5">
            {LecturerNavItems.map((item, index) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;

              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  style={{ animationDelay: `${index * 45}ms` }}
                  className={`group flex w-full items-center justify-between rounded-2xl border px-3.5 py-3 text-sm font-medium transition-all duration-300 ease-out animate-[navItemEnter_450ms_ease-out_both] ${
                    isActive
                      ? 'border-indigo-100/60 bg-indigo-50 font-semibold text-indigo-600 shadow-sm'
                      : 'border-transparent text-slate-500 hover:translate-x-1 hover:border-slate-100 hover:bg-slate-50/80 hover:text-slate-800'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Icon
                      size={18}
                      className={`shrink-0 transition-all duration-300 group-hover:scale-110 ${
                        isActive ? 'text-indigo-600' : 'text-slate-400 group-hover:text-indigo-500'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </div>
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-600 transition-all duration-300 ${
                    isActive ? 'scale-100 opacity-100' : 'scale-0 opacity-0'
                  }`} />
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-slate-100 px-1 pt-5">
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="group flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-medium text-rose-500 transition-all duration-300 hover:translate-x-1 hover:bg-rose-50/60"
          >
            <LogOut size={18} className="shrink-0 transition-transform duration-300 group-hover:-translate-x-1" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <NotificationDropdown
        notifications={notifications}
        isOpen={isDropdownOpen}
        onClose={() => setIsDropdownOpen(false)}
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
}
