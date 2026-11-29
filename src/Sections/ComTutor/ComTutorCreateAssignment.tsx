import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  Loader2,
  BookOpen,
  Calendar,
  Award,
  FileText,
  ArrowLeft,
  Send,
} from 'lucide-react';
import Header from '../../Components/Header';
import { account, databases, appwriteConfig } from '../../appwrite/Client';
import { Query, ID } from 'appwrite';

interface Course {
  $id: string;
  courseCode: string;
  courseTitle: string;
  accessScope?: string;
  lecturerId?: string;
  instructorId?: string;
}

const ComTutorCreateAssignment = () => {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [courseId, setCourseId] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [dueDate, setDueDate] = useState<string>('');
  const [totalMarks, setTotalMarks] = useState<string>('');

  const fetchCommunityTutorCourses = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const user = await account.get();
      if (!user?.$id) {
        setError('You must be signed in to create an assignment.');
        return;
      }

      const coursesRes1 = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.courseId,
        [Query.equal('lecturerId', user.$id), Query.limit(100)]
      );

      let fetchedCourses = (coursesRes1.documents as unknown as Course[]) || [];

      if (fetchedCourses.length === 0) {
        const coursesRes2 = await databases.listDocuments(
          appwriteConfig.databaseId,
          appwriteConfig.courseId,
          [Query.equal('instructorId', user.$id), Query.limit(100)]
        );
        fetchedCourses = (coursesRes2.documents as unknown as Course[]) || [];
      }

      const communityCourses = fetchedCourses.filter(
        (c) => c.accessScope?.toLowerCase() === 'community'
      );

      setCourses(communityCourses);
      if (communityCourses.length > 0) {
        setCourseId((prev) => prev || communityCourses[0].$id);
      } else {
        setCourseId('');
      }
    } catch (err) {
      console.error('Failed to fetch community courses:', err);
      setError('Failed to load your community courses. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCommunityTutorCourses();
  }, [fetchCommunityTutorCourses]);

  const sendCourseNotificationToLearners = async ({
    targetCourseId,
    notifTitle,
    message,
    type = 'ASSIGNMENT',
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!courseId || !title.trim() || !description.trim() || !dueDate || !totalMarks) {
      setError('Please fill in all required fields.');
      return;
    }

    const parsedMarks = parseInt(totalMarks, 10);
    if (Number.isNaN(parsedMarks) || parsedMarks < 1) {
      setError('Total marks must be at least 1.');
      return;
    }

    try {
      setSubmitting(true);

      const user = await account.get();
      if (!user?.$id) {
        throw new Error('Unauthorized session.');
      }

      const response = await databases.createDocument(
        appwriteConfig.databaseId,
        appwriteConfig.assignmentId || 'assignments',
        ID.unique(),
        {
          courseId,
          lecturerId: user.$id,
          title: title.trim(),
          description: description.trim(),
          dueDate: new Date(dueDate).toISOString(),
          totalMarks: parsedMarks,
          accessScope: 'community',
        }
      );

      await sendCourseNotificationToLearners({
        targetCourseId: courseId,
        notifTitle: `New Assignment: ${title.trim()}`,
        message: `Due: ${new Date(dueDate).toLocaleString()} (${parsedMarks} Marks)`,
        type: 'ASSIGNMENT',
        relatedId: response.$id,
      });

      navigate(-1);
    } catch (err: any) {
      console.error('Failed to create community assignment:', err);
      setError(
        err?.message || 'Failed to create assignment. Please check your inputs.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full bg-[#fbfbfc] px-4 py-6 text-slate-800 antialiased selection:bg-indigo-50 selection:text-indigo-900 sm:px-6 lg:px-8">
      {/* Background ambient light glow */}
      <div className="pointer-events-none absolute -top-10 left-1/3 h-80 w-80 rounded-full bg-indigo-500/5 blur-3xl" />

      <div className="relative mx-auto w-full max-w-3xl space-y-6 pb-16">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="cursor-pointer rounded-xl border border-slate-200/70 bg-white/90 p-2.5 text-slate-600 shadow-2xs backdrop-blur-xl transition-all hover:border-indigo-200 hover:bg-indigo-50/60 hover:text-indigo-600"
            aria-label="Go back"
          >
            <ArrowLeft size={18} />
          </button>
          <Header
            title="Create Community Assignment"
            description="Publish a new assignment for learners enrolled in your community courses."
            icon={<ClipboardList size={20} />}
          />
        </div>

        <div className="rounded-[2rem] border border-slate-200/70 bg-white/90 p-6 shadow-xs backdrop-blur-xl sm:p-8">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
            </div>
          ) : courses.length === 0 ? (
            <div className="space-y-3 py-12 text-center">
              <BookOpen size={28} className="mx-auto text-slate-300" />
              <p className="text-xs font-semibold text-slate-700">
                No Community Courses Available
              </p>
              <p className="mx-auto max-w-xs text-[11px] text-slate-400">
                You need at least one community-scoped course before publishing an assignment.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="rounded-xl border border-rose-200/70 bg-rose-50/80 p-3.5 text-xs font-medium text-rose-600">
                  {error}
                </div>
              )}

              {/* Course Select */}
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <BookOpen size={13} className="text-indigo-600" />
                  <span>Select Community Course</span>
                </label>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-xs font-medium text-slate-900 transition-all focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  required
                >
                  {courses.map((course) => (
                    <option key={course.$id} value={course.$id}>
                      [Community] {course.courseCode} - {course.courseTitle}
                    </option>
                  ))}
                </select>
              </div>

              {/* Title */}
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <FileText size={13} className="text-indigo-600" />
                  <span>Assignment Title</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Build a Responsive Landing Page"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-xs font-medium text-slate-900 transition-all placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  required
                />
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <FileText size={13} className="text-indigo-600" />
                  <span>Description &amp; Instructions</span>
                </label>
                <textarea
                  rows={4}
                  placeholder="Provide detailed guidelines, deliverables, and requirements..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full resize-none rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-xs font-medium text-slate-900 transition-all placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Due Date */}
                <div className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <Calendar size={13} className="text-indigo-600" />
                    <span>Due Date &amp; Time</span>
                  </label>
                  <input
                    type="datetime-local"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-xs font-medium text-slate-900 transition-all focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
                    required
                  />
                </div>

                {/* Total Marks */}
                <div className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <Award size={13} className="text-indigo-600" />
                    <span>Total Marks</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    placeholder="e.g. 100"
                    value={totalMarks}
                    onChange={(e) => setTotalMarks(e.target.value)}
                    className="w-full rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-xs font-medium text-slate-900 transition-all placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => navigate(-1)}
                  className="cursor-pointer rounded-xl px-5 py-2.5 text-xs font-semibold text-slate-600 transition-all hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-600/25 transition-all hover:bg-indigo-700 active:scale-[0.97] disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Publishing...</span>
                    </>
                  ) : (
                    <>
                      <Send size={14} />
                      <span>Publish Assignment</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default ComTutorCreateAssignment;