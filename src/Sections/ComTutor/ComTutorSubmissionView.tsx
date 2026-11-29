
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ClipboardList, Loader2, ArrowLeft, Calendar, Award, CheckCircle2,
  Clock, FileText, Mail, ExternalLink, CheckCheck, Search, Download,
  X, AlertCircle
} from 'lucide-react';
import AdminHeader from '../../Components/AdminHeader';
import { account, databases, appwriteConfig } from '../../appwrite/Client';
import { Query } from 'appwrite';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface Assignment {
  $id: string;
  courseId: string;
  title: string;
  description: string;
  dueDate: string;
  totalMarks: number;
  accessScope?: string;
}

interface Enrollment {
  $id: string;
  courseId: string;
  studentId: string;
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

interface Student {
  $id: string;
  userId?: string;
  name: string;
  email: string;
  campusId?: string;
  role?: string;
}

type FilterTab = 'all' | 'unread' | 'read';

interface PreviewFile {
  url: string;
  name: string;
  type: 'pdf' | 'image';
}

const ComTutorSubissionView = () => {
  const { assignmentId } = useParams<{ assignmentId: string }>();
  const navigate = useNavigate();

  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSubmission, setActiveSubmission] = useState<Submission | null>(null);
  const [grade, setGrade] = useState('');
  const [feedback, setFeedback] = useState('');
  const [submittingGrade, setSubmittingGrade] = useState(false);
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [previewFile, setPreviewFile] = useState<PreviewFile | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const submissionsCollectionId = appwriteConfig.submissionsId || 'submissions';
  const assignmentsCollectionId = appwriteConfig.assignmentId || 'assignments';
  const enrollmentsCollectionId = appwriteConfig.enrollmentsId || 'enrollments';

