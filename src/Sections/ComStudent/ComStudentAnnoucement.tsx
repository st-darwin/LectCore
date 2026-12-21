import { useState, useEffect, useCallback, useMemo } from 'react';
import AdminHeader from '../../Components/AdminHeader';
import {
  Megaphone,
  Calendar,
  BookOpen,
  Loader2,
  Layers,
  Clock,
  Pin,
  CheckCheck,
  Search,
  BellRing,
  ShieldAlert,
  Globe2,
  Info,
  X,
  AlertCircle,
} from 'lucide-react';
import { account, databases, appwriteConfig } from '../../appwrite/Client';
import { Query } from 'appwrite';

type Priority = 'urgent' | 'high' | 'normal' | 'pinned';

interface Announcement {
  $id: string;
  lecturerId: string;
  title: string;
  content: string;
  courseId: string;
  courseCode?: string;
  courseTitle?: string;
  accessScope: 'community';
  $createdAt: string;
  priority?: Priority;
}

interface Course {
  $id: string;
  courseCode?: string;
  courseTitle?: string;
  accessScope?: string;
}

interface CourseFilter {
  id: string;
  code: string;
}

const ComStudentAnnouncement = () => {
  const [loading, setLoading] = useState<boolean>(true);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [error, setError] = useState<string>('');

  const fetchAnnouncements = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const user = await account.get();
      if (!user) return;

      // 1. Get the community learner's enrolled courses
      const enrollmentsRes = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.enrollmentsId,
        [Query.equal('studentId', user.$id), Query.limit(500)]
      );

      const courseIds = Array.from(
        new Set(
          enrollmentsRes.documents
            .map((doc: any) => doc.courseId)
            .filter((id: string) => Boolean(id))
        )
      );

      // 2. Fetch enrolled-course announcements and admin broadcasts
      const announcementConditions = [
        Query.equal('courseId', 'all'),
        Query.equal('lecturerId', 'admin-system'),
      ];

      if (courseIds.length > 0) {
        announcementConditions.push(Query.equal('courseId', courseIds));
      }

      const announcementsRes = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.announcementsId || 'announcements',
        [
          Query.or(announcementConditions),
          Query.orderDesc('$createdAt'),
          Query.limit(100),
        ]
      );

      // 3. Resolve course metadata
      const targetCourseIds = Array.from(
        new Set(
          announcementsRes.documents
            .map((doc: any) => doc.courseId)
            .filter((id: string) => id && id !== 'all')
        )
      );

      const courseMap = new Map<string, Course>();

      if (targetCourseIds.length > 0) {
        const coursesRes = await databases.listDocuments(
          appwriteConfig.databaseId,
          appwriteConfig.courseId,
          [Query.equal('$id', targetCourseIds), Query.limit(500)]
        );

        coursesRes.documents.forEach((course: any) => {
          courseMap.set(course.$id, {
            $id: course.$id,
            courseCode: course.courseCode,
            courseTitle: course.courseTitle,
            accessScope: course.accessScope,
          });
        });
      }

      // 4. Strictly keep community-scoped announcements (and system broadcasts)
      const formattedAnnouncements: Announcement[] = announcementsRes.documents
        .filter((doc: any) => {
          const isAdminBroadcast =
            doc.lecturerId === 'admin-system' || doc.courseId === 'all';
          if (isAdminBroadcast) return true;

          const courseInfo = courseMap.get(doc.courseId);
          const docScope = (doc.accessScope || '').trim().toLowerCase();
          const courseScope = (courseInfo?.accessScope || '').trim().toLowerCase();

          return docScope === 'community' || courseScope === 'community';
        })
        .map((doc: any) => {
          const isAdminBroadcast =
            doc.lecturerId === 'admin-system' || doc.courseId === 'all';

          const courseInfo = courseMap.get(doc.courseId);
          const normalizedPriority = String(
            doc.priority || 'normal'
          ).toLowerCase() as Priority;

          return {
            ...doc,
            courseCode: isAdminBroadcast
              ? 'SYS'
              : courseInfo?.courseCode || 'GEN',
            courseTitle: isAdminBroadcast
              ? 'System-Wide Broadcast'
              : courseInfo?.courseTitle || 'Community Course',
            accessScope: 'community',
            priority: normalizedPriority,
          };
        });

      setAnnouncements(formattedAnnouncements);
    } catch (err) {
      console.error('Failed to load community announcements:', err);
      setError('Unable to load announcements. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnnouncements();
  }, [fetchAnnouncements]);

  const isAdminNotice = (item: Announcement) =>
    item.lecturerId === 'admin-system' || item.courseId === 'all';

  const filteredAnnouncements = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();

    return announcements.filter((item) => {
      const adminNotice = isAdminNotice(item);

      let matchesFilter = true;
      if (selectedFilter === 'system') {
        matchesFilter = adminNotice;
      } else if (selectedFilter !== 'all') {
        matchesFilter = item.courseId === selectedFilter;
      }

      const matchesSearch =
        !query ||
        item.title?.toLowerCase().includes(query) ||
        item.content?.toLowerCase().includes(query) ||
        item.courseCode?.toLowerCase().includes(query) ||
        item.courseTitle?.toLowerCase().includes(query);

      return matchesFilter && matchesSearch;
    });
  }, [announcements, selectedFilter, searchQuery]);

  const enrolledCourseList: CourseFilter[] = useMemo(
    () =>
      Array.from(
        new Map(
          announcements
            .filter((item) => !isAdminNotice(item))
            .map((item) => [
              item.courseId,
              {
                id: item.courseId,
                code: item.courseCode || 'GEN',
              },
            ])
        ).values()
      ),
    [announcements]
  );

  const hasSystemBroadcasts = announcements.some(isAdminNotice);
  const systemCount = announcements.filter(isAdminNotice).length;

  const urgentCount = announcements.filter(
    (item) => item.priority === 'urgent'
  ).length;

  const getDate = (date: string) =>
    new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

  const getTime = (date: string) =>
    new Date(date).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

  const filterClass = (filter: string, activeColor = 'indigo') => {
    const activeStyles: Record<string, string> = {
      indigo: 'bg-indigo-50 text-indigo-600 border-indigo-100',
      slate: 'bg-slate-100 text-slate-700 border-slate-200',
    };

    return `shrink-0 inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
      selectedFilter === filter
        ? activeStyles[activeColor]
        : 'bg-white text-slate-500 border-transparent hover:bg-slate-50'
    }`;
  };

  if (loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-500" />
          <p className="text-xs text-slate-400">Loading announcements...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-3 pb-16 text-slate-600 animate-in fade-in duration-300 sm:px-0">
      <AdminHeader
        title="Announcements"
        description="Stay updated with notices from your community tutors and platform broadcasts."
        icon={<Megaphone size={20} />}
        badgeText="Community Portal"
      />

      {/* Search and urgent notice */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />

          <input
            type="text"
            placeholder="Search announcements..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-slate-100 bg-white py-3 pl-10 pr-10 text-xs text-slate-700 outline-none transition-all placeholder:text-slate-400 focus:border-indigo-300 focus:ring-2 focus:ring-indigo-500/15"
          />

          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-600"
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {urgentCount > 0 && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-100 bg-gradient-to-r from-rose-50 to-orange-50 px-3.5 py-2.5 text-rose-600">
            <AlertCircle size={14} />
            <span className="text-xs font-medium">
              {urgentCount} urgent {urgentCount === 1 ? 'notice' : 'notices'}
            </span>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-100 bg-white p-2">
        <div className="scrollbar-none flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setSelectedFilter('all')}
            className={filterClass('all')}
          >
            <Layers size={13} />
            All Community Updates
            <span className="text-[10px] opacity-60">
              {announcements.length}
            </span>
          </button>

          {hasSystemBroadcasts && (
            <button
              type="button"
              onClick={() => setSelectedFilter('system')}
              className={filterClass('system', 'slate')}
            >
              <ShieldAlert size={13} />
              System
              <span className="text-[10px] opacity-60">{systemCount}</span>
            </button>
          )}

          {enrolledCourseList.map((course) => (
            <button
              key={course.id}
              type="button"
              onClick={() => setSelectedFilter(course.id)}
              className={filterClass(course.id)}
            >
              <BookOpen size={13} />
              {course.code}
            </button>
          ))}
        </div>
      </div>

      {/* Information */}
      <div className="flex items-center gap-2 px-1 text-[11px] text-slate-400">
        <Info size={13} className="shrink-0 text-indigo-500" />
        <span>
          Showing community announcements for courses you are enrolled in.
        </span>
      </div>

      {/* Error state */}
      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-100 bg-rose-50/70 p-4">
          <div className="flex items-center gap-2 text-xs text-rose-600">
            <AlertCircle size={15} />
            {error}
          </div>

          <button
            type="button"
            onClick={fetchAnnouncements}
            className="cursor-pointer text-xs font-medium text-rose-600 hover:text-rose-700"
          >
            Retry
          </button>
        </div>
      )}

      {/* Announcements */}
      <div className="space-y-3">
        {filteredAnnouncements.length > 0 ? (
          filteredAnnouncements.map((item) => {
            const adminNotice = isAdminNotice(item);
            const isUrgent = item.priority === 'urgent';
            const isHigh = item.priority === 'high';
            const isPinned = item.priority === 'pinned';

            return (
              <article
                key={item.$id}
                className={`relative overflow-hidden rounded-xl border bg-white p-4 transition-all duration-200 sm:p-5 ${
                  isUrgent
                    ? 'border-rose-200 bg-gradient-to-br from-rose-50/70 via-white to-orange-50/50'
                    : isHigh
                    ? 'border-rose-100 bg-gradient-to-br from-rose-50/40 via-white to-orange-50/30'
                    : 'border-slate-100 hover:border-indigo-200'
                }`}
              >
                {(isUrgent || isHigh) && (
                  <div
                    className={`absolute bottom-0 left-0 top-0 w-[3px] ${
                      isUrgent
                        ? 'bg-gradient-to-b from-rose-400 to-orange-300'
                        : 'bg-gradient-to-b from-rose-300 to-orange-200'
                    }`}
                  />
                )}

                {/* Top row */}
                <div className="flex flex-col justify-between gap-3 border-b border-slate-100/80 pb-3 sm:flex-row sm:items-center">
                  <div className="flex flex-wrap items-center gap-2">
                    {adminNotice ? (
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700">
                        <ShieldAlert size={12} />
                        Admin Notice
                      </span>
                    ) : (
                      <>
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-100 bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-600">
                          <BookOpen size={12} />
                          {item.courseCode}
                        </span>

                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-sky-100 bg-sky-50 px-2.5 py-1 text-[11px] font-medium text-sky-600">
                          <Globe2 size={12} />
                          Community
                        </span>
                      </>
                    )}

                    <span className="text-[11px] text-slate-400">
                      {item.courseTitle}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <Calendar size={12} />
                      {getDate(item.$createdAt)}
                    </span>

                    <span className="flex items-center gap-1.5">
                      <Clock size={12} />
                      {getTime(item.$createdAt)}
                    </span>
                  </div>
                </div>

                {/* Content */}
                <div className="space-y-2 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-sm font-semibold leading-snug text-slate-800 sm:text-[15px]">
                      {item.title}
                    </h2>

                    <div className="flex shrink-0 items-center gap-2">
                      {isUrgent && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-rose-200/80 bg-gradient-to-r from-rose-100 to-orange-100 px-2 py-1 text-[10px] font-semibold text-rose-600">
                          <AlertCircle size={11} />
                          Urgent
                        </span>
                      )}

                      {!isUrgent && isHigh && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-rose-100 bg-gradient-to-r from-rose-50 to-orange-50 px-2 py-1 text-[10px] font-semibold text-rose-500">
                          <AlertCircle size={11} />
                          High priority
                        </span>
                      )}

                      {isPinned && <Pin size={14} className="text-indigo-500" />}
                    </div>
                  </div>

                  <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-500 sm:text-sm">
                    {item.content}
                  </p>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between border-t border-slate-100/80 pt-3">
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-600">
                    <CheckCheck size={13} />
                    Verified Notice
                  </span>

                  <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
                    {adminNotice ? (
                      <ShieldAlert size={12} />
                    ) : (
                      <Pin size={12} />
                    )}
                    {adminNotice ? 'System Broadcast' : 'Official Announcement'}
                  </span>
                </div>
              </article>
            );
          })
        ) : (
          <div className="rounded-xl border border-slate-100 bg-white px-5 py-16 text-center">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-100 bg-indigo-50 text-indigo-500">
              <BellRing size={17} />
            </div>

            <h3 className="text-sm font-semibold text-slate-700">
              No announcements found
            </h3>

            <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-slate-400">
              There are currently no community announcements matching your selected filter or search.
            </p>

            {(selectedFilter !== 'all' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedFilter('all');
                  setSearchQuery('');
                }}
                className="mt-4 cursor-pointer text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                Clear filters
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ComStudentAnnouncement;
