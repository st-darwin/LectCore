
import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  FileText,
  Loader2,
  ArrowLeft,
  Upload,
  Send,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Lock,
  Check,
} from 'lucide-react';
import AdminHeader from '../../Components/AdminHeader';
import {
  account,
  databases,
  storage,
  appwriteConfig,
} from '../../appwrite/Client';
import { Query, ID } from 'appwrite';

interface Assignment {
  $id: string;
  courseId: string;
  title: string;
  description: string;
  dueDate: string;
  totalMarks: number;
}

interface Submission {
  $id: string;
  assignmentId: string;
  studentId: string;
  submissionText?: string;
  fileUrl?: string;
  submittedAt: string;
  grade?: number;
  feedback?: string;
  isRead?: boolean;
}

const ComStudentAssignmentSubmit = () => {
  const { assignmentId } = useParams<{ assignmentId: string }>();
  const navigate = useNavigate();

  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [courseCode, setCourseCode] = useState<string>('');
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string>('');
  const [showSuccessModal, setShowSuccessModal] = useState<boolean>(false);

  // Form states
  const [submissionText, setSubmissionText] = useState<string>('');
  const [file, setFile] = useState<File | null>(null);

  // Fetch assignment and existing submission
  const fetchAssignmentAndSubmission = useCallback(async () => {
    if (!assignmentId) return;

    try {
      setLoading(true);

      const user = await account.get();
      if (!user) return;

      // 1. Fetch assignment details
      const assignmentRes = await databases.getDocument(
        appwriteConfig.databaseId,
        appwriteConfig.assignmentId || 'assignments',
        assignmentId
      );

      const fetchedAssignment =
        assignmentRes as unknown as Assignment;

      setAssignment(fetchedAssignment);

      // 2. Fetch corresponding course details
      if (fetchedAssignment.courseId) {
        try {
          const courseRes = await databases.getDocument(
            appwriteConfig.databaseId,
            appwriteConfig.courseId,
            fetchedAssignment.courseId
          );

          const courseData = courseRes as any;

          setCourseCode(
            courseData.courseCode ||
              courseData.code ||
              courseData.title ||
              fetchedAssignment.courseId
          );
        } catch (courseErr) {
          console.error(
            'Failed to fetch course details:',
            courseErr
          );

          setCourseCode(fetchedAssignment.courseId);
        }
      }

      // 3. Check for existing submission
      const submissionsRes = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.submissionsId || 'submissions',
        [
          Query.equal('assignmentId', assignmentId),
          Query.equal('studentId', user.$id),
          Query.limit(1),
        ]
      );

      if (submissionsRes.documents.length > 0) {
        const existingSub =
          submissionsRes.documents[0] as unknown as Submission;

        setSubmission(existingSub);
        setSubmissionText(existingSub.submissionText || '');
      } else {
        setSubmission(null);
        setSubmissionText('');
      }
    } catch (err) {
      console.error(
        'Failed to fetch assignment submission data:',
        err
      );
    } finally {
      setLoading(false);
    }
  }, [assignmentId]);

  useEffect(() => {
    fetchAssignmentAndSubmission();
  }, [fetchAssignmentAndSubmission]);

  const isPastDue = assignment
    ? new Date() > new Date(assignment.dueDate)
    : false;

  const isLocked = !!submission || isPastDue;

  // Submit assignment
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isLocked || !assignmentId) return;

    setSubmitError('');

    if (!submissionText.trim() && !file) {
      setSubmitError(
        'Add notes/links or attach a file before submitting.'
      );
      return;
    }

    try {
      setSubmitting(true);

      const user = await account.get();
      if (!user) return;

      // Start with an empty file URL.
      // Existing submissions are locked, so no previous URL is needed.
      let fileUrl = '';

      // Upload selected file
      if (file) {
        const bucketId =
          appwriteConfig.storageId || 'submissions_bucket';

        const uploadedFile = await storage.createFile(
          bucketId,
          ID.unique(),
          file
        );

        const fileView = storage.getFileView(
          bucketId,
          uploadedFile.$id
        );

        fileUrl = fileView.toString();
      }

      // Prepare submission data
      const submissionData = {
        assignmentId,
        studentId: user.$id,
        submissionText: submissionText.trim(),
        fileUrl,
        submittedAt: new Date().toISOString(),
        isRead: false,
      };

      // Save submission to Appwrite
      const resSub = await databases.createDocument(
        appwriteConfig.databaseId,
        appwriteConfig.submissionsId || 'submissions',
        ID.unique(),
        submissionData
      );

      setSubmission(resSub as unknown as Submission);
      setFile(null);
      setShowSuccessModal(true);
    } catch (err) {
      console.error(
        'Failed to submit assignment work:',
        err
      );

      setSubmitError(
        'Could not submit your work. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 px-4 pb-16 animate-in fade-in duration-300 sm:px-0">
      {/* Back Button & Header Section */}
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50/80 px-3.5 py-2 text-xs font-semibold text-indigo-600 shadow-2xs backdrop-blur-xl transition-all hover:bg-indigo-100"
        >
          <ArrowLeft size={15} />
          <span>Back</span>
        </button>

        <AdminHeader
          title="Submit Assignment"
          description="Upload files, add notes, and send your community coursework for review."
          icon={<FileText size={20} />}
          badgeText="Community Portal"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-3xl border border-indigo-100/60 bg-indigo-50/30 py-20">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        </div>
      ) : assignment ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Assignment Quick Summary */}
          <div className="space-y-4 lg:col-span-1">
            <div className="space-y-3 rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-50/90 via-white to-indigo-50/40 p-5 shadow-sm backdrop-blur-xl sm:p-6">
              <span className="inline-block rounded-lg border border-indigo-200/60 bg-indigo-100 px-2.5 py-1 text-[10px] font-bold text-indigo-800">
                Course: {courseCode || assignment.courseId}
              </span>

              <h3 className="text-sm font-bold leading-snug text-slate-900">
                {assignment.title}
              </h3>

              <p className="text-xs leading-relaxed text-slate-600">
                {assignment.description}
              </p>

              <div className="space-y-1.5 border-t border-indigo-100/60 pt-3 text-xs text-slate-600">
                <p className="truncate font-semibold">
                  Due: {new Date(assignment.dueDate).toLocaleString()}
                </p>

                <p className="font-semibold text-indigo-700">
                  Total Marks: {assignment.totalMarks}
                </p>
              </div>

              {isPastDue && (
                <div className="flex items-start gap-1.5 rounded-2xl border border-rose-200/60 bg-rose-50 p-3 text-xs text-rose-700 sm:items-center">
                  <AlertCircle
                    size={15}
                    className="mt-0.5 shrink-0 text-rose-600 sm:mt-0"
                  />
                  <span>Deadline has passed.</span>
                </div>
              )}

              {submission && (
                <div className="flex items-start gap-1.5 rounded-2xl border border-emerald-200/60 bg-emerald-50 p-3 text-xs font-semibold text-emerald-700 sm:items-center">
                  <CheckCircle2
                    size={15}
                    className="mt-0.5 shrink-0 text-emerald-600 sm:mt-0"
                  />

                  <span>
                    Work successfully submitted on{' '}
                    {new Date(
                      submission.submittedAt
                    ).toLocaleDateString()}.
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Submission Form */}
          <div className="lg:col-span-2">
            <div className="space-y-4 rounded-3xl border border-indigo-100 bg-white/90 p-5 shadow-sm backdrop-blur-xl sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-900">
                  Your Work Submission
                </h4>

                {isLocked && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200/60 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 shadow-2xs">
                    <Lock size={12} className="text-amber-700" />
                    <span>Submissions Locked</span>
                  </span>
                )}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-indigo-900/70">
                    Submission Text / Notes / Links
                  </label>

                  <textarea
                    rows={5}
                    value={submissionText}
                    onChange={(e) =>
                      setSubmissionText(e.target.value)
                    }
                    disabled={isLocked}
                    placeholder="Provide detailed notes, answers, or repository links..."
                    className="w-full resize-none rounded-2xl border border-indigo-100 bg-indigo-50/50 px-4 py-3 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-indigo-900/70">
                    Upload Document / Archive
                  </label>

                  <label
                    className={`flex h-32 w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 px-4 transition ${
                      isLocked
                        ? 'cursor-not-allowed opacity-60'
                        : 'cursor-pointer hover:bg-indigo-50/80'
                    }`}
                  >
                    <div className="flex w-full flex-col items-center justify-center px-2 pb-6 pt-5 text-center">
                      <Upload
                        size={22}
                        className="mb-1 shrink-0 text-indigo-500"
                      />

                      <p className="max-w-full truncate text-xs font-medium text-slate-600 sm:max-w-[260px]">
                        {file
                          ? file.name
                          : submission?.fileUrl
                            ? 'Attached file submitted'
                            : 'Click or tap to browse file'}
                      </p>

                      <p className="mt-0.5 text-[10px] text-slate-400">
                        Supports PDF, DOCX, ZIP, or code archives
                      </p>
                    </div>

                    <input
                      type="file"
                      className="hidden"
                      disabled={isLocked}
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          setFile(e.target.files[0]);
                        }
                      }}
                    />
                  </label>

                  {submission?.fileUrl && (
                    <div className="pt-1">
                      <a
                        href={submission.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
                      >
                        <ExternalLink size={13} />
                        <span>View submitted file</span>
                      </a>
                    </div>
                  )}
                </div>

                {submitError && (
                  <div className="flex items-center gap-2 rounded-xl border border-rose-200/70 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                    <AlertCircle size={14} className="shrink-0" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div className="flex flex-wrap-reverse items-center justify-end gap-3 pt-2 sm:flex-nowrap">
                  <button
                    type="button"
                    onClick={() => navigate(-1)}
                    className="w-full cursor-pointer rounded-xl px-5 py-2.5 text-center text-xs font-semibold text-slate-600 transition-all hover:bg-indigo-50 sm:w-auto"
                  >
                    Back
                  </button>

                  {!isLocked && (
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-100 transition-all hover:bg-indigo-700 disabled:opacity-50 sm:w-auto"
                    >
                      {submitting && (
                        <Loader2
                          size={14}
                          className="animate-spin"
                        />
                      )}

                      <Send size={14} />
                      <span>Submit Assignment</span>
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        </div>
      ) : (
        <div className="py-16 text-center">
          <p className="text-xs text-slate-500">
            Assignment not found.
          </p>
        </div>
      )}

      {/* Confirmation Modal */}
      {showSuccessModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-xs space-y-4 rounded-[2rem] border border-indigo-100 bg-white p-5 text-center shadow-2xl animate-in zoom-in-95 duration-200 sm:max-w-sm sm:space-y-5 sm:p-6">
            <div className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-emerald-100 bg-emerald-50 text-emerald-600 shadow-2xs">
              <Check size={28} className="stroke-[2.5]" />
            </div>

            <div className="space-y-1.5">
              <h4 className="text-base font-semibold tracking-tight text-slate-900">
                Assignment Submitted!
              </h4>

              <p className="px-2 text-xs leading-relaxed text-slate-500">
                Your work for{' '}
                <span className="font-semibold text-slate-700">
                  {assignment?.title}
                </span>{' '}
                has been logged and sent to your tutor.
              </p>
            </div>

            {submission && (
              <div className="space-y-1 rounded-2xl border border-indigo-100/80 bg-indigo-50/50 p-3.5 text-left">
                <div className="flex items-center justify-between text-[10px] font-medium text-slate-500">
                  <span>Status</span>

                  <span className="flex items-center gap-1 font-bold text-emerald-700">
                    Submitted
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-800">
                  <span>Logged Time</span>

                  <span>
                    {new Date(
                      submission.submittedAt
                    ).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              {submission?.fileUrl && (
                <a
                  href={submission.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-indigo-100 py-2.5 text-xs font-bold text-indigo-600 transition-all hover:bg-indigo-50"
                >
                  <ExternalLink size={13} />
                  <span>View File</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowSuccessModal(false);
                  navigate(-1);
                }}
                className="flex-1 cursor-pointer rounded-xl bg-indigo-600 py-2.5 text-xs font-bold text-white shadow-md shadow-indigo-100 transition-all hover:bg-indigo-700"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ComStudentAssignmentSubmit;
