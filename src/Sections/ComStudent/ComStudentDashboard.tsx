import { useState, useEffect, useCallback } from 'react';
import {
  BookOpen,
  GraduationCap,
  Clock,
  CheckCircle2,
  TrendingUp,
  Calendar,
  ArrowRight,
  Bell,
  Layers,
  Search,
  ChevronRight,
  Loader2,
  FileText,
  CheckSquare,
  Plus,
  Trash2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { account, databases, appwriteConfig } from '../../appwrite/Client';
import { Query } from 'appwrite';

interface CommunityCourse {
  $id: string;
  courseCode?: string;
  courseTitle?: string;
  title?: string;
  category?: string;
  track?: string;
  tutorName?: string;
}

interface Announcement {
  $id: string;
  title: string;
  content: string;
  courseId: string;
  $createdAt: string;
}

interface Assignment {
  $id: string;
  title: string;
  description: string;
  courseId: string;
  dueDate: string;
  totalPoints?: number;
}

interface Submission {
  $id: string;
  assignmentId: string;
  studentId: string;
  fileUrl?: string;
  submittedAt: string;
}

interface Task {
  id: string;
  text: string;
  completed: boolean;
}

const TASKS_STORAGE_KEY = 'com_student_quick_notes';

const ComStudentDashboard = () => {
  const navigate = useNavigate();

  const [loading, setLoading] = useState<boolean>(true);
  const [learnerName, setLearnerName] = useState<string>('Learner');
  const [enrolledCourses, setEnrolledCourses] = useState<CommunityCourse[]>([]);
  const [totalEnrolledCount, setTotalEnrolledCount] = useState<number>(0);
  const [recentAnnouncements, setRecentAnnouncements] = useState<Announcement[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [tasks, setTasks] = useState<Task[]>(() => {
    try {
      const saved = localStorage.getItem(TASKS_STORAGE_KEY);
      return saved
        ? JSON.parse(saved)
        : [
            { id: '1', text: 'Review course session notes', completed: false },
            { id: '2', text: 'Finish weekly practice project', completed: true },
          ];
    } catch {
      return [];
    }
  });
  const [newTaskText, setNewTaskText] = useState<string>('');

  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      const user = await account.get();
      if (!user) return;

      setLearnerName(user.name || user.email?.split('@')[0] || 'Learner');

      const enrollmentsRes = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.enrollmentsId,
        [Query.equal('studentId', user.$id)]
      );

      setTotalEnrolledCount(enrollmentsRes.documents.length);

      const courseIds = enrollmentsRes.documents.map((doc: any) => doc.courseId);

      if (courseIds.length > 0) {
        const coursesRes = await databases.listDocuments(
          appwriteConfig.databaseId,
          appwriteConfig.courseId,
          [Query.equal('$id', courseIds)]
        );
        setEnrolledCourses(coursesRes.documents as unknown as CommunityCourse[]);

        try {
          const announcementsRes = await databases.listDocuments(
            appwriteConfig.databaseId,
            appwriteConfig.announcementsId || 'announcements',
            [
              Query.equal('courseId', courseIds),
              Query.orderDesc('$createdAt'),
              Query.limit(3),
            ]
          );
          setRecentAnnouncements(announcementsRes.documents as unknown as Announcement[]);
        } catch {
          setRecentAnnouncements([]);
        }

        try {
          const assignmentsRes = await databases.listDocuments(
            appwriteConfig.databaseId,
            appwriteConfig.assignmentId || 'assignments',
            [
              Query.equal('courseId', courseIds),
              Query.orderDesc('$createdAt'),
              Query.limit(5),
            ]
          );
          setAssignments(assignmentsRes.documents as unknown as Assignment[]);
        } catch {
          setAssignments([]);
        }

        try {
          const subsRes = await databases.listDocuments(
            appwriteConfig.databaseId,
            appwriteConfig.submissionsId || 'submissions',
            [Query.equal('studentId', user.$id)]
          );
          setSubmissions(subsRes.documents as unknown as Submission[]);
        } catch {
          setSubmissions([]);
        }
      } else {
        setEnrolledCourses([]);
        setRecentAnnouncements([]);
        setAssignments([]);
        setSubmissions([]);
      }
    } catch (err) {
      console.error('Failed to load community dashboard data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  useEffect(() => {
    try {
      localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // Ignore storage quota errors
    }
  }, [tasks]);

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskText.trim()) return;
    setTasks([
      { id: Date.now().toString(), text: newTaskText.trim(), completed: false },
      ...tasks,
    ]);
    setNewTaskText('');
  };

  const toggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
    );
  };

  const deleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const getCourseTitle = (course: CommunityCourse) =>
    course.courseTitle || course.title || 'Untitled Course';

  const getCourseMeta = (course: CommunityCourse) => {
    const parts = [
      course.category || course.track,
      course.tutorName ? `Tutor: ${course.tutorName}` : null,
    ].filter(Boolean);
    return parts.join(' • ') || 'Community Course';
  };

  const filteredCourses = enrolledCourses.filter((course) => {
    const q = searchQuery.toLowerCase();
    return (
      (course.courseCode || '').toLowerCase().includes(q) ||
      getCourseTitle(course).toLowerCase().includes(q)
    );
  });

  if (loading) {
    return (
      <div className="mx-auto flex max-w-6xl items-center justify-center rounded-3xl border border-slate-100 bg-white/60 py-32 shadow-xs backdrop-blur-xl">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
          <p className="text-xs font-medium tracking-wide text-slate-400">
            Syncing community workspace...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-3 pb-16 text-slate-600 animate-in fade-in duration-300 sm:px-4 lg:px-0">
      {/* Header Banner */}
      <div className="relative space-y-5 overflow-hidden rounded-[2rem] border border-indigo-100/60 bg-gradient-to-br from-indigo-50/40 via-white to-sky-50/20 p-5 shadow-xs backdrop-blur-xl sm:rounded-[2.5rem] sm:p-8">
        <div className="pointer-events-none absolute -right-[5%] -top-[20%] h-72 w-72 rounded-full bg-gradient-to-br from-indigo-100/30 to-sky-100/10 blur-3xl" />

        <div className="relative z-10 flex flex-col justify-between gap-4 sm:gap-6 lg:flex-row lg:items-center">
          <div className="min-w-0 space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-100/80 bg-white/90 px-3 py-1 text-[11px] font-semibold text-indigo-600 shadow-2xs">
              <Layers size={12} className="shrink-0 text-indigo-500" />
              <span>Community Learning Hub</span>
            </div>
            <h1 className="truncate text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl md:text-3xl">
              Hello, {learnerName} 👋
            </h1>
            <p className="max-w-xl text-xs leading-relaxed text-slate-500 sm:text-sm">
              Track your enrolled courses, tutor updates, assignments, and personal study notes in one place.
            </p>
          </div>

          {/* Search & Announcements Toolbar */}
          <div className="flex w-full shrink-0 items-center gap-2.5 sm:gap-3 lg:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search
                size={14}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                placeholder="Search courses..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200/80 bg-white/90 py-2.5 pl-9 pr-4 text-xs text-slate-700 shadow-2xs transition-all placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <button
              type="button"
              onClick={() => navigate('/community_student/announcements')}
              className="relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200/80 bg-white/90 text-slate-600 shadow-2xs transition-all hover:bg-white hover:text-indigo-600"
              title="View Course Announcements"
            >
              <Bell size={16} />
              {recentAnnouncements.length > 0 && (
                <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="space-y-2 rounded-2xl border border-slate-100 bg-white/80 p-4 shadow-2xs backdrop-blur-xl transition-all hover:border-indigo-100 sm:p-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-indigo-100/50 bg-indigo-50/60 text-indigo-600">
            <BookOpen size={15} />
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Enrolled Courses
            </p>
            <p className="mt-0.5 text-lg font-semibold text-slate-800 sm:text-xl">
              {totalEnrolledCount} Active
            </p>
          </div>
        </div>

        <div className="space-y-2 rounded-2xl border border-slate-100 bg-white/80 p-4 shadow-2xs backdrop-blur-xl transition-all hover:border-indigo-100 sm:p-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-100/50 bg-emerald-50/60 text-emerald-600">
            <GraduationCap size={15} />
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Assignments
            </p>
            <p className="mt-0.5 text-lg font-semibold text-slate-800 sm:text-xl">
              {submissions.length}/{assignments.length} Done
            </p>
          </div>
        </div>

        <div className="space-y-2 rounded-2xl border border-slate-100 bg-white/80 p-4 shadow-2xs backdrop-blur-xl transition-all hover:border-indigo-100 sm:p-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-sky-100/50 bg-sky-50/60 text-sky-600">
            <CheckCircle2 size={15} />
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Tasks Done
            </p>
            <p className="mt-0.5 text-lg font-semibold text-slate-800 sm:text-xl">
              {tasks.filter((t) => t.completed).length}/{tasks.length}
            </p>
          </div>
        </div>

        <div className="space-y-2 rounded-2xl border border-slate-100 bg-white/80 p-4 shadow-2xs backdrop-blur-xl transition-all hover:border-indigo-100 sm:p-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-amber-100/50 bg-amber-50/60 text-amber-600">
            <TrendingUp size={15} />
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Learning Status
            </p>
            <p className="mt-0.5 text-lg font-semibold text-slate-800 sm:text-xl">
              On Track
            </p>
          </div>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Left 2 Cols */}
        <div className="space-y-5 lg:col-span-2">
          {/* Enrolled Courses */}
          <div className="space-y-4 rounded-3xl border border-slate-100 bg-white/80 p-5 shadow-2xs backdrop-blur-xl sm:p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-indigo-100/50 bg-indigo-50/60 text-indigo-600">
                  <BookOpen size={14} />
                </div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-800">
                  My Courses
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/community_student/courses')}
                className="flex cursor-pointer items-center gap-1 text-xs font-medium text-indigo-600 transition-colors hover:text-indigo-700"
              >
                <span>Browse</span>
                <ArrowRight size={13} />
              </button>
            </div>

            {filteredCourses.length > 0 ? (
              <div className="space-y-2.5">
                {filteredCourses.map((course) => (
                  <div
                    key={course.$id}
                    onClick={() =>
                      navigate(`/community_student/courses/${course.$id}`)
                    }
                    className="group flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/50 p-4 transition-all duration-200 hover:border-indigo-100 hover:bg-white hover:shadow-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {course.courseCode && (
                          <span className="rounded-md border border-indigo-100/60 bg-indigo-50/80 px-2 py-0.5 text-[10px] font-medium text-indigo-600">
                            {course.courseCode}
                          </span>
                        )}
                        <span className="truncate text-[11px] font-medium text-slate-400">
                          {getCourseMeta(course)}
                        </span>
                      </div>
                      <h3 className="truncate text-xs font-medium text-slate-800 transition-colors group-hover:text-indigo-600 sm:text-sm">
                        {getCourseTitle(course)}
                      </h3>
                    </div>
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-slate-200/60 bg-white text-slate-400 shadow-2xs transition-all group-hover:border-indigo-200 group-hover:text-indigo-600">
                      <ChevronRight size={14} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3 rounded-2xl border border-dashed border-slate-200/80 bg-slate-50/40 px-4 py-10 text-center">
                <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-100/50 bg-indigo-50/60 text-indigo-600">
                  <BookOpen size={16} />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-800">
                    No Enrolled Courses Found
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Enroll in a community course to access lessons, discussions, and tasks.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/community_student/courses')}
                  className="cursor-pointer rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white shadow-2xs transition-all hover:bg-indigo-700"
                >
                  Explore Courses
                </button>
              </div>
            )}
          </div>

          {/* Assignments Widget */}
          <div className="space-y-4 rounded-3xl border border-slate-100 bg-white/80 p-5 shadow-2xs backdrop-blur-xl sm:p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-sky-100/50 bg-sky-50/60 text-sky-600">
                  <GraduationCap size={14} />
                </div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-800">
                  Active Course Assignments
                </h2>
              </div>
              <span className="text-[11px] font-medium text-slate-400">
                {assignments.length} Total
              </span>
            </div>

            {assignments.length > 0 ? (
              <div className="space-y-2.5">
                {assignments.map((assignment) => {
                  const isSubmitted = submissions.some(
                    (s) => s.assignmentId === assignment.$id
                  );

                  return (
                    <div
                      key={assignment.$id}
                      className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-100 bg-slate-50/50 p-4 shadow-2xs transition-all hover:border-slate-200 hover:bg-white sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-medium ${
                              isSubmitted
                                ? 'border-emerald-200/60 bg-emerald-50/80 text-emerald-700'
                                : 'border-amber-200/60 bg-amber-50/80 text-amber-700'
                            }`}
                          >
                            {isSubmitted ? 'Submitted' : 'Pending Submission'}
                          </span>
                          {assignment.dueDate && (
                            <span className="flex items-center gap-1 text-[11px] text-slate-400">
                              <Calendar size={11} />
                              Due:{' '}
                              {new Date(assignment.dueDate).toLocaleDateString(
                                'en-US',
                                {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                }
                              )}
                            </span>
                          )}
                        </div>
                        <h3 className="text-xs font-medium text-slate-800 sm:text-sm">
                          {assignment.title}
                        </h3>
                        <p className="line-clamp-2 text-[11px] leading-relaxed text-slate-500">
                          {assignment.description}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            `/community_student/assignment/${assignment.$id}`
                          )
                        }
                        className="flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white shadow-2xs transition-all hover:bg-indigo-700"
                      >
                        <FileText size={13} />
                        <span>View assignment</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-1 rounded-2xl border border-dashed border-slate-200/80 bg-slate-50/40 py-8 text-center">
                <p className="text-xs font-semibold text-slate-800">
                  No Assignments Posted
                </p>
                <p className="text-[11px] text-slate-400">
                  Your tutors haven&apos;t posted any course assignments yet.
                </p>
              </div>
            )}
          </div>

          {/* Study Tasks & Notes */}
          <div className="space-y-4 rounded-3xl border border-slate-100 bg-white/80 p-5 shadow-2xs backdrop-blur-xl sm:p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-100/50 bg-emerald-50/60 text-emerald-600">
                  <CheckSquare size={14} />
                </div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-800">
                  Study Task Tracker &amp; Notes
                </h2>
              </div>
              <span className="text-[11px] font-medium text-slate-400">
                Auto-saved
              </span>
            </div>

            <form onSubmit={handleAddTask} className="flex gap-2">
              <input
                type="text"
                placeholder="Add a course takeaway or study task..."
                value={newTaskText}
                onChange={(e) => setNewTaskText(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200/80 bg-slate-50/60 px-3.5 py-2.5 text-xs text-slate-700 shadow-2xs transition-all placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <button
                type="submit"
                className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-xs font-medium text-white shadow-2xs transition-all hover:bg-indigo-700"
              >
                <Plus size={14} />
                <span>Add</span>
              </button>
            </form>

            <div className="space-y-2">
              {tasks.length > 0 ? (
                tasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-3 transition-all hover:bg-slate-50"
                  >
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                      <input
                        type="checkbox"
                        checked={task.completed}
                        onChange={() => toggleTask(task.id)}
                        className="h-4 w-4 cursor-pointer rounded border-slate-300 text-indigo-600 focus:ring-indigo-400"
                      />
                      <span
                        className={`truncate text-xs ${
                          task.completed
                            ? 'text-slate-400 line-through'
                            : 'font-medium text-slate-700'
                        }`}
                      >
                        {task.text}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => deleteTask(task.id)}
                      className="cursor-pointer p-1 text-slate-400 transition-colors hover:text-rose-500"
                      title="Delete Task"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))
              ) : (
                <p className="py-3 text-center text-xs text-slate-400">
                  No study tasks added yet. Stay organized!
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Right Col */}
        <div className="space-y-5">
          {/* Recent Broadcasts */}
          <div className="space-y-3.5 rounded-3xl border border-slate-100 bg-white/80 p-5 shadow-2xs backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-indigo-100/50 bg-indigo-50/60 text-indigo-600">
                  <FileText size={14} />
                </div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-800">
                  Recent Broadcasts
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/community_student/announcements')}
                className="cursor-pointer text-[11px] font-medium text-indigo-600 hover:text-indigo-700"
              >
                View All
              </button>
            </div>

            {recentAnnouncements.length > 0 ? (
              <div className="space-y-2.5">
                {recentAnnouncements.map((item) => (
                  <div
                    key={item.$id}
                    onClick={() => navigate('/community_student/announcements')}
                    className="cursor-pointer space-y-1 rounded-2xl border border-slate-100 bg-slate-50/50 p-3 shadow-2xs transition-all hover:bg-indigo-50/20"
                  >
                    <p className="line-clamp-1 text-xs font-medium text-slate-800">
                      {item.title}
                    </p>
                    <p className="line-clamp-2 text-[11px] leading-relaxed text-slate-500">
                      {item.content}
                    </p>
                    <p className="pt-0.5 text-[10px] font-medium text-indigo-500">
                      {new Date(item.$createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-slate-400">
                No recent course announcements posted.
              </div>
            )}
          </div>

          {/* Quick Notice */}
          <div className="space-y-3.5 rounded-3xl border border-slate-100 bg-white/80 p-5 shadow-2xs backdrop-blur-xl">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-100/50 bg-amber-50/60 text-amber-600">
                <Clock size={14} />
              </div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-800">
                Course Reminder
              </h2>
            </div>

            <div className="space-y-1 rounded-2xl border border-indigo-100/50 bg-indigo-50/20 p-3.5">
              <span className="rounded bg-indigo-100/60 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                Notice
              </span>
              <p className="text-xs font-medium leading-snug text-slate-800">
                Check your course Q&amp;A threads and session notes before upcoming tutor check-ins.
              </p>
            </div>
          </div>

          {/* Portal Action Card */}
          <div className="relative space-y-3.5 overflow-hidden rounded-3xl border border-indigo-100/60 bg-gradient-to-br from-indigo-50/50 via-white to-sky-50/30 p-5 shadow-2xs backdrop-blur-xl">
            <div className="pointer-events-none absolute bottom-0 right-0 h-28 w-28 rounded-full bg-indigo-100/30 blur-2xl" />

            <div className="flex items-center gap-2 text-indigo-600">
              <Calendar size={14} />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-800">
                Learner Portal
              </h2>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-800">
                Explore Open Courses
              </p>
              <p className="text-[11px] text-slate-500">
                Browse community courses, resources, and tutor discussions.
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigate('/community_student/courses')}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-xs font-medium text-white shadow-2xs transition-all hover:bg-indigo-700"
            >
              <span>View Course Directory</span>
              <ChevronRight size={13} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ComStudentDashboard;
