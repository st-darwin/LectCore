import { useState, useEffect, useCallback } from 'react';
import { useLoaderData } from 'react-router-dom';
import {
  Plus,
  Trash2,
  Loader2,
  MessageSquarePlus,
  Megaphone,
  X,
  AlertCircle,
  Info,
  Calendar,
  BookOpen,
  ChevronDown,
  Globe,
} from 'lucide-react';
import AdminHeader from '../../Components/AdminHeader';
import { account, databases, appwriteConfig } from '../../appwrite/Client';
import { ID, Query } from 'appwrite';

export const Loader = async () => {
  const user = await account.get();
  return user;
};

interface Course {
  $id: string;
  courseTitle?: string;
  title?: string;
  courseCode: string;
  accessScope?: string;
  lecturerId?: string;
  instructorId?: string;
}

interface Announcement {
  $id: string;
  title: string;
  content: string;
  priority: string;
  courseId: string;
  accessScope: string;
  $createdAt: string;
}

const ComTutorAnnouncement = () => {
  const loaderUser = useLoaderData() as { $id?: string } | undefined;

  const [userId, setUserId] = useState<string>(loaderUser?.$id || '');
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Modal & form state
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [title, setTitle] = useState<string>('');
  const [content, setContent] = useState<string>('');
  const [priority, setPriority] = useState<string>('normal');
  const [courseId, setCourseId] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  const resolveCurrentUserId = useCallback(async () => {
    if (loaderUser?.$id) return loaderUser.$id;
    const currentUser = await account.get();
    return currentUser?.$id || '';
  }, [loaderUser?.$id]);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const resolvedId = await resolveCurrentUserId();
      if (!resolvedId) {
        setError('You must be signed in to manage announcements.');
        return;
      }
      setUserId(resolvedId);

      // 1. Fetch community courses belonging to this tutor
      const [coursesByLecturer, coursesByInstructor] = await Promise.all([
        databases
          .listDocuments(appwriteConfig.databaseId, appwriteConfig.courseId, [
            Query.equal('lecturerId', resolvedId),
            Query.limit(100),
          ])
          .catch(() => ({ documents: [] })),
        databases
          .listDocuments(appwriteConfig.databaseId, appwriteConfig.courseId, [
            Query.equal('instructorId', resolvedId),
            Query.limit(100),
          ])
          .catch(() => ({ documents: [] })),
      ]);

      const combinedCourses = [
        ...(coursesByLecturer.documents || []),
        ...(coursesByInstructor.documents || []),
      ] as unknown as Course[];

      const communityCourses = Array.from(
        new Map(combinedCourses.map((c) => [c.$id, c])).values()
      ).filter((c) => c.accessScope?.toLowerCase() === 'community');

      setCourses(communityCourses);
      if (communityCourses.length > 0) {
        setCourseId((prev) =>
          communityCourses.some((c) => c.$id === prev)
            ? prev
            : communityCourses[0].$id
        );
      } else {
        setCourseId('');
      }

      // 2. Fetch community announcements created by this tutor
      const announcementsRes = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.announcementsId,
        [
          Query.equal('lecturerId', resolvedId),
          Query.orderDesc('$createdAt'),
          Query.limit(100),
        ]
      );

      const communityCourseIds = new Set(communityCourses.map((c) => c.$id));
      const communityAnnouncements = (
        (announcementsRes.documents as unknown as Announcement[]) || []
      ).filter(
        (item) =>
          item.accessScope?.toLowerCase() === 'community' ||
          communityCourseIds.has(item.courseId)
      );

      setAnnouncements(communityAnnouncements);
    } catch (err) {
      console.error('Failed to fetch community announcements:', err);
      setError('Failed to load announcements. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [resolveCurrentUserId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const sendCourseNotificationToLearners = async ({
    targetCourseId,
    notifTitle,
    message,
    type = 'ANNOUNCEMENT',
    relatedId,
  }: {
    targetCourseId: string;
    notifTitle: string;
    message: string;
    type?: string;
    relatedId?: string;
  }) => {
    try {
      const enrollments = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.enrollmentsId,
        [Query.equal('courseId', targetCourseId), Query.limit(200)]
      );

      const learnerIds = enrollments.documents
        .map((enrollment) => enrollment.studentId)
        .filter(Boolean);

      if (learnerIds.length === 0) return;

      const notificationPromises = learnerIds.map((learnerId) =>
        databases.createDocument(
          appwriteConfig.databaseId,
          appwriteConfig.notificationsId,
          ID.unique(),
          {
            userId: learnerId,
            title: notifTitle,
            message,
            type,
            relatedId,
            isRead: false,
          }
        )
      );

      await Promise.allSettled(notificationPromises);
    } catch (err) {
      console.error('Failed to trigger learner notifications:', err);
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!title.trim() || !content.trim() || !courseId) {
      setFormError('Please fill in all required fields.');
      return;
    }

    const selectedCourse = courses.find((c) => c.$id === courseId);
    if (
      !selectedCourse ||
      selectedCourse.accessScope?.toLowerCase() !== 'community'
    ) {
      setFormError('Please select a valid community course.');
      return;
    }

    try {
      setSubmitting(true);

      const activeUserId = userId || (await resolveCurrentUserId());
      if (!activeUserId) {
        throw new Error('Unauthorized session.');
      }

      const response = await databases.createDocument(
        appwriteConfig.databaseId,
        appwriteConfig.announcementsId,
        ID.unique(),
        {
          lecturerId: activeUserId,
          courseId,
          accessScope: 'community',
          title: title.trim(),
          content: content.trim(),
          priority,
        }
      );

      await sendCourseNotificationToLearners({
        targetCourseId: courseId,
        notifTitle: `New Announcement: ${title.trim()}`,
        message: content.trim(),
        type: 'ANNOUNCEMENT',
        relatedId: response.$id,
      });

      setTitle('');
      setContent('');
      setPriority('normal');
      setFormError(null);
      if (courses.length > 0) setCourseId(courses[0].$id);
      setIsModalOpen(false);

      await fetchData();
    } catch (err: any) {
      console.error('Failed to create community announcement:', err);
      setFormError(err?.message || 'Failed to post announcement.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this community announcement?')) return;
    try {
      await databases.deleteDocument(
        appwriteConfig.databaseId,
        appwriteConfig.announcementsId,
        id
      );
      setAnnouncements((prev) => prev.filter((a) => a.$id !== id));
    } catch (err) {
      console.error('Failed to delete announcement:', err);
      alert('Failed to delete announcement.');
    }
  };

  const getCourseDetails = (cId: string) => courses.find((c) => c.$id === cId);

  return (
    <div className="relative min-h-screen w-full bg-[#fbfbfc] px-4 py-6 text-slate-800 antialiased selection:bg-indigo-50 selection:text-indigo-900 sm:px-6 lg:px-8">
      {/* Background ambient light glow */}
      <div className="pointer-events-none absolute -top-10 left-1/3 h-80 w-80 rounded-full bg-indigo-500/5 blur-3xl" />

      <div className="relative mx-auto w-full max-w-7xl space-y-8 pb-16">
        <AdminHeader
          title="Community Announcements"
          description="Broadcast real-time updates, schedule changes, and notifications to your community learners."
          icon={<Megaphone size={20} />}
          badgeText="Community Track"
        />

        {error && (
          <div className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 shadow-xs">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="cursor-pointer p-1 text-rose-500 hover:text-rose-800"
              aria-label="Dismiss error"
            >
              <X size={14} />
            </button>
          </div>
        )}

        <div className="flex flex-col justify-between gap-4 rounded-[2.5rem] border border-slate-200/70 bg-white/90 p-6 shadow-[0_4px_20px_rgb(0,0,0,0.02)] backdrop-blur-xl sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-50 font-bold text-indigo-600">
              <Megaphone size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  Active Community Broadcasts
                </h3>
                <span className="rounded-full border border-indigo-100 bg-indigo-50 px-2.5 py-0.5 text-[10px] font-extrabold text-indigo-600">
                  {announcements.length}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Manage live communications visible on community learner dashboards.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setIsModalOpen(true);
            }}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3 text-xs font-bold text-white shadow-lg shadow-indigo-600/25 transition-all hover:bg-indigo-700 hover:scale-[1.02] active:scale-95"
          >
            <Plus size={16} />
            <span>Post Announcement</span>
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center rounded-[2.5rem] border border-slate-200/60 bg-white/70 py-28 backdrop-blur-sm">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
          </div>
        ) : announcements.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {announcements.map((item) => {
              const isUrgent = item.priority === 'urgent';
              const course = getCourseDetails(item.courseId);

              return (
                <div
                  key={item.$id}
                  className={`group relative flex flex-col justify-between rounded-[2.5rem] border p-7 shadow-[0_4px_20px_rgb(0,0,0,0.02)] backdrop-blur-xl transition-all duration-300 hover:shadow-xl ${
                    isUrgent
                      ? 'border-rose-200/80 bg-gradient-to-br from-rose-50/70 via-white/95 to-white hover:border-rose-300'
                      : 'border-slate-200/70 bg-gradient-to-br from-white/95 to-white/75 hover:border-indigo-200'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider shadow-xs ${
                            isUrgent
                              ? 'border-rose-200 bg-rose-100/80 text-rose-700'
                              : 'border-indigo-100 bg-indigo-50 text-indigo-600'
                          }`}
                        >
                          {isUrgent ? (
                            <AlertCircle size={12} />
                          ) : (
                            <Info size={12} />
                          )}
                          {item.priority}
                        </span>

                        {course && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600">
                            <BookOpen size={11} className="text-slate-400" />
                            {course.courseCode}
                          </span>
                        )}

                        <span className="inline-flex items-center gap-1 rounded-full border border-indigo-100 bg-indigo-50/70 px-2.5 py-1 text-[10px] font-semibold text-indigo-700">
                          <Globe size={10} />
                          Community
                        </span>
                      </div>

                      <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                        <Calendar size={13} className="text-slate-300" />
                        {new Date(item.$createdAt).toLocaleDateString(
                          undefined,
                          {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          }
                        )}
                      </span>
                    </div>

                    <h4 className="text-sm font-semibold leading-snug text-slate-900 transition-colors group-hover:text-indigo-600">
                      {item.title}
                    </h4>
                    <p className="text-xs font-normal leading-relaxed text-slate-600">
                      {item.content}
                    </p>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-slate-100/80 pt-5">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      Broadcast ID: {item.$id.slice(0, 6)}...
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.$id)}
                      className="cursor-pointer rounded-2xl bg-slate-100 p-2.5 text-slate-500 shadow-xs transition-all hover:bg-rose-600 hover:text-white active:scale-95"
                      title="Delete Announcement"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-[2.5rem] border border-dashed border-slate-200 bg-white/50 py-24 text-center backdrop-blur-sm">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 shadow-xs">
              <MessageSquarePlus size={24} />
            </div>
            <h4 className="text-sm font-bold text-slate-900">
              No community announcements posted yet
            </h4>
            <p className="mx-auto mt-1 max-w-sm text-xs text-slate-400">
              Keep your community learners informed and aligned by publishing your first broadcast above.
            </p>
          </div>
        )}

        {isModalOpen && (
          <div className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs duration-200">
            <div className="w-full max-w-md rounded-[2.5rem] border border-slate-100 bg-white/95 p-8 shadow-2xl backdrop-blur-2xl">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    New Community Announcement
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Publish a notification instantly to community learner dashboards.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="cursor-pointer rounded-2xl bg-slate-100 p-2.5 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700"
                  aria-label="Close modal"
                >
                  <X size={16} />
                </button>
              </div>

              {formError && (
                <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-600">
                  {formError}
                </div>
              )}

              <form onSubmit={handleCreateAnnouncement} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    Target Community Course
                  </label>
                  <div className="relative">
                    <select
                      value={courseId}
                      onChange={(e) => setCourseId(e.target.value)}
                      required
                      className="w-full cursor-pointer appearance-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 pr-10 text-xs font-medium text-slate-900 transition-all focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/10"
                    >
                      {courses.length === 0 ? (
                        <option value="">
                          No community courses available. Create a course first.
                        </option>
                      ) : (
                        courses.map((course) => (
                          <option key={course.$id} value={course.$id}>
                            {course.courseCode} —{' '}
                            {course.courseTitle ||
                              course.title ||
                              'Untitled Course'}
                          </option>
                        ))
                      )}
                    </select>
                    <div className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400">
                      <ChevronDown size={15} />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3">
                  <div>
                    <p className="text-[11px] font-semibold text-slate-700">
                      Announcement access
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      Scoped strictly to community learners in this course.
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1.5 text-[10px] font-semibold text-indigo-700">
                    <Globe size={11} />
                    Community
                  </span>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    Announcement Title
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Live Q&A session moved to Friday"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-900 transition-all focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/10"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    Priority Level
                  </label>
                  <div className="relative">
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value)}
                      className="w-full cursor-pointer appearance-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 pr-10 text-xs font-medium text-slate-900 transition-all focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/10"
                    >
                      <option value="normal">Normal (Routine Update)</option>
                      <option value="urgent">
                        Urgent (High Priority Alert)
                      </option>
                    </select>
                    <div className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400">
                      <ChevronDown size={15} />
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    Message Content
                  </label>
                  <textarea
                    required
                    rows={4}
                    placeholder="Write clear instructions or announcement details here..."
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-900 transition-all focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/10"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="cursor-pointer rounded-2xl bg-slate-100 px-5 py-3 text-xs font-bold text-slate-600 transition-all hover:bg-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || courses.length === 0 || !courseId}
                    className="flex cursor-pointer items-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3 text-xs font-bold text-white shadow-lg shadow-indigo-600/25 transition-all hover:scale-[1.02] hover:bg-indigo-700 active:scale-95 disabled:opacity-50"
                  >
                    {submitting && (
                      <Loader2 size={14} className="animate-spin" />
                    )}
                    <span>
                      {submitting ? 'Publishing...' : 'Publish Broadcast'}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ComTutorAnnouncement;