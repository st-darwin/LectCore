
import React, { useState, useEffect, useMemo } from 'react';
import {
  FileQuestion, Plus, Trash2, Clock, Loader2, X, Send, HelpCircle,
  Users, Download, Search, Globe, CheckCircle2
} from 'lucide-react';
import { account, databases, appwriteConfig } from '../../appwrite/Client';
import { Query, ID } from 'appwrite';
import AdminHeader from '../../Components/AdminHeader';

type TestType = 'practice' | 'test';

interface CBTTest {
  $id: string;
  title: string;
  courseId: string;
  courseCode: string;
  durationMinutes: number;
  totalQuestions: number;
  createdBy: string;
  testType: TestType;
  accessScope?: string;
  $createdAt?: string;
}

interface Course {
  $id: string;
  courseCode: string;
  courseTitle: string;
  lecturerId: string;
  accessScope?: string;
}

interface Question {
  $id: string;
  testId: string;
  courseId: string;
  courseCode: string;
  questionText: string;
  options: string[];
  correctAnswerIndex: number;
  explanation?: string;
  $createdAt?: string;
}

interface CBTResult {
  $id: string;
  studentId: string;
  testId: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  submittedAt: string;
  timeSpentSeconds?: number;
  studentName?: string;
  matricNumber?: string;
  $createdAt?: string;
}

interface UserProfile {
  userId: string;
  name?: string;
  campusId?: string;
}

const getTimestamp = (date?: string) => {
  if (!date) return 0;
  const timestamp = new Date(date).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
};

