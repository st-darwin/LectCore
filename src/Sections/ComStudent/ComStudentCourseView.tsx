import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  ArrowRight,
  Loader2,
  GraduationCap,
  Search,
  Layers,
  Building2,
  Users,
  X,
} from 'lucide-react';
import { account, databases, appwriteConfig } from '../../appwrite/Client';
import { Query } from 'appwrite';

interface Course {
  $id: string;
  courseCode?: string;
  courseTitle?: string;
  title?: string;
  department?: string;
  category?: string;
  track?: string;
  level?: string;
  tutorName?: string;
  accessScope?: string;
}

type CourseTab = 'all' | 'community' | 'institutional';

const ComStudentCourseView = () => {
  const navigate = useNavigate();

  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<CourseTab>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const fetchEnrolledCourses = useCallback(async () => {
    try {
      setLoading(true);

      const user = await account.get();
      if (!user) {
        setCourses([]);
        return;
      }

      const enrollmentsRes = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.enrollmentsId,
        [Query.equal('studentId', user.$id)]
      );

      const courseIds = enrollmentsRes.documents
        .map((doc: any) => doc.courseId)
        .filter(Boolean);

      if (courseIds.length === 0) {
        setCourses([]);
        return;
      }

      const coursesRes = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.courseId,
        [Query.equal('$id', courseIds)]
      );

      setCourses(coursesRes.documents as unknown as Course[]);
    } catch (err) {
      console.error('Failed to load enrolled community courses:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEnrolledCourses();
  }, [fetchEnrolledCourses]);

  const getCourseTitle = (course: Course) =>
    course.courseTitle || course.title || 'Untitled Course';

  const getCourseMeta = (course: Course) =>
    course.department ||
    course.category ||
    course.track ||
    (course.tutorName ? `Tutor: ${course.tutorName}` : 'Community Course');

  const tabCourses = useMemo(() => {
    if (activeTab === 'community') {
      return courses.filter(
        (course) => course.accessScope?.toLowerCase() === 'community'
      );
    }

    if (activeTab === 'institutional') {
      return courses.filter(
        (course) => course.accessScope?.toLowerCase() === 'institutional'
      );
    }

    return courses;
  }, [courses, activeTab]);

  const filteredCourses = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();
    if (!search) return tabCourses;

    return tabCourses.filter((course) =>
      [
        course.courseCode,
        getCourseTitle(course),
        getCourseMeta(course),
        course.level,
      ]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(search))
    );
  }, [tabCourses, searchTerm]);

  const communityCount = useMemo(
    () =>
      courses.filter(
        (course) => course.accessScope?.toLowerCase() === 'community'
      ).length,
    [courses]
  );

  const institutionalCount = useMemo(
    () =>
      courses.filter(
        (course) => course.accessScope?.toLowerCase() === 'institutional'
      ).length,
    [courses]
  );

  const tabs: { id: CourseTab; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: courses.length },
    { id: 'community', label: 'Community', count: communityCount },
    { id: 'institutional', label: 'Institutional', count: institutionalCount },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 pb-16 animate-in fade-in duration-300 sm:px-6 sm:space-y-8 lg:px-8">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-[2rem] border border-indigo-100/60 bg-gradient-to-br from-indigo-50/50 via-white to-sky-50/30 p-6 shadow-lg shadow-indigo-100/30 sm:rounded-[2.5rem] sm:p-10">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-indigo-100/40 blur-3xl sm:h-64 sm:w-64" />
        <div className="pointer-events-none absolute -bottom-12 -left-12 h-48 w-48 rounded-full bg-blue-100/30 blur-3xl sm:h-64 sm:w-64" />

        <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-100/80 bg-white/80 px-3 py-1 text-[10px] font-bold text-indigo-600 shadow-2xs backdrop-blur-md sm:text-[11px]">
              <GraduationCap size={14} className="shrink-0 text-indigo-500" />
              <span>Enrolled Courses</span>
            </div>

            <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl md:text-3xl">
              My Enrolled Courses
            </h1>

            <p className="max-w-xl text-xs font-normal leading-relaxed text-slate-500 sm:text-sm">
              Access your enrolled community courses, course materials, and tutor discussions in one place.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/community_student/courses/browse')}
            className="flex w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-xs font-semibold text-white shadow-md shadow-indigo-600/20 transition-all hover:scale-105 hover:bg-indigo-700 active:scale-95 sm:w-auto sm:px-6 sm:py-3.5"
          >
            <Search size={15} />
            <span>Browse All Courses</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-[2.5rem] border border-slate-100 bg-white/60 py-24 shadow-2xs backdrop-blur-sm">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        </div>
      ) : courses.length > 0 ? (
        <>
          {/* Filter Tabs & Search */}
          <div className="flex flex-col justify-between gap-4 pt-1 lg:flex-row lg:items-center">
            <div className="scrollbar-none flex w-full items-center gap-1 overflow-x-auto rounded-2xl bg-slate-100/70 p-1 lg:w-fit">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
                    activeTab === tab.id
                      ? 'bg-white text-indigo-600 shadow-xs'
                      : 'text-slate-500 hover:bg-white/40 hover:text-slate-800'
                  }`}
                >
                  {tab.id === 'community' && <Users size={13} className="shrink-0" />}
                  {tab.id === 'institutional' && <Building2 size={13} className="shrink-0" />}
                  {tab.id === 'all' && <Layers size={13} className="shrink-0" />}

                  <span>{tab.label}</span>

                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                      activeTab === tab.id
                        ? 'bg-indigo-50 text-indigo-600'
                        : 'bg-slate-200/60 text-slate-500'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex w-full items-center justify-between gap-3 lg:w-auto lg:justify-end">
              <div className="relative w-full sm:w-64">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search courses..."
                  className="w-full rounded-xl border border-slate-200/80 bg-white py-2.5 pl-10 pr-9 text-xs text-slate-700 shadow-2xs outline-none transition-all placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-50"
                />

                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 transition-colors hover:text-slate-700"
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <span className="hidden shrink-0 text-xs font-medium text-slate-400 sm:inline-block">
                {filteredCourses.length}{' '}
                {filteredCourses.length === 1 ? 'course' : 'courses'}
              </span>
            </div>
          </div>

          {/* Courses Grid */}
          {filteredCourses.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
              {filteredCourses.map((course) => {
                const scope = course.accessScope?.toLowerCase();

                return (
                  <div
                    key={course.$id}
                    onClick={() =>
                      navigate(`/community_student/courses/${course.$id}`)
                    }
                    className="group flex cursor-pointer flex-col justify-between rounded-[2rem] border border-slate-100 bg-white/80 p-5 shadow-xs backdrop-blur-md transition-all duration-300 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-50/50 sm:rounded-[2.5rem] sm:p-6"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full border border-indigo-100/60 bg-indigo-50/80 px-3 py-1 text-[10px] font-bold tracking-wider text-indigo-600">
                          {course.courseCode || 'COURSE'}
                        </span>

                        {course.level && (
                          <span className="whitespace-nowrap rounded-full bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-400">
                            {course.level} Level
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {scope === 'community' ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-100 bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold text-indigo-600">
                            <Users size={11} />
                            Community
                          </span>
                        ) : scope === 'institutional' ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-100 bg-sky-50 px-2.5 py-0.5 text-[10px] font-bold text-sky-600">
                            <Building2 size={11} />
                            Institutional
                          </span>
                        ) : null}
                      </div>

                      <div className="space-y-1">
                        <h3 className="line-clamp-2 text-sm font-extrabold leading-snug text-slate-800 transition-colors group-hover:text-indigo-600">
                          {getCourseTitle(course)}
                        </h3>

                        <p className="text-xs font-medium text-slate-400">
                          {getCourseMeta(course)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-slate-100/80 pt-4 text-xs font-bold text-indigo-600">
                      <span className="flex items-center gap-1.5 text-slate-600 transition-colors group-hover:text-indigo-600">
                        <BookOpen size={14} className="shrink-0 text-indigo-500" />
                        <span>View Materials</span>
                      </span>

                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-indigo-50/80 text-indigo-600 transition-transform group-hover:translate-x-1">
                        <ArrowRight size={14} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4 rounded-[2.5rem] border border-dashed border-slate-200/80 bg-white/60 p-8 py-20 text-center backdrop-blur-sm">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50/80 text-indigo-600 shadow-2xs">
                <Search size={24} />
              </div>

              <div className="mx-auto max-w-sm space-y-1">
                <h3 className="text-sm font-bold text-slate-800">
                  No matching courses found
                </h3>

                <p className="text-xs leading-relaxed text-slate-400">
                  {searchTerm
                    ? 'Try a different search term or clear your search.'
                    : 'There are no enrolled courses in this tab yet.'}
                </p>
              </div>

              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="cursor-pointer rounded-xl bg-indigo-50 px-5 py-2.5 text-xs font-bold text-indigo-600 transition-colors hover:bg-indigo-100"
                >
                  Clear Search
                </button>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4 rounded-[2.5rem] border border-dashed border-slate-200/80 bg-white/60 p-8 py-20 text-center backdrop-blur-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50/80 text-indigo-600 shadow-2xs">
            <Layers size={24} />
          </div>

          <div className="mx-auto max-w-sm space-y-1">
            <h3 className="text-sm font-bold text-slate-800">
              No courses enrolled yet
            </h3>

            <p className="text-xs leading-relaxed text-slate-400">
              You haven&apos;t enrolled in any community courses yet. Browse available courses to get started.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/community_student/courses/browse')}
            className="cursor-pointer rounded-2xl bg-indigo-600 px-6 py-3 text-xs font-semibold text-white shadow-md shadow-indigo-600/20 transition-all hover:scale-105 hover:bg-indigo-700 active:scale-95"
          >
            Browse Open Courses
          </button>
        </div>
      )}
    </div>
  );
};

export default ComStudentCourseView;