  const fetchAssignmentAndSubmissions = useCallback(async () => {
    if (!assignmentId) {
      setAssignment(null);
      setSubmissions([]);
      setStudents([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setErrorMessage('');
      await account.get();

      // Fetch assignment first to get its courseId.
      const assignmentRes = await databases.getDocument(
        appwriteConfig.databaseId,
        assignmentsCollectionId,
        assignmentId
      );

      const fetchedAssignment = assignmentRes as unknown as Assignment;

      if (!fetchedAssignment.courseId) {
        throw new Error('The assignment is not linked to a course.');
      }

      // Fetch submissions, course enrollments, and all user profiles.
      const [submissionsRes, enrollmentsRes, studentsRes] = await Promise.all([
        databases.listDocuments(
          appwriteConfig.databaseId,
          submissionsCollectionId,
          [
            Query.equal('assignmentId', assignmentId),
            Query.orderDesc('$createdAt'),
            Query.limit(500)
          ]
        ),
        databases.listDocuments(
          appwriteConfig.databaseId,
          enrollmentsCollectionId,
          [
            Query.equal('courseId', fetchedAssignment.courseId),
            Query.limit(500)
          ]
        ),
        databases.listDocuments(
          appwriteConfig.databaseId,
          appwriteConfig.userCollectionId,
          [Query.limit(500)]
        )
      ]);

      const fetchedSubmissions = submissionsRes.documents as unknown as Submission[];
      const fetchedEnrollments = enrollmentsRes.documents as unknown as Enrollment[];
      const fetchedStudents = studentsRes.documents as unknown as Student[];

      // Match enrolled students using either $id or userId.
      const enrolledStudentIds = new Set<string>();

      fetchedEnrollments.forEach((enrollment) => {
        if (!enrollment.studentId) return;

        enrolledStudentIds.add(enrollment.studentId);

        const matchingStudent = fetchedStudents.find(
          (student) =>
            student.$id === enrollment.studentId ||
            student.userId === enrollment.studentId
        );

        if (matchingStudent) {
          enrolledStudentIds.add(matchingStudent.$id);
          if (matchingStudent.userId) enrolledStudentIds.add(matchingStudent.userId);
        }
      });

      // Only show submissions from students enrolled in this course.
      const courseSubmissions = fetchedSubmissions.filter((submission) =>
        enrolledStudentIds.has(submission.studentId)
      );

      setAssignment(fetchedAssignment);
      setSubmissions(courseSubmissions);
      setStudents(fetchedStudents);
    } catch (error) {
      console.error('Failed to fetch assignment submissions:', error);
      setErrorMessage('Unable to load submissions. Please check the course enrollment configuration and refresh the page.');
      setAssignment(null);
      setSubmissions([]);
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, [assignmentId, assignmentsCollectionId, enrollmentsCollectionId, submissionsCollectionId]);

  useEffect(() => {
    fetchAssignmentAndSubmissions();
  }, [fetchAssignmentAndSubmissions]);

  const getStudentDetails = useCallback(
    (studentId: string) =>
      students.find((student) => student.$id === studentId || student.userId === studentId),
    [students]
  );

  const filteredSubmissions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return submissions
      .filter((submission) => {
        const student = getStudentDetails(submission.studentId);

        const matchesTab =
          filterTab === 'all'
            ? true
            : filterTab === 'unread'
              ? !submission.isRead
              : !!submission.isRead;

        if (!matchesTab) return false;
        if (!query) return true;

        const nameMatch = student?.name?.toLowerCase().includes(query) || false;
        const campusIdMatch = student?.campusId?.toLowerCase().includes(query) || false;
        const emailMatch = student?.email?.toLowerCase().includes(query) || false;
        const textMatch = submission.submissionText?.toLowerCase().includes(query) || false;

        return nameMatch || campusIdMatch || emailMatch || textMatch;
      })
      .sort((a, b) => {
        const dateA = new Date(a.submittedAt).getTime();
        const dateB = new Date(b.submittedAt).getTime();
        return (Number.isNaN(dateB) ? 0 : dateB) - (Number.isNaN(dateA) ? 0 : dateA);
      });
  }, [submissions, getStudentDetails, filterTab, searchQuery]);

  const unreadCount = useMemo(
    () => filteredSubmissions.filter((submission) => !submission.isRead).length,
    [filteredSubmissions]
  );

  const readCount = useMemo(
    () => filteredSubmissions.filter((submission) => !!submission.isRead).length,
    [filteredSubmissions]
  );

  const handleToggleReadStatus = async (submission: Submission) => {
    const nextReadState = !submission.isRead;

    try {
      await databases.updateDocument(
        appwriteConfig.databaseId,
        submissionsCollectionId,
        submission.$id,
        { isRead: nextReadState }
      );

      setSubmissions((previous) =>
        previous.map((item) =>
          item.$id === submission.$id ? { ...item, isRead: nextReadState } : item
        )
      );

      if (activeSubmission?.$id === submission.$id) {
        setActiveSubmission((previous) =>
          previous ? { ...previous, isRead: nextReadState } : null
        );
      }
    } catch (error) {
      console.error('Failed to update submission read status:', error);
      setErrorMessage('Unable to update the submission status.');
    }
  };

  const handleGradeSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeSubmission || !assignment) return;

    const numericGrade = Number(grade);

    if (
      grade.trim() === '' ||
      !Number.isFinite(numericGrade) ||
      numericGrade < 0 ||
      numericGrade > assignment.totalMarks
    ) {
      setErrorMessage(`Enter a valid grade between 0 and ${assignment.totalMarks}.`);
      return;
    }

    try {
      setSubmittingGrade(true);
      setErrorMessage('');

      await databases.updateDocument(
        appwriteConfig.databaseId,
        submissionsCollectionId,
        activeSubmission.$id,
        {
          grade: numericGrade,
          feedback: feedback.trim(),
          isRead: true
        }
      );

      setSubmissions((previous) =>
        previous.map((submission) =>
          submission.$id === activeSubmission.$id
            ? {
                ...submission,
                grade: numericGrade,
                feedback: feedback.trim(),
                isRead: true
              }
            : submission
        )
      );

      setActiveSubmission(null);
      setGrade('');
      setFeedback('');
    } catch (error) {
      console.error('Failed to submit grade:', error);
      setErrorMessage('Unable to save the grade. Please try again.');
    } finally {
      setSubmittingGrade(false);
    }
  };