const ComTutorCbtManager = () => {
  const [userId, setUserId] = useState('');
  const [tests, setTests] = useState<CBTTest[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<TestType>('test');

  const [isTestModalOpen, setIsTestModalOpen] = useState(false);
  const [isQuestionModalOpen, setIsQuestionModalOpen] = useState(false);
  const [isResultsModalOpen, setIsResultsModalOpen] = useState(false);

  const [activeTest, setActiveTest] = useState<CBTTest | null>(null);
  const [testQuestions, setTestQuestions] = useState<Question[]>([]);
  const [testResults, setTestResults] = useState<CBTResult[]>([]);
  const [loadingResults, setLoadingResults] = useState(false);

  const [title, setTitle] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [testType, setTestType] = useState<TestType>('test');
  const [submittingTest, setSubmittingTest] = useState(false);

  const [questionText, setQuestionText] = useState('');
  const [optionA, setOptionA] = useState('');
  const [optionB, setOptionB] = useState('');
  const [optionC, setOptionC] = useState('');
  const [optionD, setOptionD] = useState('');
  const [correctAnswerIndex, setCorrectAnswerIndex] = useState(0);
  const [explanation, setExplanation] = useState('');
  const [submittingQuestion, setSubmittingQuestion] = useState(false);

  useEffect(() => {
    fetchTutorData();
  }, []);

  const fetchTutorData = async () => {
    try {
      setLoading(true);
      const user = await account.get();
      setUserId(user.$id);

      const [coursesRes, testsRes] = await Promise.all([
        databases.listDocuments(
          appwriteConfig.databaseId,
          appwriteConfig.courseId || 'courses',
          [
            Query.equal('lecturerId', user.$id),
            Query.limit(100)
          ]
        ),
        databases.listDocuments(
          appwriteConfig.databaseId,
          appwriteConfig.cbtTestId || 'cbt_tests',
          [
            Query.equal('createdBy', user.$id),
            Query.orderDesc('$createdAt'),
            Query.limit(100)
          ]
        )
      ]);

      const communityCourses = (coursesRes.documents as unknown as Course[])
        .filter(course => course.accessScope === 'community');

      const communityCourseIds = new Set(communityCourses.map(course => course.$id));

      const communityTests = (testsRes.documents as unknown as CBTTest[])
        .filter(test =>
          test.accessScope === 'community' &&
          communityCourseIds.has(test.courseId)
        )
        .sort((a, b) => getTimestamp(b.$createdAt) - getTimestamp(a.$createdAt));

      setCourses(communityCourses);
      setTests(communityTests);

      if (communityCourses.length > 0) {
        setSelectedCourseId(communityCourses[0].$id);
      }
    } catch (error) {
      console.error('Failed to load community tutor data:', error);
    } finally {
      setLoading(false);
    }
  };

  const selectedCourse = courses.find(course => course.$id === selectedCourseId);

  const handleCreateTest = async (e: React.FormEvent) => {
    e.preventDefault();

    const targetCourse = courses.find(course => course.$id === selectedCourseId);

    if (!title.trim() || !targetCourse || !userId) {
      alert('Please complete all required fields and select a course.');
      return;
    }

    if (durationMinutes < 5 || durationMinutes > 180) {
      alert('Duration must be between 5 and 180 minutes.');
      return;
    }

    try {
      setSubmittingTest(true);

      const payload = {
        title: title.trim(),
        courseId: targetCourse.$id,
        courseCode: targetCourse.courseCode,
        durationMinutes: Number(durationMinutes),
        totalQuestions: 0,
        createdBy: userId,
        testType,
        accessScope: 'community',
        university : "Global Community"
      };

      const doc = await databases.createDocument(
        appwriteConfig.databaseId,
        appwriteConfig.cbtTestId || 'cbt_tests',
        ID.unique(),
        payload
      );

      setTests(prev =>
        [doc as unknown as CBTTest, ...prev].sort(
          (a, b) => getTimestamp(b.$createdAt) - getTimestamp(a.$createdAt)
        )
      );

      setTitle('');
      setDurationMinutes(30);
      setTestType('test');
      setIsTestModalOpen(false);
      alert('Assessment created successfully.');
    } catch (error) {
      console.error('Failed to create CBT assessment:', error);
      alert('Could not create the assessment. Check your CBT collection attributes.');
    } finally {
      setSubmittingTest(false);
    }
  };

  const openQuestionManager = async (test: CBTTest) => {
    setActiveTest(test);
    setTestQuestions([]);
    setIsQuestionModalOpen(true);

    try {
      const res = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.questionsId || 'questions',
        [
          Query.equal('testId', test.$id),
          Query.orderDesc('$createdAt'),
          Query.limit(100)
        ]
      );

      setTestQuestions(
        (res.documents as unknown as Question[]).sort(
          (a, b) => getTimestamp(b.$createdAt) - getTimestamp(a.$createdAt)
        )
      );
    } catch (error) {
      console.error('Failed to load questions:', error);
      alert('Could not load questions.');
    }
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!activeTest || !questionText.trim()) return;

    const options = [
      optionA.trim(),
      optionB.trim(),
      optionC.trim(),
      optionD.trim()
    ];

    if (options.some(option => !option)) {
      alert('Please fill in all four answer options.');
      return;
    }

    try {
      setSubmittingQuestion(true);

      const payload = {
        testId: activeTest.$id,
        courseId: activeTest.courseId,
        courseCode: activeTest.courseCode,
        questionText: questionText.trim(),
        options,
        correctAnswerIndex: Number(correctAnswerIndex),
        explanation: explanation.trim()
      };

      const doc = await databases.createDocument(
        appwriteConfig.databaseId,
        appwriteConfig.questionsId || 'questions',
        ID.unique(),
        payload
      );

      const newQuestion = doc as unknown as Question;
      const updatedQuestions = [newQuestion, ...testQuestions];

      setTestQuestions(updatedQuestions);

      await databases.updateDocument(
        appwriteConfig.databaseId,
        appwriteConfig.cbtTestId || 'cbt_tests',
        activeTest.$id,
        { totalQuestions: updatedQuestions.length }
      );

      setTests(prev =>
        prev.map(test =>
          test.$id === activeTest.$id
            ? { ...test, totalQuestions: updatedQuestions.length }
            : test
        )
      );

      setActiveTest(prev =>
        prev ? { ...prev, totalQuestions: updatedQuestions.length } : prev
      );

      setQuestionText('');
      setOptionA('');
      setOptionB('');
      setOptionC('');
      setOptionD('');
      setExplanation('');
      setCorrectAnswerIndex(0);
    } catch (error) {
      console.error('Failed to add question:', error);
      alert('Could not add the question.');
    } finally {
      setSubmittingQuestion(false);
    }
  };

  const handleDeleteQuestion = async (questionId: string) => {
    if (!activeTest) return;
    if (!window.confirm('Are you sure you want to delete this question?')) return;

    try {
      await databases.deleteDocument(
        appwriteConfig.databaseId,
        appwriteConfig.questionsId || 'questions',
        questionId
      );

      const updatedQuestions = testQuestions.filter(
        question => question.$id !== questionId
      );

      await databases.updateDocument(
        appwriteConfig.databaseId,
        appwriteConfig.cbtTestId || 'cbt_tests',
        activeTest.$id,
        { totalQuestions: updatedQuestions.length }
      );

      setTestQuestions(updatedQuestions);

      setTests(prev =>
        prev.map(test =>
          test.$id === activeTest.$id
            ? { ...test, totalQuestions: updatedQuestions.length }
            : test
        )
      );

      setActiveTest(prev =>
        prev ? { ...prev, totalQuestions: updatedQuestions.length } : prev
      );
    } catch (error) {
      console.error('Failed to delete question:', error);
      alert('Could not delete the question.');
    }
  };

  const openResultsManager = async (test: CBTTest) => {
    setActiveTest(test);
    setTestResults([]);
    setIsResultsModalOpen(true);
    setLoadingResults(true);

    try {
      const res = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.cbtResultId || 'cbt_results',
        [
          Query.equal('testId', test.$id),
          Query.orderDesc('$createdAt'),
          Query.limit(100)
        ]
      );

      const rawResults = res.documents as unknown as CBTResult[];

      if (rawResults.length === 0) {
        setTestResults([]);
        return;
      }

      const studentIds = Array.from(
        new Set(rawResults.map(result => result.studentId).filter(Boolean))
      );

      const userMap: Record<string, { name: string; campusId: string }> = {};

      if (studentIds.length > 0) {
        try {
          const usersRes = await databases.listDocuments(
            appwriteConfig.databaseId,
            appwriteConfig.userCollectionId || 'users',
            [
              Query.equal('userId', studentIds),
              Query.limit(100)
            ]
          );

          usersRes.documents.forEach((user: any) => {
            userMap[user.userId] = {
              name: user.name || 'Unknown Student',
              campusId: user.campusId || 'N/A'
            };
          });
        } catch (error) {
          console.warn('Could not load student profiles:', error);
        }
      }

      const results = rawResults.map(result => {
        const student = userMap[result.studentId];

        return {
          ...result,
          studentName: student?.name || result.studentName || 'Enrolled Student',
          matricNumber: student?.campusId || result.matricNumber || 'N/A'
        };
      });

      setTestResults(
        results.sort(
          (a, b) =>
            getTimestamp(b.submittedAt || b.$createdAt) -
            getTimestamp(a.submittedAt || a.$createdAt)
        )
      );
    } catch (error) {
      console.error('Failed to load CBT results:', error);
      alert('Could not load assessment results.');
    } finally {
      setLoadingResults(false);
    }
  };

  const handleBroadcastTest = async (test: CBTTest) => {
    try {
      const enrollmentsRes = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.enrollmentsId || 'enrollments',
        [
          Query.equal('courseId', test.courseId),
          Query.limit(100)
        ]
      );

      const studentIds = Array.from(
        new Set(
          enrollmentsRes.documents
            .map((enrollment: any) => enrollment.studentId)
            .filter(Boolean)
        )
      );

      if (studentIds.length === 0) {
        alert('No students are currently enrolled in this course.');
        return;
      }

      await Promise.all(
        studentIds.map(studentId =>
          databases.createDocument(
            appwriteConfig.databaseId,
            appwriteConfig.notificationsId || 'notifications',
            ID.unique(),
            {
              userId: studentId,
              title: `New CBT ${test.testType === 'practice' ? 'Practice' : 'Test'}: ${test.courseCode}`,
              message: `A new assessment "${test.title}" has been published. Duration: ${test.durationMinutes} minutes.`,
              type: 'CBT',
              relatedId: test.$id,
              isRead: false
            }
          )
        )
      );

      alert(`Assessment notification sent to ${studentIds.length} enrolled student(s).`);
    } catch (error) {
      console.error('Failed to broadcast assessment:', error);
      alert('Could not send assessment notifications.');
    }
  };

  const exportResultsCSV = () => {
    if (testResults.length === 0) {
      alert('No results available to export.');
      return;
    }

    const escapeCSV = (value: unknown) =>
      `"${String(value ?? '').replace(/"/g, '""')}"`;

    const headers = [
      'Student Name',
      'Matric Number',
      'Score',
      'Total Questions',
      'Percentage',
      'Submitted At'
    ];

    const rows = testResults.map(result => [
      escapeCSV(result.studentName),
      escapeCSV(result.matricNumber),
      result.score,
      result.totalQuestions,
      `${result.percentage}%`,
      escapeCSV(
        result.submittedAt
          ? new Date(result.submittedAt).toLocaleString()
          : ''
      )
    ].join(','));

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `${activeTest?.courseCode || 'CBT'}_results.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const filteredTests = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();

    return tests
      .filter(test => {
        const matchesType = test.testType === activeTab;
        const matchesSearch =
          !query ||
          test.title?.toLowerCase().includes(query) ||
          test.courseCode?.toLowerCase().includes(query);

        return matchesType && matchesSearch;
      })
      .sort(
        (a, b) => getTimestamp(b.$createdAt) - getTimestamp(a.$createdAt)
      );
  }, [tests, activeTab, searchQuery]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-3 sm:px-6 pb-16 space-y-5">
        <AdminHeader
          title="CBT Test Manager"
          description="Create community assessments and manage your question bank."
          icon={<FileQuestion className="w-5 h-5 text-indigo-600" />}
        />
        <div className="flex items-center justify-center py-32 bg-white rounded-3xl border border-indigo-50">
          <Loader2 className="w-6 h-6 text-indigo-600 animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 pb-20 space-y-5 animate-in fade-in duration-300">
      <AdminHeader
        title="CBT Test Manager"
        description="Create community assessments and manage your question bank."
        icon={<FileQuestion className="w-5 h-5 text-indigo-600" />}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-3xl bg-indigo-50/50 border border-indigo-100/70">
        <div className="flex flex-wrap items-center gap-2 text-xs text-indigo-900">
          <span>
            Your Courses: <span className="text-indigo-600 font-semibold">{courses.length}</span>
          </span>
          <span className="text-indigo-300">•</span>
          <span>
            Total Assessments: <span className="text-indigo-600 font-semibold">{tests.length}</span>
          </span>
          <span className="px-2 py-1 rounded-lg bg-white text-indigo-600 border border-indigo-100 flex items-center gap-1">
            <Globe size={12} /> Community
          </span>
        </div>

        <button
          onClick={() => {
            if (courses.length === 0) {
              alert('You need to create a community course first.');
              return;
            }
            setIsTestModalOpen(true);
          }}
          className="w-full sm:w-auto px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-95"
        >
          <Plus size={15} /> Create Assessment
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-3xl border border-slate-100">
        <div className="flex items-center bg-slate-50 p-1 rounded-2xl w-full sm:w-auto border border-slate-100">
          <button
            onClick={() => setActiveTab('test')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeTab === 'test'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Formal Tests
          </button>
          <button
            onClick={() => setActiveTab('practice')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeTab === 'practice'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Practice Mode
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by title or course..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {filteredTests.length === 0 ? (
          <div className="col-span-full text-center py-16 px-4 bg-indigo-50/20 rounded-3xl border border-dashed border-indigo-100">
            <HelpCircle size={28} className="mx-auto text-indigo-300 mb-3" />
            <p className="text-xs font-semibold text-slate-700">No assessments found</p>
            <p className="text-[11px] text-slate-400 mt-1">
              {searchQuery
                ? 'Try another search term.'
                : `No ${activeTab === 'test' ? 'formal tests' : 'practice assessments'} have been created yet.`}
            </p>
          </div>
        ) : (
          filteredTests.map(test => (
            <div
              key={test.$id}
              className="p-5 rounded-3xl bg-white border border-indigo-100 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="px-2.5 py-1 rounded-lg text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100 truncate">
                      {test.courseCode || 'Course'}
                    </span>
                    <span className={`px-2 py-1 rounded-lg text-[10px] font-semibold border ${
                      test.testType === 'practice'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}>
                      {test.testType === 'practice' ? 'Practice' : 'Formal Test'}
                    </span>
                  </div>
                  <span className="flex items-center gap-1 text-[11px] text-slate-500 shrink-0">
                    <Clock size={13} className="text-indigo-400" />
                    {test.durationMinutes} mins
                  </span>
                </div>

                <h3 className="text-sm font-semibold text-slate-900">{test.title}</h3>
                <p className="text-xs text-slate-500">
                  {test.totalQuestions} question(s) configured
                </p>
              </div>

              <div className="pt-3 border-t border-indigo-50 flex items-center gap-2">
                <button
                  onClick={() => openQuestionManager(test)}
                  className="flex-1 px-3 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <FileQuestion size={13} /> Questions
                </button>
                <button
                  onClick={() => openResultsManager(test)}
                  className="flex-1 px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Users size={13} /> Scores
                </button>
                <button
                  onClick={() => handleBroadcastTest(test)}
                  title="Notify enrolled students"
                  className="px-3 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center"
                >
                  <Send size={14} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {isTestModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/30 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-3xl border border-indigo-100 p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Create CBT Assessment</h3>
                <p className="text-[11px] text-slate-400 mt-1">Create an assessment for a community course.</p>
              </div>
              <button onClick={() => setIsTestModalOpen(false)} className="p-2 rounded-xl text-slate-400 hover:bg-slate-100">
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleCreateTest} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">Assessment Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Introduction to Programming"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">Select Course *</label>
                <select
                  required
                  value={selectedCourseId}
                  onChange={e => setSelectedCourseId(e.target.value)}
                  className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none focus:border-indigo-500"
                >
                  {courses.map(course => (
                    <option key={course.$id} value={course.$id}>
                      {course.courseCode} - {course.courseTitle}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3 flex items-start gap-2.5">
                <Globe size={16} className="text-indigo-600 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-indigo-800">Community Access</p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    This assessment will automatically use the Community access scope.
                  </p>
                  {selectedCourse && (
                    <p className="text-[10px] text-indigo-600 mt-1.5">
                      Selected: {selectedCourse.courseCode}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600">Duration (Minutes)</label>
                  <input
                    type="number"
                    min={5}
                    max={180}
                    required
                    value={durationMinutes}
                    onChange={e => setDurationMinutes(Number(e.target.value))}
                    className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600">Assessment Type</label>
                  <select
                    value={testType}
                    onChange={e => setTestType(e.target.value as TestType)}
                    className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none focus:border-indigo-500"
                  >
                    <option value="test">Formal Test</option>
                    <option value="practice">Practice Mode</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsTestModalOpen(false)}
                  className="px-4 py-2.5 text-xs font-medium text-slate-500 hover:bg-slate-50 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingTest || !selectedCourseId}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-2 disabled:opacity-50"
                >
                  {submittingTest && <Loader2 size={14} className="animate-spin" />}
                  Create Assessment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isQuestionModalOpen && activeTest && (
        <div className="fixed inset-0 z-50 bg-slate-950/30 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-white rounded-3xl border border-indigo-100 p-5 sm:p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Question Manager</h3>
                <p className="text-[11px] text-slate-400 mt-1">{activeTest.title}</p>
              </div>
              <button onClick={() => setIsQuestionModalOpen(false)} className="p-2 rounded-xl text-slate-400 hover:bg-slate-100">
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleAddQuestion} className="space-y-3">
              <label className="text-xs font-semibold text-slate-700">Add New Question</label>
              <textarea
                required
                rows={3}
                value={questionText}
                onChange={e => setQuestionText(e.target.value)}
                placeholder="Enter your question..."
                className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none focus:border-indigo-500 resize-y"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[optionA, optionB, optionC, optionD].map((option, index) => (
                  <input
                    key={index}
                    required
                    value={option}
                    onChange={e => {
                      const setters = [setOptionA, setOptionB, setOptionC, setOptionD];
                      setters[index](e.target.value);
                    }}
                    placeholder={`Option ${String.fromCharCode(65 + index)}`}
                    className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none focus:border-indigo-500"
                  />
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-600">Correct Answer</label>
                  <select
                    value={correctAnswerIndex}
                    onChange={e => setCorrectAnswerIndex(Number(e.target.value))}
                    className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none focus:border-indigo-500"
                  >
                    <option value={0}>Option A</option>
                    <option value={1}>Option B</option>
                    <option value={2}>Option C</option>
                    <option value={3}>Option D</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-600">Explanation (Optional)</label>
                  <input
                    value={explanation}
                    onChange={e => setExplanation(e.target.value)}
                    placeholder="Explain the correct answer"
                    className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submittingQuestion}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {submittingQuestion ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                Add Question
              </button>
            </form>

            <div className="border-t border-slate-100 pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-slate-800">Saved Questions</h4>
                <span className="text-[11px] text-indigo-600">{testQuestions.length} question(s)</span>
              </div>

              {testQuestions.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">No questions have been added yet.</p>
              ) : (
                testQuestions.map((question, index) => (
                  <div key={question.$id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-xs font-semibold text-slate-800">
                        {index + 1}. {question.questionText}
                      </p>
                      <button
                        onClick={() => handleDeleteQuestion(question.$id)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 shrink-0"
                        title="Delete question"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {question.options.map((option, optionIndex) => (
                        <div
                          key={optionIndex}
                          className={`text-[11px] p-2 rounded-lg border ${
                            optionIndex === question.correctAnswerIndex
                              ? 'bg-emerald-50 border-emerald-100 text-emerald-700'
                              : 'bg-white border-slate-100 text-slate-500'
                          }`}
                        >
                          {String.fromCharCode(65 + optionIndex)}. {option}
                          {optionIndex === question.correctAnswerIndex && (
                            <CheckCircle2 size={12} className="inline ml-1" />
                          )}
                        </div>
                      ))}
                    </div>
                    {question.explanation && (
                      <p className="text-[11px] text-slate-500">
                        Explanation: {question.explanation}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {isResultsModalOpen && activeTest && (
        <div className="fixed inset-0 z-50 bg-slate-950/30 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl border border-indigo-100 p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Assessment Results</h3>
                <p className="text-[11px] text-slate-400 mt-1">{activeTest.title}</p>
              </div>
              <button onClick={() => setIsResultsModalOpen(false)} className="p-2 rounded-xl text-slate-400 hover:bg-slate-100">
                <X size={17} />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                {testResults.length} submission(s)
              </p>
              <button
                onClick={exportResultsCSV}
                disabled={testResults.length === 0}
                className="px-4 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Download size={14} /> Export CSV
              </button>
            </div>

            {loadingResults ? (
              <div className="flex justify-center py-12">
                <Loader2 size={22} className="animate-spin text-indigo-600" />
              </div>
            ) : testResults.length === 0 ? (
              <div className="text-center py-12">
                <Users size={26} className="mx-auto text-slate-300 mb-2" />
                <p className="text-xs font-semibold text-slate-600">No results yet</p>
                <p className="text-[11px] text-slate-400 mt-1">Student submissions will appear here.</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-100">
                <table className="w-full min-w-[620px] text-left">
                  <thead className="bg-slate-50">
                    <tr className="text-[10px] text-slate-500 uppercase">
                      <th className="p-3 font-semibold">Student</th>
                      <th className="p-3 font-semibold">Matric Number</th>
                      <th className="p-3 font-semibold">Score</th>
                      <th className="p-3 font-semibold">Percentage</th>
                      <th className="p-3 font-semibold">Submitted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {testResults.map(result => (
                      <tr key={result.$id} className="border-t border-slate-100 text-xs text-slate-600">
                        <td className="p-3 font-medium text-slate-800">{result.studentName}</td>
                        <td className="p-3">{result.matricNumber}</td>
                        <td className="p-3">{result.score}/{result.totalQuestions}</td>
                        <td className="p-3">
                          <span className="px-2 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-semibold">
                            {result.percentage}%
                          </span>
                        </td>
                        <td className="p-3">
                          {result.submittedAt
                            ? new Date(result.submittedAt).toLocaleString()
                            : 'N/A'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ComTutorCbtManager;
