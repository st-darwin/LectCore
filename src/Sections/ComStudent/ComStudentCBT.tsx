import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  FileQuestion,
  Clock,
  Loader2,
  ArrowLeft,
  Play,
  Award,
  CheckCircle2,
  XCircle,
  BookOpen,
  RotateCcw,
  Check,
  Search,
  Globe,
} from 'lucide-react';
import Header from '../../Components/AdminHeader';
import { account, databases, appwriteConfig } from '../../appwrite/Client';
import { Query, ID } from 'appwrite';

type AccessScope = 'institution' | 'community';

interface CBTTest {
  $id: string;
  title: string;
  courseId: string;
  durationMinutes: number;
  totalQuestions: number;
  courseCode: string;
  testType: string;
  allowPractice: boolean;
  accessScope: AccessScope;
  university?: string;
  $createdAt?: string;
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
}

export default function ComStudentCBT() {
  const [tests, setTests] = useState<CBTTest[]>([]);
  const [completedTestIds, setCompletedTestIds] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Assessment type tabs
  const [activeTab, setActiveTab] = useState<'test' | 'practice'>('test');

  // Active Exam State
  const [activeTest, setActiveTest] = useState<CBTTest | null>(null);
  const [examMode, setExamMode] = useState<'practice' | 'test'>('test');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>(
    {}
  );
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [examSubmitting, setExamSubmitting] = useState<boolean>(false);

  // Result & Review State
  const [examResult, setExamResult] = useState<{
    score: number;
    total: number;
    percentage: number;
  } | null>(null);

  const [showReview, setShowReview] = useState<boolean>(false);

  const fetchStudentCBTData = useCallback(async () => {
    try {
      setLoading(true);

      const user = await account.get();
      if (!user) {
        setTests([]);
        return;
      }

      // 1. Fetch community learner enrollments
      const enrollRes = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.enrollmentsId || 'enrollments',
        [Query.equal('studentId', user.$id), Query.limit(100)]
      );

      const enrolledCourseIds = [
        ...new Set(
          enrollRes.documents
            .map((enrollment: any) => enrollment.courseId)
            .filter(Boolean)
        ),
      ];

      if (enrolledCourseIds.length === 0) {
        setTests([]);
        setCompletedTestIds([]);
        return;
      }

      // 2. Fetch CBTs belonging to enrolled courses
      const testsRes = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.cbtTestId || 'cbt_tests',
        [
          Query.equal('courseId', enrolledCourseIds),
          Query.limit(100),
          Query.orderDesc('$createdAt'),
        ]
      );

      // Lock strictly to community accessScope & sort newest first
      const fetchedTests = (testsRes.documents as unknown as CBTTest[])
        .filter((test) => test.accessScope?.trim().toLowerCase() === 'community')
        .sort(
          (a, b) =>
            new Date(b.$createdAt || 0).getTime() -
            new Date(a.$createdAt || 0).getTime()
        );

      setTests(fetchedTests);

      // 3. Fetch learner's previous submissions
      const resultsRes = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.cbtResultId || 'cbt_results',
        [Query.equal('studentId', user.$id), Query.limit(100)]
      );

      const submittedTestIds = resultsRes.documents
        .filter((result: any) => result.testId)
        .map((result: any) => result.testId);

      setCompletedTestIds([...new Set(submittedTestIds)]);
    } catch (err) {
      console.error('Failed to load community CBT data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStudentCBTData();
  }, [fetchStudentCBTData]);

  const handleSubmitExam = useCallback(async () => {
    if (!activeTest || examSubmitting || examResult) return;

    try {
      setExamSubmitting(true);

      let score = 0;
      questions.forEach((question) => {
        if (selectedAnswers[question.$id] === question.correctAnswerIndex) {
          score += 1;
        }
      });

      const total = questions.length;
      const percentage =
        total > 0 ? Number(((score / total) * 100).toFixed(1)) : 0;

      if (examMode === 'test') {
        const user = await account.get();

        await databases.createDocument(
          appwriteConfig.databaseId,
          appwriteConfig.cbtResultId || 'cbt_results',
          ID.unique(),
          {
            studentId: user.$id,
            testId: activeTest.$id,
            courseId: activeTest.courseId,
            score,
            totalQuestions: total,
            percentage,
            submittedAt: new Date().toISOString(),
            timeSpentSeconds: activeTest.durationMinutes * 60 - timeLeft,
          }
        );

        setCompletedTestIds((prev) =>
          prev.includes(activeTest.$id) ? prev : [...prev, activeTest.$id]
        );
      }

      setExamResult({ score, total, percentage });
    } catch (err) {
      console.error('Failed to submit exam:', err);
      alert(
        'Failed to submit exam. Please ensure your network connection is stable.'
      );
    } finally {
      setExamSubmitting(false);
    }
  }, [
    activeTest,
    examSubmitting,
    examResult,
    questions,
    selectedAnswers,
    examMode,
    timeLeft,
  ]);

  // Countdown timer (Test mode only)
  useEffect(() => {
    if (!activeTest || examMode === 'practice' || timeLeft <= 0 || examResult) {
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          void handleSubmitExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [activeTest, timeLeft, examMode, examResult, handleSubmitExam]);

  const startExam = async (test: CBTTest) => {
    try {
      setLoading(true);

      const qRes = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.questionsId || 'questions',
        [Query.equal('testId', test.$id), Query.limit(100)]
      );

      if (qRes.documents.length === 0) {
        alert('This assessment has no questions uploaded yet.');
        return;
      }

      setQuestions(qRes.documents as unknown as Question[]);
      setActiveTest(test);
      setTimeLeft(test.durationMinutes * 60);
      setCurrentIndex(0);
      setSelectedAnswers({});
      setExamResult(null);
      setShowReview(false);
    } catch (err) {
      console.error('Failed to load exam questions:', err);
      alert('Error loading assessment questions. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleInitiateExam = (test: CBTTest) => {
    const isPracticeTest = test.testType === 'practice' || test.allowPractice;
    setExamMode(isPracticeTest ? 'practice' : 'test');
    void startExam(test);
  };

  const handleSelectOption = (questionId: string, optionIndex: number) => {
    if (examMode === 'practice' && selectedAnswers[questionId] !== undefined) {
      return;
    }

    setSelectedAnswers((prev) => ({
      ...prev,
      [questionId]: optionIndex,
    }));
  };

  const handleRedoExam = () => {
    if (!activeTest) return;
    void startExam(activeTest);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const filteredTests = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();

    return tests
      .filter((test) => {
        if (test.accessScope?.trim().toLowerCase() !== 'community') {
          return false;
        }

        const isPracticeTest =
          test.testType === 'practice' || test.allowPractice;
        const matchesTab =
          activeTab === 'practice' ? isPracticeTest : !isPracticeTest;

        const matchesSearch =
          !query ||
          test.title?.toLowerCase().includes(query) ||
          test.courseCode?.toLowerCase().includes(query);

        return matchesTab && matchesSearch;
      })
      .sort(
        (a, b) =>
          new Date(b.$createdAt || 0).getTime() -
          new Date(a.$createdAt || 0).getTime()
      );
  }, [tests, activeTab, searchQuery]);

  // Active Exam View
  if (activeTest && !examResult) {
    const currentQ = questions[currentIndex];
    const options = Array.isArray(currentQ?.options) ? currentQ.options : [];

    return (
      <div className="mx-auto max-w-3xl space-y-5 px-3 pb-20 animate-in fade-in duration-300 sm:px-6">
        <div className="flex flex-col justify-between gap-3 rounded-3xl border border-slate-100 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:p-5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-xl border border-indigo-100 bg-indigo-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                {activeTest.courseCode}
              </span>

              <span
                className={`rounded-xl border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                  examMode === 'practice'
                    ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-slate-100 text-slate-700'
                }`}
              >
                {examMode === 'practice' ? 'Practice Mode' : 'Test Mode'}
              </span>
            </div>

            <h2 className="text-sm font-bold leading-snug text-slate-900">
              {activeTest.title}
            </h2>
          </div>

          {examMode === 'test' && (
            <div
              className={`flex shrink-0 items-center gap-1.5 self-start rounded-2xl px-3.5 py-2 text-xs font-bold sm:self-auto ${
                timeLeft < 300
                  ? 'border border-rose-200 bg-rose-50 text-rose-700'
                  : 'border border-indigo-100 bg-indigo-50/80 text-indigo-700'
              }`}
            >
              <Clock size={15} />
              <span>{formatTime(timeLeft)}</span>
            </div>
          )}
        </div>

        <div className="space-y-6 rounded-3xl border border-slate-100 bg-white p-5 shadow-xs sm:p-8">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 text-xs font-medium text-slate-400">
            <span>
              Question {currentIndex + 1} of {questions.length}
            </span>

            <span className="font-semibold text-slate-600">
              {Math.round(((currentIndex + 1) / questions.length) * 100)}%
              Completed
            </span>
          </div>

          <div className="space-y-4">
            <h3 className="text-sm font-bold leading-relaxed text-slate-900 sm:text-base">
              {currentQ.questionText}
            </h3>

            <div className="space-y-2.5 pt-1">
              {options.map((opt: string, idx: number) => {
                const isSelected = selectedAnswers[currentQ.$id] === idx;
                const isCorrect = idx === currentQ.correctAnswerIndex;
                const isAnswered = selectedAnswers[currentQ.$id] !== undefined;

                let btnStyle = isSelected
                  ? 'border-indigo-600 bg-indigo-600 font-semibold text-white shadow-xs'
                  : 'border-slate-200/80 bg-slate-50/80 text-slate-700 hover:bg-slate-100';

                if (examMode === 'practice' && isAnswered) {
                  if (isCorrect) {
                    btnStyle =
                      'border-emerald-600 bg-emerald-600 font-semibold text-white shadow-xs';
                  } else if (isSelected && !isCorrect) {
                    btnStyle =
                      'border-rose-600 bg-rose-600 font-semibold text-white shadow-xs';
                  } else {
                    btnStyle =
                      'border-slate-100 bg-slate-50 text-slate-400 opacity-50';
                  }
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={examMode === 'practice' && isAnswered}
                    onClick={() => handleSelectOption(currentQ.$id, idx)}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left text-xs font-medium transition-all sm:p-4 sm:text-sm ${btnStyle} ${
                      examMode === 'practice' && isAnswered
                        ? 'cursor-default'
                        : 'cursor-pointer active:scale-[0.99]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                          isSelected ||
                          (examMode === 'practice' && isAnswered && isCorrect)
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-200/70 text-slate-700'
                        }`}
                      >
                        {String.fromCharCode(65 + idx)}
                      </span>

                      <span className="break-words leading-normal">{opt}</span>
                    </div>

                    {examMode === 'practice' && isAnswered && isCorrect && (
                      <CheckCircle2 size={16} className="shrink-0 text-white" />
                    )}
                  </button>
                );
              })}
            </div>

            {examMode === 'practice' &&
              selectedAnswers[currentQ.$id] !== undefined &&
              currentQ.explanation && (
                <div className="mt-4 space-y-1 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 text-xs text-indigo-900 animate-in fade-in">
                  <span className="block font-bold text-indigo-700">
                    Explanation:
                  </span>
                  <p className="leading-relaxed">{currentQ.explanation}</p>
                </div>
              )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((prev) => prev - 1)}
              className="cursor-pointer rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-600 transition-all hover:bg-slate-100 disabled:opacity-30"
            >
              Previous
            </button>

            {currentIndex < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIndex((prev) => prev + 1)}
                className="cursor-pointer rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-indigo-700 active:scale-95"
              >
                Next
              </button>
            ) : (
              <button
                type="button"
                disabled={examSubmitting}
                onClick={() => void handleSubmitExam()}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-6 py-2.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-emerald-700 active:scale-95"
              >
                {examSubmitting && (
                  <Loader2 size={13} className="animate-spin" />
                )}
                <span>
                  Submit {examMode === 'practice' ? 'Practice' : 'Exam'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Result & Review View
  if (examResult) {
    return (
      <div className="mx-auto max-w-3xl px-3 py-6 animate-in zoom-in-95 duration-200 sm:px-6">
        {!showReview ? (
          <div className="mx-auto max-w-md space-y-6 rounded-3xl border border-slate-100 bg-white p-6 text-center shadow-sm sm:p-8">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-100 bg-emerald-50 text-emerald-600 shadow-xs">
              <Award size={30} />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-slate-900 sm:text-lg">
                {examMode === 'practice'
                  ? 'Practice Completed!'
                  : 'Test Completed!'}
              </h3>

              <p className="text-xs text-slate-500">
                {examMode === 'test'
                  ? 'Your score has been logged to your learning record.'
                  : 'Great job practicing! Review your answers or try again.'}
              </p>
            </div>

            <div className="space-y-2.5 rounded-2xl border border-slate-100 bg-slate-50 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                <span>Correct Answers</span>
                <span className="font-bold text-slate-900">
                  {examResult.score} / {examResult.total}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                <span>Percentage Score</span>

                <span
                  className={`rounded-md px-2 py-0.5 font-bold ${
                    examResult.percentage >= 50
                      ? 'border border-emerald-100 bg-emerald-50 text-emerald-700'
                      : 'border border-rose-100 bg-rose-50 text-rose-700'
                  }`}
                >
                  {examResult.percentage}%
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setShowReview(true)}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-indigo-100/60 bg-indigo-50 py-3 text-xs font-bold text-indigo-700 transition-all hover:bg-indigo-100"
              >
                <BookOpen size={15} />
                <span>Review Questions & Answers</span>
              </button>

              {examMode === 'practice' && (
                <button
                  type="button"
                  onClick={handleRedoExam}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-xs font-bold text-white shadow-xs transition-all hover:bg-emerald-700"
                >
                  <RotateCcw size={15} />
                  <span>Redo Practice</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setActiveTest(null);
                  setExamResult(null);
                  setShowReview(false);
                  void fetchStudentCBTData();
                }}
                className="w-full cursor-pointer rounded-xl bg-slate-900 py-3 text-xs font-bold text-white shadow-xs transition-all hover:bg-slate-800"
              >
                Back to CBT Dashboard
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3 rounded-3xl border border-slate-100 bg-white p-4 shadow-xs sm:p-5">
              <div>
                <span className="rounded-xl border border-indigo-100 bg-indigo-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                  {activeTest?.courseCode}
                </span>

                <h3 className="mt-1 text-sm font-bold text-slate-900">
                  Answer Review
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setShowReview(false)}
                className="cursor-pointer rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 transition-all hover:bg-slate-200"
              >
                Back to Summary
              </button>
            </div>

            <div className="space-y-4">
              {questions.map((q, qIdx) => {
                const studentAnswer = selectedAnswers[q.$id];
                const isCorrect = studentAnswer === q.correctAnswerIndex;
                const opts = Array.isArray(q.options) ? q.options : [];

                return (
                  <div
                    key={q.$id}
                    className="space-y-4 rounded-3xl border border-slate-100 bg-white p-5 shadow-xs sm:p-6"
                  >
                    <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-bold text-slate-700">
                          {qIdx + 1}
                        </span>

                        <h4 className="text-xs font-bold leading-snug text-slate-900 sm:text-sm">
                          {q.questionText}
                        </h4>
                      </div>

                      <div
                        className={`flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold ${
                          isCorrect
                            ? 'border border-emerald-100 bg-emerald-50 text-emerald-700'
                            : 'border border-rose-100 bg-rose-50 text-rose-700'
                        }`}
                      >
                        {isCorrect ? (
                          <CheckCircle2 size={13} />
                        ) : (
                          <XCircle size={13} />
                        )}
                        <span>{isCorrect ? 'Correct' : 'Incorrect'}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {opts.map((opt, oIdx) => {
                        const isStudentChoice = studentAnswer === oIdx;
                        const isRightAnswer = oIdx === q.correctAnswerIndex;

                        let style =
                          'border-slate-100 bg-slate-50/50 text-slate-600';

                        if (isRightAnswer) {
                          style =
                            'border-emerald-200 bg-emerald-50/80 font-semibold text-emerald-900';
                        } else if (isStudentChoice && !isCorrect) {
                          style =
                            'border-rose-200 bg-rose-50/80 font-semibold text-rose-900';
                        }

                        return (
                          <div
                            key={oIdx}
                            className={`flex items-center justify-between gap-2 rounded-2xl border p-3 text-xs ${style}`}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="shrink-0 font-bold">
                                {String.fromCharCode(65 + oIdx)}.
                              </span>
                              <span className="truncate">{opt}</span>
                            </div>

                            {isRightAnswer && (
                              <span className="shrink-0 text-[10px] font-bold uppercase text-emerald-700">
                                Correct
                              </span>
                            )}

                            {isStudentChoice && !isRightAnswer && (
                              <span className="shrink-0 text-[10px] font-bold uppercase text-rose-700">
                                Your Answer
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {q.explanation && (
                      <div className="space-y-1 rounded-2xl border border-indigo-100/60 bg-indigo-50/50 p-3.5 text-xs text-indigo-950">
                        <span className="block font-bold text-indigo-700">
                          Explanation:
                        </span>
                        <p className="leading-relaxed">{q.explanation}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Default CBT Dashboard (Community-locked)
  return (
    <div className="mx-auto max-w-4xl space-y-5 px-3 pb-20 animate-in fade-in duration-300 sm:px-6">
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => window.history.back()}
          className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 shadow-xs transition-all hover:bg-slate-50"
        >
          <ArrowLeft size={14} />
          <span>Back</span>
        </button>

        <Header
          title="Community CBT Practice Portal"
          description="Take community assessments or practice at your own pace."
          icon={<FileQuestion size={20} />}
          badgeText="Community"
        />
      </div>

      {/* Assessment Type Tabs and Search */}
      <div className="flex flex-col items-center justify-between gap-3 rounded-3xl border border-slate-100 bg-white p-3 shadow-xs sm:flex-row">
        <div className="flex w-full items-center rounded-2xl border border-slate-100 bg-slate-50 p-1 sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab('test')}
            className={`flex-1 cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition-all sm:flex-none ${
              activeTab === 'test'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Formal Tests
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('practice')}
            className={`flex-1 cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition-all sm:flex-none ${
              activeTab === 'practice'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Practice Mode
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />

          <input
            type="text"
            placeholder="Search by title or course..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-2xl border border-slate-200/80 bg-slate-50 py-2 pl-10 pr-4 text-xs text-slate-700 shadow-2xs transition-all focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Assessment List */}
      {loading ? (
        <div className="flex items-center justify-center rounded-3xl border border-slate-100 bg-white py-24 shadow-xs">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        </div>
      ) : filteredTests.length === 0 ? (
        <div className="space-y-2 rounded-3xl border border-slate-100 bg-white px-4 py-16 text-center shadow-xs">
          <FileQuestion size={28} className="mx-auto text-indigo-300" />

          <p className="text-xs font-semibold text-slate-700">
            No community assessments found
          </p>

          <p className="text-[11px] text-slate-400">
            {searchQuery
              ? 'Try adjusting your search query or switching tabs.'
              : `No ${
                  activeTab === 'test' ? 'formal tests' : 'practice assessments'
                } are available in the community right now.`}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {filteredTests.map((test) => {
            const isPractice =
              test.testType === 'practice' || test.allowPractice;
            const isCompleted =
              !isPractice && completedTestIds.includes(test.$id);

            return (
              <div
                key={test.$id}
                className="flex flex-col justify-between space-y-4 rounded-3xl border border-slate-100 bg-white p-5 shadow-xs transition-all hover:border-slate-200"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate rounded-xl border border-indigo-100/80 bg-indigo-50 px-2.5 py-1 text-[10px] font-bold uppercase text-indigo-700">
                      {test.courseCode}
                    </span>

                    <span
                      className={`rounded-xl border px-2.5 py-1 text-[10px] font-bold uppercase ${
                        isPractice
                          ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
                          : 'border-slate-200 bg-slate-100 text-slate-700'
                      }`}
                    >
                      {test.testType ||
                        (test.allowPractice ? 'practice' : 'test')}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold leading-snug text-slate-900">
                    {test.title}
                  </h3>

                  <div className="flex items-center gap-1.5">
                    <Globe size={12} className="text-emerald-600" />
                    <span className="text-[10px] font-semibold text-emerald-700">
                      Community
                    </span>
                  </div>

                  <div className="flex items-center gap-3 pt-0.5 text-[11px] font-medium text-slate-400">
                    <span className="flex items-center gap-1">
                      <Clock size={13} className="text-indigo-400" />
                      {test.durationMinutes} mins
                    </span>

                    <span>•</span>

                    <span>{test.totalQuestions} Questions</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 border-t border-slate-100 pt-3">
                  {isCompleted ? (
                    <button
                      type="button"
                      disabled
                      className="flex w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-2xl border border-emerald-100 bg-emerald-50 py-2.5 text-xs font-bold text-emerald-700 opacity-90"
                    >
                      <Check size={14} />
                      <span>Done</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleInitiateExam(test)}
                      className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-indigo-600 py-2.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-indigo-700 active:scale-95"
                    >
                      <Play size={13} />
                      <span>Start Assessment</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
