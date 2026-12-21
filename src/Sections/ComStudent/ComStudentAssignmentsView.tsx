import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  Loader2,
  Calendar,
  Award,
  CheckCircle2,
  Clock,
  FileText,
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCheck,
  MessageSquare,
  Building,
  Globe,
  Search,
  X,
} from 'lucide-react';
import AdminHeader from '../../Components/AdminHeader';
import { account, databases, appwriteConfig } from '../../appwrite/Client';
import { Query } from 'appwrite';

interface Assignment {
  $id: string;
  $createdAt: string;
  courseId: string;
  title: string;
  description: string;
  dueDate: string;
  totalMarks: number;
  accessScope?: string;
}

interface Course {
  $id: string;
  courseCode?: string;
  code?: string;
  title?: string;
  accessScope?: string;
}

interface Submission {
  $id: string;
  assignmentId: string;
  studentId: string;
  submittedAt: string;
  grade?: number;
  feedback?: string;
}

type ScopeTab = 'community' | 'institutional';

const ComStudentAssignmentsView = () => {
  const navigate = useNavigate();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [coursesMap, setCoursesMap] = useState<
    Record<string, { code: string; accessScope: string }>
  >({});
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeScopeTab, setActiveScopeTab] = useState<ScopeTab>('community');
  const [filterTab, setFilterTab] = useState<'all' | 'pending' | 'completed'>(
    'all'
  );
  const [searchQuery, setSearchQuery] = useState('');

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const user = await account.get();
      if (!user) return;

      // 1. Fetch learner's course enrollments
      const enrollmentsRes = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.enrollmentsId || 'enrollments',
        [Query.equal('studentId', user.$id)]
      );

      const enrolledCourseIds = enrollmentsRes.documents
        .map((doc: any) => doc.courseId)
        .filter(Boolean);

      if (enrolledCourseIds.length === 0) {
        setAssignments([]);
        setCoursesMap({});
        setSubmissions([]);
        return;
      }

      // 2. Fetch enrolled courses
      const coursesRes = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.courseId || 'courses',
        [Query.equal('$id', enrolledCourseIds)]
      );

      const map: Record<string, { code: string; accessScope: string }> = {};

      coursesRes.documents.forEach((doc: any) => {
        const courseDoc = doc as unknown as Course;
        map[courseDoc.$id] = {
          code:
            courseDoc.code ||
            courseDoc.courseCode ||
            courseDoc.title ||
            'Course',
          accessScope: courseDoc.accessScope || 'community',
        };
      });

      setCoursesMap(map);

      // 3. Fetch assignments for enrolled courses
      const assignmentsRes = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.assignmentId || 'assignments',
        [Query.equal('courseId', enrolledCourseIds)]
      );

      const sortedAssignments = (
        assignmentsRes.documents as unknown as Assignment[]
      ).sort(
        (a, b) =>
          new Date(b.$createdAt).getTime() - new Date(a.$createdAt).getTime()
      );

      setAssignments(sortedAssignments);

      // 4. Fetch learner's submissions
      const submissionsRes = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.submissionsId || 'submissions',
        [Query.equal('studentId', user.$id)]
      );

      setSubmissions(submissionsRes.documents as unknown as Submission[]);
    } catch (err) {
      console.error('Failed to fetch community assignments data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const submissionsByAssignmentId = useMemo(() => {
    const map = new Map<string, Submission>();
    submissions.forEach((sub) => {
      map.set(sub.assignmentId, sub);
    });
    return map;
  }, [submissions]);

  const processedAssignments = useMemo(() => {
    return assignments.map((assignment) => {
      const submission = submissionsByAssignmentId.get(assignment.$id);
      const isSubmitted = !!submission;
      const isGraded =
        submission?.grade !== undefined && submission?.grade !== null;
      const isPastDue = new Date() > new Date(assignment.dueDate);
      const courseInfo = coursesMap[assignment.courseId];
      const courseCode = courseInfo?.code || assignment.courseId;
      const accessScope = (
        assignment.accessScope ||
        courseInfo?.accessScope ||
        'community'
      )
        .trim()
        .toLowerCase();

      return {
        ...assignment,
        courseCode,
        accessScope,
        submission,
        isSubmitted,
        isGraded,
        isPastDue,
      };
    });
  }, [assignments, coursesMap, submissionsByAssignmentId]);

  const communityCount = useMemo(
    () =>
      processedAssignments.filter((item) => item.accessScope === 'community')
        .length,
    [processedAssignments]
  );

  const institutionalCount = useMemo(
    () =>
      processedAssignments.filter((item) => item.accessScope !== 'community')
        .length,
    [processedAssignments]
  );

  const scopeAssignments = useMemo(() => {
    const search = searchQuery.trim().toLowerCase();

    return processedAssignments.filter((item) => {
      const matchesScope =
        activeScopeTab === 'community'
          ? item.accessScope === 'community'
          : item.accessScope !== 'community';

      const matchesSearch =
        !search ||
        item.title?.toLowerCase().includes(search) ||
        item.description?.toLowerCase().includes(search) ||
        item.courseCode?.toLowerCase().includes(search);

      return matchesScope && matchesSearch;
    });
  }, [processedAssignments, activeScopeTab, searchQuery]);

  const filteredAssignments = useMemo(() => {
    return scopeAssignments.filter((item) => {
      if (filterTab === 'pending') return !item.isSubmitted;
      if (filterTab === 'completed') return item.isSubmitted;
      return true;
    });
  }, [scopeAssignments, filterTab]);

  const allCount = scopeAssignments.length;
  const pendingCount = scopeAssignments.filter((item) => !item.isSubmitted).length;
  const completedCount = scopeAssignments.filter(
    (item) => item.isSubmitted
  ).length;

  return (
    <div className="space-y-6 pb-16 animate-in fade-in duration-300">
      <AdminHeader
        title="My Assignments"
        description="Track your community coursework, view deadlines, submit assignments, and check tutor feedback."
        icon={<ClipboardList size={20} />}
        badgeText="Community Portal"
      />

      {/* Community vs Institutional Tabs */}
      <div className="flex w-fit items-center gap-2 rounded-2xl bg-slate-100/80 p-1.5">
        <button
          type="button"
          onClick={() => {
            setActiveScopeTab('community');
            setFilterTab('all');
          }}
          className={`flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
            activeScopeTab === 'community'
              ? 'bg-white text-indigo-600 shadow-xs'
              : 'text-slate-500 hover:bg-white/50 hover:text-slate-800'
          }`}
        >
          <Globe size={14} />
          <span>Community</span>
          <span
            className={`rounded-lg px-2 py-0.5 text-[10px] ${
              activeScopeTab === 'community'
                ? 'bg-indigo-50 text-indigo-600'
                : 'bg-slate-200/70 text-slate-500'
            }`}
          >
            {communityCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveScopeTab('institutional');
            setFilterTab('all');
          }}
          className={`flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
            activeScopeTab === 'institutional'
              ? 'bg-white text-indigo-600 shadow-xs'
              : 'text-slate-500 hover:bg-white/50 hover:text-slate-800'
          }`}
        >
          <Building size={14} />
          <span>My Institution</span>
          <span
            className={`rounded-lg px-2 py-0.5 text-[10px] ${
              activeScopeTab === 'institutional'
                ? 'bg-indigo-50 text-indigo-600'
                : 'bg-slate-200/70 text-slate-500'
            }`}
          >
            {institutionalCount}
          </span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative w-full sm:max-w-md">
        <Search
          size={17}
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search assignments or courses..."
          className="w-full rounded-2xl border border-indigo-100 bg-white py-3 pl-11 pr-11 text-sm text-slate-700 outline-none transition-all placeholder:text-slate-400 focus:border-indigo-300 focus:ring-4 focus:ring-indigo-50"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-1.5 text-slate-400 transition-all hover:bg-slate-100 hover:text-slate-700"
            aria-label="Clear search"
          >
            <X size={15} />
          </button>
        )}
      </div>

      {/* All / Pending / Completed Tabs */}
      <div className="flex items-center gap-2 border-b border-indigo-100 pb-3">
        <button
          type="button"
          onClick={() => setFilterTab('all')}
          className={`flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
            filterTab === 'all'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100'
              : 'border border-indigo-100/80 bg-indigo-50/50 text-indigo-900 hover:bg-indigo-100/60'
          }`}
        >
          <span>All</span>
          <span
            className={`rounded-md px-1.5 py-0.5 text-[10px] ${
              filterTab === 'all'
                ? 'bg-indigo-700 text-white'
                : 'bg-indigo-100 text-indigo-700'
            }`}
          >
            {allCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFilterTab('pending')}
          className={`flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
            filterTab === 'pending'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100'
              : 'border border-indigo-100/80 bg-indigo-50/50 text-indigo-900 hover:bg-indigo-100/60'
          }`}
        >
          <span>Pending</span>
          <span
            className={`rounded-md px-1.5 py-0.5 text-[10px] ${
              filterTab === 'pending'
                ? 'bg-indigo-700 text-white'
                : 'bg-indigo-100 text-indigo-700'
            }`}
          >
            {pendingCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFilterTab('completed')}
          className={`flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
            filterTab === 'completed'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100'
              : 'border border-indigo-100/80 bg-indigo-50/50 text-indigo-900 hover:bg-indigo-100/60'
          }`}
        >
          <span>Completed</span>
          <span
            className={`rounded-md px-1.5 py-0.5 text-[10px] ${
              filterTab === 'completed'
                ? 'bg-indigo-700 text-white'
                : 'bg-indigo-100 text-indigo-700'
            }`}
          >
            {completedCount}
          </span>
        </button>
      </div>

      {/* Assignments Grid */}
      {loading ? (
        <div className="flex items-center justify-center rounded-3xl border border-indigo-100/60 bg-indigo-50/30 py-20">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        </div>
      ) : filteredAssignments.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredAssignments.map((item) => (
            <div
              key={item.$id}
              className="flex flex-col justify-between space-y-4 rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-50/90 via-white to-indigo-50/40 p-5 shadow-sm backdrop-blur-xl transition-all hover:border-indigo-200"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 rounded-lg border border-indigo-200/60 bg-indigo-100/80 px-2.5 py-1 text-[10px] font-bold text-indigo-800">
                    <BookOpen size={12} className="text-indigo-600" />
                    <span>{item.courseCode}</span>
                  </span>

                  {item.isGraded ? (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-indigo-200/60 bg-indigo-50 px-2.5 py-1 text-[10px] font-semibold text-indigo-700">
                      <CheckCheck size={12} className="text-indigo-600" />
                      <span>
                        Marked ({item.submission?.grade}/{item.totalMarks})
                      </span>
                    </span>
                  ) : item.isSubmitted ? (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200/60 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
                      <CheckCircle2 size={12} className="text-emerald-600" />
                      <span>Submitted</span>
                    </span>
                  ) : item.isPastDue ? (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-rose-200/60 bg-rose-50 px-2.5 py-1 text-[10px] font-semibold text-rose-700">
                      <AlertCircle size={12} className="text-rose-600" />
                      <span>Past Due</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200/60 bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-700">
                      <Clock size={12} className="text-amber-600" />
                      <span>Pending</span>
                    </span>
                  )}
                </div>

                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    {item.title}
                  </h4>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>

                {item.isGraded && (
                  <div className="space-y-1.5 rounded-2xl border border-indigo-100/80 bg-indigo-50/60 p-3 text-xs">
                    <div className="flex items-center justify-between font-bold text-indigo-900">
                      <span>
                        Grade: {item.submission?.grade} / {item.totalMarks}
                      </span>
                    </div>

                    {item.submission?.feedback && (
                      <p className="flex items-start gap-1.5 border-t border-indigo-100/60 pt-1 text-[11px] leading-relaxed text-slate-600">
                        <MessageSquare
                          size={13}
                          className="mt-0.5 shrink-0 text-indigo-500"
                        />
                        <span className="italic">
                          &ldquo;{item.submission.feedback}&rdquo;
                        </span>
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-indigo-100/60 pt-3 text-xs">
                <div className="space-y-1 text-slate-600">
                  <span className="flex items-center gap-1.5 text-[11px] font-medium">
                    <Calendar size={13} className="text-indigo-600" />
                    <span>
                      Due: {new Date(item.dueDate).toLocaleDateString()}
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5 text-[11px] font-medium">
                    <Award size={13} className="text-indigo-600" />
                    <span>{item.totalMarks} Total Marks</span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    navigate(`/community_student/assignment/${item.$id}`)
                  }
                  className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-indigo-100 transition-all hover:bg-indigo-700"
                >
                  <span>
                    {item.isSubmitted ? 'View Submission' : 'Submit Work'}
                  </span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-2 rounded-[2rem] border border-dashed border-indigo-200/80 bg-indigo-50/30 py-16 text-center">
          <FileText size={24} className="mx-auto mb-1 text-indigo-400" />
          <p className="text-xs font-semibold text-slate-800">
            {searchQuery ? 'No Matching Assignments' : 'No Assignments Found'}
          </p>
          <p className="mx-auto max-w-xs text-[11px] text-slate-500">
            {searchQuery
              ? `No assignments match "${searchQuery}". Try another search term.`
              : 'No assignments match your selected scope tab or filter criteria.'}
          </p>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-2 cursor-pointer text-xs font-semibold text-indigo-600 transition-colors hover:text-indigo-800"
            >
              Clear search
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default ComStudentAssignmentsView;
