import { useState, useEffect, useMemo, useCallback } from 'react';
import type { MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  Search,
  Loader2,
  BookOpen,
  Calendar,
  Award,
  FileText,
  MoreVertical,
  Trash2,
  X,
  Globe,
  Plus,
} from 'lucide-react';
import AdminHeader from '../../Components/AdminHeader';
import { account, databases, appwriteConfig } from '../../appwrite/Client';
import { Query } from 'appwrite';

interface Assignment {
  $id: string;
  $createdAt: string;
  courseId: string;
  lecturerId: string;
  title: string;
  description: string;
  dueDate: string;
  totalMarks: number;
  accessScope?: string;
}

interface Course {
  $id: string;
  courseCode: string;
  courseTitle: string;
  accessScope?: string;
  lecturerId?: string;
  instructorId?: string;
}

const ComTutorAssignmentView = () => {
  const navigate = useNavigate();

  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedCourseId, setSelectedCourseId] = useState<string>('all');
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string>('');
  const [error, setError] = useState<string>('');

  const fetchCommunityAssignmentsData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const user = await account.get();
      if (!user?.$id) {
        setError('You must be signed in to view assignments.');
        return;
      }

      // 1. Fetch courses created by this community tutor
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

      const communityCourseIds = communityCourses.map((c) => c.$id);
      if (communityCourseIds.length === 0) {
        setAssignments([]);
        return;
      }

      // 2. Fetch assignments for these community courses
      const assignmentsRes = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.assignmentId || 'assignments',
        [Query.equal('courseId', communityCourseIds), Query.limit(100)]
      );

      const courseIdSet = new Set(communityCourseIds);
      const sortedAssignments = (
        (assignmentsRes.documents as unknown as Assignment[]) || []
      )
        .filter((a) => courseIdSet.has(a.courseId))
        .sort(
          (a, b) =>
            new Date(b.$createdAt).getTime() - new Date(a.$createdAt).getTime()
        );

      setAssignments(sortedAssignments);
    } catch (err) {
      console.error('Failed to fetch community assignments:', err);
      setError('Failed to load community assignments from database.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCommunityAssignmentsData();
  }, [fetchCommunityAssignmentsData]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = () => setActiveMenuId(null);
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  const handleDelete = async (id: string, e: MouseEvent) => {
    e.stopPropagation();
    setActiveMenuId(null);

    if (
      !window.confirm(
        'Are you sure you want to delete this assignment? All associated learner submissions will also be deleted.'
      )
    ) {
      return;
    }

    try {
      setDeletingId(id);

      const submissionsRes = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.submissionsId || 'submissions',
        [Query.equal('assignmentId', id), Query.limit(200)]
      );

      const deletionPromises = submissionsRes.documents.map((sub: any) =>
        databases.deleteDocument(
          appwriteConfig.databaseId,
          appwriteConfig.submissionsId || 'submissions',
          sub.$id
        )
      );

      await Promise.allSettled(deletionPromises);

      await databases.deleteDocument(
        appwriteConfig.databaseId,
        appwriteConfig.assignmentId || 'assignments',
        id
      );

      setAssignments((prev) => prev.filter((item) => item.$id !== id));
      setSuccessMessage(
        'Assignment and associated submissions deleted successfully.'
      );
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err: any) {
      console.error('Error deleting assignment and submissions:', err);
      setError(
        err?.message || 'Failed to delete assignment and submissions.'
      );
      setTimeout(() => setError(''), 4000);
    } finally {
      setDeletingId(null);
    }
  };

  const filteredAssignments = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();

    return assignments.filter((assignment) => {
      if (selectedCourseId !== 'all' && assignment.courseId !== selectedCourseId) {
        return false;
      }

      if (term) {
        const matchesTitle = assignment.title?.toLowerCase().includes(term);
        const matchesDesc = assignment.description?.toLowerCase().includes(term);
        if (!matchesTitle && !matchesDesc) return false;
      }

      return true;
    });
  }, [assignments, selectedCourseId, searchTerm]);

  const getCourseDetails = (courseId: string) =>
    courses.find((c) => c.$id === courseId);

  return (
    <div className="relative min-h-screen w-full bg-[#fbfbfc] px-4 py-6 text-slate-800 antialiased selection:bg-indigo-50 selection:text-indigo-900 sm:px-6 lg:px-8">
      {/* Background ambient light glow */}
      <div className="pointer-events-none absolute -top-10 left-1/3 h-80 w-80 rounded-full bg-indigo-500/5 blur-3xl" />

      <div className="relative mx-auto w-full max-w-7xl space-y-6 pb-16">
        <AdminHeader
          title="Community Assignments"
          description="Create, manage, and track assignments posted across your community courses."
          ctaText="Create Assignment"
          ctaUrl="/community_tutor/assignments/create"
          ctaIcon={<Plus size={16} />}
          icon={<ClipboardList size={20} />}
          badgeText="Community Track"
        />

        {/* Feedback Alerts */}
        {successMessage && (
          <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-800 shadow-xs">
            <span>{successMessage}</span>
            <button
              type="button"
              onClick={() => setSuccessMessage('')}
              className="cursor-pointer p-0.5 text-emerald-700 hover:text-emerald-950"
              aria-label="Dismiss success message"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {error && (
          <div className="flex items-center justify-between rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-800 shadow-xs">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError('')}
              className="cursor-pointer p-0.5 text-red-700 hover:text-red-950"
              aria-label="Dismiss error message"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Filter Tabs Section */}
        <div className="space-y-4 rounded-3xl border border-slate-200/70 bg-white/90 p-5 shadow-xs backdrop-blur-xl">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <BookOpen size={13} className="text-indigo-500" />
                <span>Filter by Community Course</span>
              </div>

              {selectedCourseId !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedCourseId('all')}
                  className="cursor-pointer text-[11px] font-medium text-indigo-600 transition-colors hover:text-indigo-700"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="scrollbar-none flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedCourseId('all')}
                className={`flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold shadow-2xs transition-all ${
                  selectedCourseId === 'all'
                    ? 'border border-indigo-200/80 bg-indigo-50 text-indigo-700 shadow-indigo-100/50'
                    : 'border border-slate-200/60 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>All Community Courses</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] ${
                    selectedCourseId === 'all'
                      ? 'bg-indigo-100 text-indigo-700'
                      : 'bg-slate-200/70 text-slate-500'
                  }`}
                >
                  {assignments.length}
                </span>
              </button>

              {courses.map((course) => {
                const count = assignments.filter(
                  (a) => a.courseId === course.$id
                ).length;
                const isSelected = selectedCourseId === course.$id;

                return (
                  <button
                    key={course.$id}
                    type="button"
                    onClick={() => setSelectedCourseId(course.$id)}
                    className={`flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold shadow-2xs transition-all ${
                      isSelected
                        ? 'border border-indigo-200/80 bg-indigo-50 text-indigo-700 shadow-indigo-100/50'
                        : 'border border-slate-200/60 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <span className="font-bold">{course.courseCode}</span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] ${
                        isSelected
                          ? 'bg-indigo-100 text-indigo-700'
                          : 'bg-slate-200/70 text-slate-500'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Search Bar & Counter */}
        <div className="flex flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-center">
          <div className="relative max-w-md flex-1">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
              size={16}
            />
            <input
              type="text"
              placeholder="Search assignments by title or description..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-2xl border border-slate-200/70 bg-white/90 py-3 pl-11 pr-10 text-xs text-slate-900 shadow-xs backdrop-blur-xl transition-all placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer p-1 text-slate-400 hover:text-slate-600"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <span className="px-1 text-xs font-semibold text-slate-500">
            Showing: {filteredAssignments.length} Assignments
          </span>
        </div>

        {/* Assignments Grid */}
        {loading ? (
          <div className="flex items-center justify-center rounded-3xl border border-slate-200/70 bg-white/70 py-20 backdrop-blur-xl">
            <div className="flex flex-col items-center gap-2">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
              <p className="text-xs text-slate-400">
                Loading community assignments...
              </p>
            </div>
          </div>
        ) : filteredAssignments.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredAssignments.map((assignment) => {
              const course = getCourseDetails(assignment.courseId);
              const formattedDate = assignment.dueDate
                ? new Date(assignment.dueDate).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : 'No due date';
              const isDeleting = deletingId === assignment.$id;

              return (
                <div
                  key={assignment.$id}
                  className="relative flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/70 bg-white/90 p-5 shadow-xs backdrop-blur-xl transition-all hover:border-indigo-200 hover:bg-white"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-lg border border-indigo-100/80 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold tracking-wide text-indigo-700">
                          {course ? course.courseCode : 'Course'}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-lg border border-indigo-200/60 bg-indigo-50/60 px-2 py-0.5 text-[10px] font-semibold text-indigo-600">
                          <Globe size={10} />
                          <span>Community</span>
                        </span>
                        <span className="flex items-center gap-1 rounded-md border border-emerald-100/80 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-600">
                          <Award size={12} />
                          <span>{assignment.totalMarks} Marks</span>
                        </span>
                      </div>

                      {/* 3-Dots Action Menu */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveMenuId(
                              activeMenuId === assignment.$id
                                ? null
                                : assignment.$id
                            );
                          }}
                          className="cursor-pointer rounded-xl p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
                          aria-label="Assignment options"
                        >
                          <MoreVertical size={16} />
                        </button>

                        {activeMenuId === assignment.$id && (
                          <div
                            className="animate-in fade-in zoom-in-95 absolute right-0 z-20 mt-1 w-44 rounded-2xl border border-slate-100 bg-white py-1.5 text-xs shadow-xl duration-150"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={(e) => handleDelete(assignment.$id, e)}
                              disabled={isDeleting}
                              className="flex w-full cursor-pointer items-center gap-2 px-4 py-2 text-left font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                            >
                              {isDeleting ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : (
                                <Trash2 size={14} />
                              )}
                              <span>Delete Assignment</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <h4 className="line-clamp-1 text-xs font-bold text-slate-900">
                        {assignment.title}
                      </h4>
                      <p className="line-clamp-2 text-[11px] leading-relaxed text-slate-500">
                        {assignment.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                    <span className="flex items-center gap-1 font-medium text-slate-400">
                      <Calendar size={12} className="text-indigo-500" />
                      <span>{formattedDate}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/community_tutor/submissions/${assignment.$id}`
                        )
                      }
                      className="cursor-pointer font-semibold text-indigo-600 hover:underline"
                    >
                      View Submissions
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2 rounded-[2rem] border border-dashed border-slate-200/80 bg-white/50 py-16 text-center">
            <FileText size={24} className="mx-auto mb-1 text-slate-300" />
            <p className="text-xs font-semibold text-slate-700">
              No Community Assignments Found
            </p>
            <p className="mx-auto max-w-xs text-[11px] text-slate-400">
              No assignments match your selected community course filter or search query.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ComTutorAssignmentView;