  const getPreviewType = (url: string): 'pdf' | 'image' | null => {
    try {
      const pathname = new URL(url, window.location.origin).pathname.toLowerCase();
      if (pathname.endsWith('.pdf')) return 'pdf';
      if (/\.(jpg|jpeg|png|gif|webp|svg|bmp)$/i.test(pathname)) return 'image';
      return null;
    } catch {
      return null;
    }
  };

  const handleDownloadPDF = () => {
    if (!assignment) return;

    try {
      setIsGeneratingPdf(true);
      const doc = new jsPDF();

      doc.setFontSize(16);
      doc.setTextColor(30, 41, 59);
      doc.text('LectCore - Community Assignment Submissions Report', 14, 18);

      doc.setFontSize(10);
      doc.setTextColor(100, 116, 139);
      doc.text(`Assignment: ${assignment.title || 'N/A'}`, 14, 26);
      doc.text(
        `Scope: Community | Total Marks: ${assignment.totalMarks} | Generated: ${new Date().toLocaleDateString()}`,
        14,
        32
      );

      const tableData = filteredSubmissions.map((submission, index) => {
        const student = getStudentDetails(submission.studentId);
        const isGraded = submission.grade !== undefined && submission.grade !== null;
        const submittedDate = submission.submittedAt
          ? new Date(submission.submittedAt).toLocaleString()
          : 'N/A';

        return [
          (index + 1).toString(),
          student?.name || 'Unknown Student',
          student?.campusId || 'N/A',
          submittedDate,
          isGraded ? `${submission.grade} / ${assignment.totalMarks}` : 'Pending',
          submission.isRead ? 'Read' : 'Unread'
        ];
      });

      autoTable(doc, {
        startY: 38,
        head: [['#', 'Student Name', 'Campus ID', 'Submitted At', 'Marks', 'Status']],
        body: tableData,
        headStyles: {
          fillColor: [79, 70, 229],
          textColor: 255,
          fontSize: 8,
          fontStyle: 'bold'
        },
        bodyStyles: {
          fontSize: 8,
          textColor: [51, 65, 85]
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        margin: { left: 14, right: 14 }
      });

      const safeTitle = assignment.title.trim().replace(/[^a-z0-9]/gi, '_');
      doc.save(`Community_Submissions_${safeTitle || 'Report'}.pdf`);
      setShowDownloadModal(false);
    } catch (error) {
      console.error('Failed to generate submissions PDF:', error);
      setErrorMessage('Unable to generate the PDF report.');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const openGradeModal = (submission: Submission) => {
    setActiveSubmission(submission);
    setGrade(
      submission.grade !== undefined && submission.grade !== null
        ? submission.grade.toString()
        : ''
    );
    setFeedback(submission.feedback || '');
    setErrorMessage('');

    if (!submission.isRead) handleToggleReadStatus(submission);
  };

  const closeGradeModal = () => {
    if (submittingGrade) return;
    setActiveSubmission(null);
    setGrade('');
    setFeedback('');
    setErrorMessage('');
  };

  return (
    <div className="space-y-6 pb-16 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="p-2.5 rounded-2xl bg-indigo-50/80 border border-indigo-100 text-indigo-600 hover:bg-indigo-100 transition-all cursor-pointer shadow-2xs shrink-0"
            aria-label="Go back"
          >
            <ArrowLeft size={18} />
          </button>
          <AdminHeader
            title="Assignment Submissions"
            description="Review enrolled students' work, grade submissions, and provide feedback."
            icon={<ClipboardList size={20} />}
          />
        </div>

        <button
          type="button"
          onClick={() => setShowDownloadModal(true)}
          disabled={!filteredSubmissions.length || !assignment}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Download size={15} />
          <span>Download Submissions</span>
        </button>
      </div>

      {errorMessage && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-100 text-red-600 text-xs">
          <AlertCircle size={15} className="shrink-0" />
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage('')}
            className="ml-auto text-red-500 hover:text-red-700 cursor-pointer"
            aria-label="Dismiss error"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20 bg-indigo-50/30 rounded-3xl border border-indigo-100/60">
          <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
        </div>
      ) : assignment ? (
        <div className="space-y-6">
          <div className="bg-gradient-to-br from-indigo-50/90 via-white to-indigo-50/40 p-6 rounded-3xl border border-indigo-100 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-2">
                  <span className="px-2.5 py-1 rounded-md bg-indigo-100 text-indigo-700 text-[10px] font-semibold uppercase">
                    Community Assignment
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900">{assignment.title}</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed max-w-2xl">
                  {assignment.description}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="px-3 py-1.5 rounded-xl bg-indigo-100/80 text-indigo-800 border border-indigo-200/60 text-xs font-semibold flex items-center gap-1.5">
                  <Award size={14} className="text-indigo-600" />
                  <span>{assignment.totalMarks} Total Marks</span>
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-indigo-100/60 flex flex-wrap items-center gap-4 text-xs text-slate-600">
              <span className="flex items-center gap-1.5">
                <Calendar size={14} className="text-indigo-600" />
                <span>
                  Due: {assignment.dueDate ? new Date(assignment.dueDate).toLocaleString() : 'No due date'}
                </span>
              </span>
              <span className="flex items-center gap-1.5">
                <FileText size={14} className="text-indigo-600" />
                <span>Filtered Submissions: {filteredSubmissions.length}</span>
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2 border-b sm:border-b-0 border-indigo-100 pb-3 sm:pb-0 overflow-x-auto">
              {(['all', 'unread', 'read'] as const).map((tab) => {
                const count =
                  tab === 'all'
                    ? filteredSubmissions.length
                    : tab === 'unread'
                      ? unreadCount
                      : readCount;

                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilterTab(tab)}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-2 shrink-0 ${
                      filterTab === tab
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100'
                        : 'bg-indigo-50/50 text-indigo-900 hover:bg-indigo-100/60 border border-indigo-100/80'
                    }`}
                  >
                    <span>{tab.charAt(0).toUpperCase() + tab.slice(1)}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] ${
                        filterTab === tab
                          ? 'bg-indigo-700 text-white'
                          : 'bg-indigo-100 text-indigo-700'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-72">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-indigo-400"
              />
              <input
                type="text"
                placeholder="Search by name, ID or text..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-indigo-100 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500 shadow-2xs"
              />
            </div>
          </div>

          <div className="space-y-4">
            {filteredSubmissions.length > 0 ? (
              <div className="grid grid-cols-1 gap-4">
                {filteredSubmissions.map((submission) => {
                  const student = getStudentDetails(submission.studentId);
                  const isGraded = submission.grade !== undefined && submission.grade !== null;

                  return (
                    <div
                      key={submission.$id}
                      className={`p-5 rounded-2xl bg-white/90 border shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all ${
                        !submission.isRead
                          ? 'border-indigo-300 ring-2 ring-indigo-100/60 bg-gradient-to-r from-indigo-50/30 via-white to-white'
                          : 'border-indigo-100 hover:border-indigo-200'
                      }`}
                    >
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-semibold shrink-0 border border-indigo-200/60">
                          {student?.name ? student.name.charAt(0).toUpperCase() : 'S'}
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h5 className="text-xs font-semibold text-slate-900 truncate">
                              {student?.name || 'Unknown Student'}
                            </h5>
                            <span className="font-mono text-[10px] bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded border border-indigo-100/80">
                              {student?.campusId || 'N/A'}
                            </span>
                            {!submission.isRead && (
                              <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-semibold">
                                New
                              </span>
                            )}
                          </div>

                          <p className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                            <Mail size={12} className="shrink-0 text-indigo-500" />
                            <span>{student?.email || 'No email'}</span>
                          </p>

                          {submission.submittedAt && (
                            <p className="text-[10px] text-slate-400">
                              Submitted: {new Date(submission.submittedAt).toLocaleString()}
                            </p>
                          )}

                          {submission.submissionText && (
                            <p className="text-xs text-slate-700 bg-indigo-50/50 p-3 rounded-xl border border-indigo-100/60 mt-2 whitespace-pre-wrap break-words">
                              {submission.submissionText}
                            </p>
                          )}

                          {submission.fileUrl && (
                            <div className="flex flex-wrap items-center gap-2 mt-2">
                              {getPreviewType(submission.fileUrl) ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const type = getPreviewType(submission.fileUrl!);
                                    if (type) {
                                      setPreviewFile({
                                        url: submission.fileUrl!,
                                        name: `${student?.name || 'Student'}'s Submission`,
                                        type
                                      });
                                    }
                                  }}
                                  className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-100 hover:bg-indigo-100 hover:border-indigo-200 text-xs font-semibold transition-all cursor-pointer"
                                >
                                  <FileText size={14} />
                                  Preview Attachment
                                  <ExternalLink size={12} />
                                </button>
                              ) : (
                                <a
                                  href={submission.fileUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-100 hover:bg-indigo-100 hover:border-indigo-200 text-xs font-semibold transition-all"
                                >
                                  <ExternalLink size={14} />
                                  Open Attached Link
                                </a>
                              )}
                            </div>
                          )}

                          {submission.feedback && (
                            <div className="mt-3 p-3 rounded-xl bg-emerald-50/70 border border-emerald-100">
                              <p className="text-[10px] font-semibold text-emerald-700 mb-1">
                                Previous Feedback
                              </p>
                              <p className="text-xs text-slate-600 whitespace-pre-wrap break-words">
                                {submission.feedback}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between md:justify-end gap-3 pt-3 md:pt-0 border-t md:border-t-0 border-indigo-50 shrink-0">
                        <div className="flex flex-col items-end gap-1.5">
                          {isGraded ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/60 text-xs font-semibold">
                              <CheckCircle2 size={13} className="text-emerald-600" />
                              <span>{submission.grade} / {assignment.totalMarks} Marks</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200/60 text-xs font-semibold">
                              <Clock size={13} className="text-amber-600" />
                              <span>Pending Grade</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleReadStatus(submission)}
                            title={submission.isRead ? 'Mark as Unread' : 'Mark as Read'}
                            className={`p-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                              submission.isRead
                                ? 'bg-indigo-50/50 text-slate-600 border-indigo-100 hover:bg-indigo-100/60'
                                : 'bg-indigo-100 text-indigo-800 border-indigo-200 hover:bg-indigo-200/70'
                            }`}
                          >
                            <CheckCheck size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openGradeModal(submission)}
                            className="px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200/80 text-xs font-semibold transition-all cursor-pointer"
                          >
                            {isGraded ? 'Edit Grade' : 'Grade Work'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-16 rounded-[2rem] bg-indigo-50/30 border border-dashed border-indigo-200/80 space-y-2">
                <FileText size={24} className="mx-auto text-indigo-400 mb-1" />
                <p className="text-xs font-semibold text-slate-800">No Submissions Found</p>
                <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                  No enrolled student submissions match the current filter or search criteria.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="text-center py-16 rounded-3xl bg-indigo-50/30 border border-dashed border-indigo-200">
          <FileText size={24} className="mx-auto text-indigo-400 mb-2" />
          <p className="text-xs font-semibold text-slate-800">Assignment Not Found</p>
          <p className="text-[11px] text-slate-500 mt-1">
            The assignment could not be found or loaded.
          </p>
        </div>
      )}

      {showDownloadModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-indigo-950/20 backdrop-blur-sm animate-in fade-in"
          onClick={() => {
            if (!isGeneratingPdf) setShowDownloadModal(false);
          }}
        >
          <div
            className="bg-white w-full max-w-sm rounded-3xl p-6 border border-indigo-100 shadow-xl space-y-4 text-center"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto border border-indigo-100">
              <Download size={22} />
            </div>

            <div className="space-y-1">
              <h4 className="text-sm font-semibold text-slate-900">
                Download Community Submissions
              </h4>
              <p className="text-xs text-slate-500">
                Export a PDF containing enrolled student names, campus IDs, submission dates, grades, and read statuses.
              </p>
              <p className="text-[11px] text-indigo-600 font-medium pt-1">
                {filteredSubmissions.length} submission(s) will be exported.
              </p>
            </div>

            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDownloadModal(false)}
                disabled={isGeneratingPdf}
                className="flex-1 px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-indigo-50 cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDownloadPDF}
                disabled={isGeneratingPdf || !filteredSubmissions.length}
                className="flex-1 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-md shadow-indigo-100 transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {isGeneratingPdf && <Loader2 size={13} className="animate-spin" />}
                <span>{isGeneratingPdf ? 'Exporting...' : 'Export PDF'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {activeSubmission && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-indigo-950/20 backdrop-blur-sm animate-in fade-in"
          onClick={closeGradeModal}
        >
          <div
            className="bg-white w-full max-w-md rounded-3xl p-6 border border-indigo-100 shadow-xl space-y-4"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">
                  Grade Student Submission
                </h4>
                <p className="text-[11px] text-slate-500 mt-1">
                  {getStudentDetails(activeSubmission.studentId)?.name || 'Enrolled Student'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeGradeModal}
                disabled={submittingGrade}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-50"
                aria-label="Close grading modal"
              >
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleGradeSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="submission-grade"
                  className="text-[11px] font-semibold text-indigo-900/70 uppercase tracking-wider"
                >
                  Grade (Maximum: {assignment?.totalMarks})
                </label>
                <input
                  id="submission-grade"
                  type="number"
                  max={assignment?.totalMarks}
                  min="0"
                  step="0.5"
                  value={grade}
                  onChange={(event) => setGrade(event.target.value)}
                  placeholder="Enter student's grade"
                  className="w-full px-4 py-2.5 rounded-xl bg-indigo-50/50 border border-indigo-100 text-xs font-medium focus:outline-none focus:border-indigo-500 text-slate-900"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="submission-feedback"
                  className="text-[11px] font-semibold text-indigo-900/70 uppercase tracking-wider"
                >
                  Feedback and Comments
                </label>
                <textarea
                  id="submission-feedback"
                  rows={4}
                  value={feedback}
                  onChange={(event) => setFeedback(event.target.value)}
                  placeholder="Provide constructive feedback for the student..."
                  className="w-full px-4 py-2.5 rounded-xl bg-indigo-50/50 border border-indigo-100 text-xs font-medium focus:outline-none focus:border-indigo-500 resize-none text-slate-900"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeGradeModal}
                  disabled={submittingGrade}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-indigo-50 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingGrade}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-md shadow-indigo-100 transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50"
                >
                  {submittingGrade && <Loader2 size={13} className="animate-spin" />}
                  <span>{submittingGrade ? 'Saving...' : 'Save Grade'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {previewFile && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => setPreviewFile(null)}
        >
          <div
            className="w-full max-w-5xl h-[90vh] bg-white rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                  <FileText size={17} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900 truncate">
                    {previewFile.name}
                  </h3>
                  <p className="text-[10px] text-slate-400">
                    Assignment attachment preview
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewFile.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden sm:inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-semibold transition-all"
                >
                  <ExternalLink size={13} />
                  Open Original
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewFile(null)}
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-all cursor-pointer"
                  aria-label="Close preview"
                >
                  <X size={19} />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 bg-slate-100 overflow-hidden">
              {previewFile.type === 'pdf' ? (
                <iframe
                  src={previewFile.url}
                  title="Assignment PDF Preview"
                  className="w-full h-full border-0 bg-white"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-4 sm:p-8 overflow-auto">
                  <img
                    src={previewFile.url}
                    alt="Assignment attachment"
                    className="max-w-full max-h-full object-contain rounded-lg shadow-sm"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-t border-slate-100 bg-white shrink-0">
              <span className="text-[10px] text-slate-400">
                {previewFile.type === 'pdf' ? 'PDF Document' : 'Image Attachment'}
              </span>
              <a
                href={previewFile.url}
                target="_blank"
                rel="noopener noreferrer"
                download
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-all"
              >
                <Download size={14} />
                Download
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ComTutorSubissionView;
