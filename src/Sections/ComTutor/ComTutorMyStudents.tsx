import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Users,
  Search,
  Mail,
  Loader2,
  BookOpen,
  Layers,
  Phone,
  Globe,
  Download,
  X,
  Check,
  FileText,
} from 'lucide-react';

import Header from '../../Components/AdminHeader';
import { account, databases, appwriteConfig } from '../../appwrite/Client';
import { Query } from 'appwrite';

interface Student {
  $id: string;
  userId?: string;
  name: string;
  email: string;
  department?: string;
  level?: string;
  campusId?: string;
  phone?: string;
  role?: string;
  university?: string;
}

interface Course {
  $id: string;
  courseCode: string;
  courseTitle: string;
  accessScope?: string;
  lecturerId?: string;
  instructorId?: string;
}

interface Enrollment {
  $id: string;
  studentId: string;
  courseId: string;
}

const normalize = (value?: string) => value?.trim().toLowerCase() || '';

const escapeHTML = (value?: string) =>
  (value || 'N/A')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

const matchesStudentId = (student: Student, targetId: string) =>
  student.$id === targetId || (!!student.userId && student.userId === targetId);

const ComTutorMyStudents = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedCourseId, setSelectedCourseId] = useState<string>('all');
  const [selectedLevel, setSelectedLevel] = useState<string>('all');

  // Export modal states
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [exportCourseId, setExportCourseId] = useState<string>('');
  const [selectedExportIds, setSelectedExportIds] = useState<string[]>([]);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState<boolean>(false);

  const fetchCommunityTutorData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const user = await account.get();
      if (!user?.$id) {
        setError('You must be signed in to view enrolled students.');
        return;
      }

      // 1. Fetch courses owned by this community tutor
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
        (course) => normalize(course.accessScope) === 'community'
      );

      setCourses(communityCourses);

      const communityCourseIds = communityCourses.map((course) => course.$id);
      if (communityCourseIds.length === 0) {
        setStudents([]);
        setEnrollments([]);
        return;
      }

      // 2. Fetch enrollments for community courses
      const enrollmentsRes = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.enrollmentsId,
        [Query.equal('courseId', communityCourseIds), Query.limit(500)]
      );

      const courseIdSet = new Set(communityCourseIds);
      const fetchedEnrollments = (
        (enrollmentsRes.documents as unknown as Enrollment[]) || []
      ).filter((item) => courseIdSet.has(item.courseId));

      setEnrollments(fetchedEnrollments);

      const enrolledStudentIds = Array.from(
        new Set(fetchedEnrollments.map((item) => item.studentId).filter(Boolean))
      );

      if (enrolledStudentIds.length === 0) {
        setStudents([]);
        return;
      }

      // 3. Fetch enrolled student profiles regardless of role
      const studentsRes = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.userCollectionId,
        [Query.limit(500)]
      );

      const allUsers = (studentsRes.documents as unknown as Student[]) || [];
      const enrolledStudents = allUsers.filter((profile) =>
        enrolledStudentIds.some((id) => matchesStudentId(profile, id))
      );

      setStudents(enrolledStudents);
    } catch (err) {
      console.error('Failed to fetch enrolled students:', err);
      setError('Failed to load enrolled students for your community courses.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCommunityTutorData();
  }, [fetchCommunityTutorData]);

  const isStudentEnrolledInCourse = useCallback(
    (student: Student, courseId: string) =>
      enrollments.some(
        (enrollment) =>
          enrollment.courseId === courseId &&
          matchesStudentId(student, enrollment.studentId)
      ),
    [enrollments]
  );

  const getCourseStudentCount = useCallback(
    (courseId: string) => {
      const enrolledIds = enrollments
        .filter((item) => item.courseId === courseId && item.studentId)
        .map((item) => item.studentId);

      return students.filter((student) =>
        enrolledIds.some((id) => matchesStudentId(student, id))
      ).length;
    },
    [enrollments, students]
  );

  const availableLevels = useMemo(() => {
    const courseIdSet = new Set(courses.map((course) => course.$id));

    const enrolledStudents = students.filter((student) =>
      enrollments.some(
        (enrollment) =>
          courseIdSet.has(enrollment.courseId) &&
          matchesStudentId(student, enrollment.studentId)
      )
    );

    return Array.from(
      new Set(enrolledStudents.map((student) => student.level).filter(Boolean))
    ) as string[];
  }, [courses, enrollments, students]);

  const filteredStudents = useMemo(() => {
    const courseIdSet = new Set(courses.map((course) => course.$id));
    const term = searchTerm.trim().toLowerCase();

    return students.filter((student) => {
      if (selectedCourseId !== 'all') {
        if (!isStudentEnrolledInCourse(student, selectedCourseId)) {
          return false;
        }
      } else {
        const enrolledInAnyCommunityCourse = enrollments.some(
          (enrollment) =>
            courseIdSet.has(enrollment.courseId) &&
            matchesStudentId(student, enrollment.studentId)
        );
        if (!enrolledInAnyCommunityCourse) return false;
      }

      if (selectedLevel !== 'all' && student.level !== selectedLevel) {
        return false;
      }

      if (term) {
        const matches =
          student.name?.toLowerCase().includes(term) ||
          student.email?.toLowerCase().includes(term) ||
          student.campusId?.toLowerCase().includes(term) ||
          student.phone?.toLowerCase().includes(term);

        if (!matches) return false;
      }

      return true;
    });
  }, [
    courses,
    enrollments,
    isStudentEnrolledInCourse,
    students,
    searchTerm,
    selectedCourseId,
    selectedLevel,
  ]);

  const exportCourseStudents = useMemo(() => {
    if (!exportCourseId) return [];
    return students.filter((student) =>
      isStudentEnrolledInCourse(student, exportCourseId)
    );
  }, [exportCourseId, isStudentEnrolledInCourse, students]);

  const openExportModal = () => {
    setExportCourseId(courses[0]?.$id || '');
    setSelectedExportIds([]);
    setIsExportModalOpen(true);
  };

  const closeExportModal = () => {
    setIsExportModalOpen(false);
    setSelectedExportIds([]);
  };

  const toggleExportStudent = (studentId: string) => {
    setSelectedExportIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    );
  };

  const toggleSelectAll = () => {
    if (selectedExportIds.length === exportCourseStudents.length) {
      setSelectedExportIds([]);
    } else {
      setSelectedExportIds(exportCourseStudents.map((student) => student.$id));
    }
  };

  const generatePDF = () => {
    const selectedStudents = exportCourseStudents.filter((student) =>
      selectedExportIds.includes(student.$id)
    );
    const selectedCourse = courses.find(
      (course) => course.$id === exportCourseId
    );

    if (!selectedCourse || selectedStudents.length === 0) return;

    setIsGeneratingPDF(true);

    try {
      const studentRows = selectedStudents
        .map(
          (student, index) => `
            <tr>
              <td>${index + 1}</td>
              <td>${escapeHTML(student.name)}</td>
              <td>${escapeHTML(student.campusId)}</td>
              <td>${escapeHTML(student.department)}</td>
              <td>${escapeHTML(student.level)}</td>
              <td>${escapeHTML(student.phone)}</td>
              <td>${escapeHTML(student.email)}</td>
            </tr>
          `
        )
        .join('');

      const printWindow = window.open('', '_blank');

      if (!printWindow) {
        alert(
          'Your browser blocked the PDF window. Please allow pop-ups and try again.'
        );
        return;
      }

      const documentHTML = `
        <!DOCTYPE html>
        <html>
          <head>
            <title>${escapeHTML(selectedCourse.courseCode)} - Enrolled Students</title>
            <meta charset="UTF-8" />
            <style>
              * {
                box-sizing: border-box;
              }

              body {
                font-family: Arial, Helvetica, sans-serif;
                color: #1e293b;
                margin: 32px;
                font-size: 11px;
              }

              .document-header {
                padding-bottom: 20px;
                border-bottom: 1px solid #e2e8f0;
                margin-bottom: 24px;
              }

              .eyebrow {
                color: #4f46e5;
                text-transform: uppercase;
                letter-spacing: 1.5px;
                font-size: 9px;
                font-weight: 700;
                margin-bottom: 10px;
              }

              h1 {
                font-size: 23px;
                font-weight: 600;
                margin: 0 0 8px;
                color: #0f172a;
              }

              .course-title {
                color: #64748b;
                font-size: 12px;
                margin: 0;
              }

              .metadata {
                display: flex;
                flex-wrap: wrap;
                gap: 24px;
                margin-top: 18px;
                color: #64748b;
              }

              .metadata strong {
                color: #334155;
                font-weight: 600;
              }

              table {
                width: 100%;
                border-collapse: collapse;
                font-size: 9px;
              }

              th {
                text-align: left;
                color: #64748b;
                background: #f8fafc;
                font-weight: 600;
                padding: 10px 7px;
                border-bottom: 1px solid #e2e8f0;
              }

              td {
                padding: 9px 7px;
                border-bottom: 1px solid #edf2f7;
                color: #475569;
                overflow-wrap: anywhere;
              }

              tr {
                page-break-inside: avoid;
              }

              .footer {
                margin-top: 32px;
                padding-top: 12px;
                border-top: 1px solid #e2e8f0;
                color: #94a3b8;
                font-size: 9px;
              }

              @page {
                size: landscape;
                margin: 14mm;
              }

              @media print {
                body {
                  margin: 0;
                }
              }
            </style>
          </head>

          <body>
            <header class="document-header">
              <div class="eyebrow">Community Course Roster</div>

              <h1>${escapeHTML(selectedCourse.courseCode)}</h1>

              <p class="course-title">
                ${escapeHTML(selectedCourse.courseTitle)}
              </p>

              <div class="metadata">
                <span>
                  <strong>Total selected:</strong>
                  ${selectedStudents.length}
                </span>

                <span>
                  <strong>Scope:</strong>
                  Community
                </span>

                <span>
                  <strong>Generated:</strong>
                  ${new Date().toLocaleDateString()}
                </span>
              </div>
            </header>

            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Student Name</th>
                  <th>Matric / Campus ID</th>
                  <th>Department</th>
                  <th>Level</th>
                  <th>Phone</th>
                  <th>Email</th>
                </tr>
              </thead>
              <tbody>
                ${studentRows}
              </tbody>
            </table>

            <footer class="footer">
              Enrolled student list generated from the community tutor dashboard.
            </footer>

            <script>
              window.onload = () => {
                window.focus();
                window.print();
              };

              window.onafterprint = () => {
                window.close();
              };
            </script>
          </body>
        </html>
      `;

      printWindow.document.open();
      printWindow.document.write(documentHTML);
      printWindow.document.close();
    } catch (err) {
      console.error('PDF generation failed:', err);
      alert('Unable to generate the PDF. Please try again.');
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full bg-[#fbfbfc] px-4 py-6 text-slate-800 antialiased selection:bg-indigo-50 selection:text-indigo-900 sm:px-6 lg:px-8">
      {/* Background ambient light glow */}
      <div className="pointer-events-none absolute -top-10 left-1/3 h-80 w-80 rounded-full bg-indigo-500/5 blur-3xl" />

      <div className="relative mx-auto w-full max-w-7xl space-y-6 pb-16">
        <Header
          title="My Students"
          description="View, filter, and export all students enrolled in your community courses."
          icon={<Users size={20} />}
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

        {/* Scope Summary & Export Action */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 rounded-2xl border border-indigo-100 bg-indigo-50/80 px-4 py-2 text-xs font-semibold text-indigo-700">
            <Globe size={14} className="text-indigo-600" />
            <span>Enrolled Students</span>
            <span className="rounded-lg bg-white px-2 py-0.5 text-[10px] font-bold text-indigo-600 shadow-2xs">
              {students.length}
            </span>
          </div>

          <button
            type="button"
            onClick={openExportModal}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm shadow-indigo-200/60 transition-all hover:bg-indigo-700 active:scale-[0.98]"
          >
            <Download size={15} />
            <span>Export List</span>
          </button>
        </div>

        {/* Filters */}
        <div className="space-y-4 rounded-3xl border border-slate-200/70 bg-white/90 p-5 shadow-xs backdrop-blur-xl">
          {/* Course filter */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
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
                className={`flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-semibold shadow-2xs transition-all ${
                  selectedCourseId === 'all'
                    ? 'border-indigo-200/80 bg-indigo-50 text-indigo-700 shadow-indigo-100/50'
                    : 'border-slate-200/60 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>All Community Courses</span>
              </button>

              {courses.map((course) => {
                const count = getCourseStudentCount(course.$id);
                const isSelected = selectedCourseId === course.$id;

                return (
                  <button
                    key={course.$id}
                    type="button"
                    onClick={() => setSelectedCourseId(course.$id)}
                    className={`flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-semibold shadow-2xs transition-all ${
                      isSelected
                        ? 'border-indigo-200/80 bg-indigo-50 text-indigo-700 shadow-indigo-100/50'
                        : 'border-slate-200/60 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <span>{course.courseCode}</span>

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

          {/* Level filter */}
          <div className="space-y-2 border-t border-slate-100 pt-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <Layers size={13} className="text-indigo-500" />
                <span>Filter by Academic Level</span>
              </div>

              {selectedLevel !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedLevel('all')}
                  className="cursor-pointer text-[11px] font-medium text-indigo-600 transition-colors hover:text-indigo-700"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="scrollbar-none flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedLevel('all')}
                className={`shrink-0 cursor-pointer whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-semibold shadow-2xs transition-all ${
                  selectedLevel === 'all'
                    ? 'border-indigo-200/80 bg-indigo-50 text-indigo-700 shadow-indigo-100/50'
                    : 'border-slate-200/60 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                All Levels
              </button>

              {availableLevels.map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setSelectedLevel(level)}
                  className={`shrink-0 cursor-pointer whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-semibold shadow-2xs transition-all ${
                    selectedLevel === level
                      ? 'border-indigo-200/80 bg-indigo-50 text-indigo-700 shadow-indigo-100/50'
                      : 'border-slate-200/60 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {level} Level
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Search and count */}
        <div className="flex flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-center">
          <div className="relative w-full flex-1 sm:max-w-md">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
              size={16}
            />

            <input
              type="text"
              placeholder="Search by name, email, campus ID, or phone..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              className="w-full rounded-2xl border border-slate-200/70 bg-white/90 py-3 pl-11 pr-10 text-xs text-slate-900 shadow-xs backdrop-blur-xl placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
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

          <div className="flex items-center gap-1.5 self-start rounded-xl border border-slate-200/70 bg-white/80 px-3 py-2 text-xs font-medium text-slate-600 sm:self-auto">
            <span>
              Showing: {filteredStudents.length}{' '}
              {filteredStudents.length === 1 ? 'Student' : 'Students'}
            </span>
          </div>
        </div>

        {/* Student table */}
        {loading ? (
          <div className="flex items-center justify-center rounded-3xl border border-slate-200/70 bg-white/70 py-20 backdrop-blur-xl">
            <div className="flex flex-col items-center gap-2">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
              <p className="text-xs text-slate-400">
                Loading enrolled students...
              </p>
            </div>
          </div>
        ) : filteredStudents.length > 0 ? (
          <div className="overflow-hidden rounded-[2rem] border border-slate-200/70 bg-white/95 shadow-2xs backdrop-blur-xl">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="px-6 py-4">Student Name</th>
                    <th className="px-6 py-4">Matric / Campus ID</th>
                    <th className="px-6 py-4">Phone Number</th>
                    <th className="px-6 py-4">Email Address</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100/80 text-xs">
                  {filteredStudents.map((student) => (
                    <tr
                      key={student.$id}
                      className="transition-colors hover:bg-indigo-50/30"
                    >
                      <td className="px-6 py-4 font-semibold text-slate-900">
                        <div className="flex items-center gap-3">
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-indigo-100 bg-indigo-50 text-[11px] font-semibold text-indigo-600">
                            {student.name
                              ? student.name.charAt(0).toUpperCase()
                              : 'S'}
                          </div>

                          <span
                            className="max-w-[220px] truncate"
                            title={student.name}
                          >
                            {student.name}
                          </span>
                        </div>
                      </td>

                      <td className="px-6 py-4 font-mono text-slate-600">
                        <span className="rounded-md border border-slate-200/60 bg-slate-100/80 px-2 py-1 text-[11px]">
                          {student.campusId || 'N/A'}
                        </span>
                      </td>

                      <td className="px-6 py-4 font-medium text-slate-600">
                        {student.phone ? (
                          <a
                            href={`tel:${student.phone}`}
                            className="flex items-center gap-1.5 text-indigo-600 hover:underline"
                          >
                            <Phone
                              size={12}
                              className="shrink-0 text-indigo-500"
                            />
                            <span>{student.phone}</span>
                          </a>
                        ) : (
                          <span className="italic text-slate-400">
                            Not provided
                          </span>
                        )}
                      </td>

                      <td className="px-6 py-4 text-slate-600">
                        <a
                          href={`mailto:${student.email}`}
                          className="flex max-w-[240px] items-center gap-1.5 truncate text-indigo-600 hover:underline"
                          title={student.email}
                        >
                          <Mail
                            size={12}
                            className="shrink-0 text-indigo-500"
                          />
                          <span className="truncate">{student.email}</span>
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="space-y-2 rounded-[2rem] border border-dashed border-slate-200/80 bg-white/50 py-16 text-center sm:rounded-[2.5rem]">
            <BookOpen size={24} className="mx-auto mb-1 text-slate-300" />
            <p className="text-xs font-semibold text-slate-700">
              No Students Found
            </p>
            <p className="mx-auto max-w-xs text-[11px] text-slate-400">
              No students match your selected course, level, or search query.
            </p>
          </div>
        )}

        {/* Export Modal */}
        {isExportModalOpen && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/40 p-3 backdrop-blur-[3px] sm:p-6"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                closeExportModal();
              }
            }}
          >
            <div className="my-auto flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-[24px] border border-slate-200/80 bg-white shadow-2xl shadow-slate-900/10 sm:rounded-[28px]">
              {/* Modal header */}
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-7">
                <div className="min-w-0">
                  <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <FileText size={17} />
                  </div>

                  <h2 className="text-base font-semibold tracking-tight text-slate-900">
                    Export student list
                  </h2>

                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    Choose a community course and select the enrolled students to
                    include in your PDF.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeExportModal}
                  aria-label="Close export modal"
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                >
                  <X size={17} />
                </button>
              </div>

              {/* Modal content */}
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-7">
                {/* Course selection */}
                <div className="space-y-2">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Select community course
                  </label>

                  <select
                    value={exportCourseId}
                    onChange={(event) => {
                      setExportCourseId(event.target.value);
                      setSelectedExportIds([]);
                    }}
                    className="w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 text-xs font-medium text-slate-700 outline-none transition-all focus:border-indigo-300 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                  >
                    {courses.length === 0 && (
                      <option value="">No community courses available</option>
                    )}

                    {courses.map((course) => (
                      <option key={course.$id} value={course.$id}>
                        {course.courseCode} — {course.courseTitle}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Selection summary */}
                {exportCourseId && (
                  <div className="flex flex-col gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-xs font-semibold text-slate-700">
                        Select students
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {selectedExportIds.length} of{' '}
                        {exportCourseStudents.length} selected
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={toggleSelectAll}
                      disabled={exportCourseStudents.length === 0}
                      className="cursor-pointer self-start rounded-lg px-3 py-2 text-[11px] font-semibold text-indigo-600 transition-colors hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-40 sm:self-auto"
                    >
                      {selectedExportIds.length ===
                      exportCourseStudents.length
                        ? 'Deselect all'
                        : 'Select all'}
                    </button>
                  </div>
                )}

                {!exportCourseId ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 py-12 text-center">
                    <BookOpen
                      size={22}
                      className="mx-auto mb-2 text-slate-300"
                    />
                    <p className="text-xs font-medium text-slate-500">
                      No community courses available
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Create a community course before exporting a student list.
                    </p>
                  </div>
                ) : exportCourseStudents.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 py-12 text-center">
                    <Users
                      size={22}
                      className="mx-auto mb-2 text-slate-300"
                    />
                    <p className="text-xs font-medium text-slate-500">
                      No enrolled students
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      There are no students enrolled in this course yet.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                          <Globe size={13} />
                        </div>

                        <div>
                          <p className="text-xs font-semibold text-slate-800">
                            Enrolled Students
                          </p>
                          <p className="text-[10px] text-slate-400">
                            All students enrolled in selected course
                          </p>
                        </div>
                      </div>

                      <span className="rounded-lg bg-indigo-50 px-2 py-1 text-[10px] font-semibold text-indigo-600">
                        {exportCourseStudents.length}
                      </span>
                    </div>

                    <div className="overflow-hidden rounded-xl border border-slate-100">
                      {exportCourseStudents.map((student) => {
                        const checked = selectedExportIds.includes(
                          student.$id
                        );

                        return (
                          <label
                            key={student.$id}
                            className="flex cursor-pointer items-center gap-3 border-b border-slate-100 px-3.5 py-3 transition-colors last:border-b-0 hover:bg-indigo-50/30"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                toggleExportStudent(student.$id)
                              }
                              className="h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 accent-indigo-600"
                            />

                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-[11px] font-semibold text-indigo-600">
                              {student.name?.charAt(0).toUpperCase() || 'S'}
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold text-slate-700">
                                {student.name}
                              </p>
                              <p className="mt-0.5 truncate text-[10px] text-slate-400">
                                {student.campusId ||
                                  student.email ||
                                  'Student'}
                              </p>
                            </div>

                            {checked && (
                              <Check
                                size={15}
                                className="shrink-0 text-indigo-600"
                              />
                            )}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Modal footer */}
              <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
                <button
                  type="button"
                  onClick={closeExportModal}
                  className="w-full cursor-pointer rounded-xl border border-slate-200 px-4 py-3 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-50 sm:w-auto"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={generatePDF}
                  disabled={
                    selectedExportIds.length === 0 || isGeneratingPDF
                  }
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-xs font-semibold text-white shadow-sm shadow-indigo-200/60 transition-all hover:bg-indigo-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
                >
                  {isGeneratingPDF ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Download size={14} />
                  )}

                  <span>
                    {isGeneratingPDF ? 'Preparing PDF...' : 'Export PDF'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ComTutorMyStudents;