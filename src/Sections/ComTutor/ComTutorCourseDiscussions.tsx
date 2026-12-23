import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  getCourseDiscussions,
  createDiscussionPost,
  deleteDiscussionPost,
  type DiscussionPost,
} from '../../services/discussionService';
import { account, databases, appwriteConfig } from '../../appwrite/Client';
import { ID, Query } from 'appwrite';
import {
  MessageSquare,
  Plus,
  Trash2,
  Send,
  ArrowLeft,
  Loader2,
  UserCheck,
  Sparkles,
  ShieldCheck,
  X,
  MessageCircle,
} from 'lucide-react';

interface CourseMeta {
  title?: string;
  courseCode?: string;
}

export default function ComTutorCourseDiscussions() {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();

  const [userId, setUserId] = useState('');
  const [tutorName, setTutorName] = useState('Community Tutor');
  const [courseLabel, setCourseLabel] = useState('Community Course');
  const [posts, setPosts] = useState<DiscussionPost[]>([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Reply state
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);

  const loadDiscussions = useCallback(async () => {
    if (!courseId) return;
    const data = await getCourseDiscussions(courseId);
    setPosts(data as unknown as DiscussionPost[]);
  }, [courseId]);

  useEffect(() => {
    if (!courseId) return;

    const fetchData = async () => {
      try {
        setLoading(true);
        const user = await account.get();
        setUserId(user.$id);
        setTutorName(user.name || user.email?.split('@')[0] || 'Community Tutor');

        try {
          const courseDoc = (await databases.getDocument(
            appwriteConfig.databaseId,
            appwriteConfig.courseId,
            courseId
          )) as unknown as CourseMeta;

          if (courseDoc?.courseCode) {
            setCourseLabel(courseDoc.courseCode);
          } else if (courseDoc?.title) {
            setCourseLabel(courseDoc.title);
          }
        } catch (err) {
          console.warn('Could not load community course meta info', err);
        }

        await loadDiscussions();
      } catch (err) {
        console.error('Failed to load community discussions data', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [courseId, loadDiscussions]);

  const notifyEnrolledLearners = async ({
    title: notifTitle,
    message,
    type = 'DISCUSSION',
    relatedId,
  }: {
    title: string;
    message: string;
    type?: string;
    relatedId?: string;
  }) => {
    try {
      if (!courseId) return;

      const enrollments = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.enrollmentsId,
        [Query.equal('courseId', courseId)]
      );

      if (enrollments.documents.length === 0) return;

      await Promise.all(
        enrollments.documents.map((enrollment) =>
          databases.createDocument(
            appwriteConfig.databaseId,
            appwriteConfig.notificationsId,
            ID.unique(),
            {
              userId: enrollment.studentId,
              title: notifTitle,
              message,
              type,
              relatedId: relatedId || courseId,
              isRead: false,
            }
          )
        )
      );
    } catch (error) {
      console.error('Failed to trigger discussion notification:', error);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim() || !courseId || !userId) return;

    setSubmitting(true);
    try {
      const trimmedTitle = title.trim();
      await createDiscussionPost({
        courseId,
        userId,
        authorName: tutorName,
        role: 'community_tutor',
        title: trimmedTitle,
        content: content.trim(),
      });

      await notifyEnrolledLearners({
        title: `Tutor Update: ${courseLabel}`,
        message: `${tutorName} posted: "${trimmedTitle}"`,
        type: 'DISCUSSION',
        relatedId: courseId,
      });

      setTitle('');
      setContent('');
      await loadDiscussions();
    } catch (err) {
      console.error('Failed to publish community discussion post', err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReply = async (parentPost: DiscussionPost) => {
    if (!replyContent.trim() || !courseId || !userId) return;

    setReplySubmitting(true);
    try {
      await createDiscussionPost({
        courseId,
        userId,
        authorName: tutorName,
        role: 'community_tutor',
        title: `Re: ${parentPost.title}`,
        content: replyContent.trim(),
      });

      await notifyEnrolledLearners({
        title: `Tutor Reply: ${courseLabel}`,
        message: `${tutorName} answered on "${parentPost.title}"`,
        type: 'DISCUSSION',
        relatedId: courseId,
      });

      setReplyContent('');
      setReplyingToId(null);
      await loadDiscussions();
    } catch (err) {
      console.error('Failed to post tutor reply', err);
    } finally {
      setReplySubmitting(false);
    }
  };

  const handleDelete = async (postId: string) => {
    if (!confirm('Are you sure you want to delete this discussion thread?')) return;
    try {
      await deleteDiscussionPost(postId);
      await loadDiscussions();
    } catch (err) {
      console.error('Failed to delete post', err);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-[2rem] border border-slate-100 bg-white/80 py-28 shadow-2xs backdrop-blur-xl sm:rounded-[2.5rem] sm:py-36">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-600 sm:h-8 sm:w-8" />
          <p className="text-xs font-semibold tracking-wide text-slate-400">
            Loading course discussions...
          </p>
        </div>
      </div>
    );
  }

  const rootThreads = posts.filter((p) => !p.title.startsWith('Re:'));

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3 pb-20 animate-in fade-in duration-300 sm:space-y-6 sm:px-0 sm:pb-16">
      {/* Top Navigation Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={() => navigate(-1)}
          className="group inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-bold text-slate-600 shadow-2xs transition-all hover:bg-slate-50 hover:shadow-xs active:scale-95 sm:gap-2 sm:rounded-2xl sm:px-3.5"
        >
          <ArrowLeft size={14} className="transition-transform group-hover:-translate-x-0.5" />
          <span className="hidden xs:inline">Back to Course</span>
          <span className="xs:hidden">Back</span>
        </button>

        <span className="max-w-[190px] truncate rounded-xl border border-indigo-100/80 bg-indigo-50 px-3 py-1.5 text-[11px] font-bold text-indigo-700 shadow-2xs sm:max-w-none sm:px-3.5 sm:text-xs">
          {courseLabel} • Community Q&amp;A
        </span>
      </div>

      {/* Hero Header Banner */}
      <div className="relative space-y-2 overflow-hidden rounded-[2rem] border border-indigo-100/80 bg-gradient-to-br from-indigo-50/80 via-white to-sky-50/50 p-5 shadow-lg shadow-indigo-100/20 sm:rounded-[2.5rem] sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-indigo-200/40 blur-3xl sm:h-64 sm:w-64" />
        <div className="pointer-events-none absolute -bottom-16 -left-16 h-48 w-48 rounded-full bg-blue-100/40 blur-3xl sm:h-64 sm:w-64" />

        <div className="relative z-10 flex items-center gap-3 sm:gap-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-600/20 sm:h-10 sm:w-10 sm:rounded-2xl">
            <ShieldCheck size={20} />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold tracking-tight text-slate-900 sm:text-2xl">
              Course Q&amp;A &amp; Tutor Hub
            </h1>
            <p className="line-clamp-1 text-[11px] font-medium text-slate-500 sm:line-clamp-none sm:text-xs">
              Answer learner questions, share course updates, and moderate course threads.
            </p>
          </div>
        </div>
      </div>

      {/* Post Official Update / Thread Card */}
      <div className="space-y-3 rounded-[2rem] border border-slate-100 bg-white/90 p-4 shadow-2xs backdrop-blur-xl sm:space-y-4 sm:rounded-[2.5rem] sm:p-8">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-indigo-100 bg-indigo-50 text-indigo-600 sm:h-8 sm:w-8">
            <Plus size={15} />
          </div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            Start Course Update or Topic
          </h2>
        </div>

        <form onSubmit={handleCreatePost} className="space-y-3 pt-1 sm:space-y-4">
          <input
            type="text"
            placeholder="Topic title (e.g., Week 2 Audio Session Notes)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-3 text-xs text-slate-800 placeholder:text-slate-400 transition-all focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 sm:rounded-2xl sm:px-4 sm:text-sm"
            required
          />
          <textarea
            placeholder="Share a course update, recap, or discussion prompt for your learners..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={3}
            className="w-full resize-none rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-3 text-xs text-slate-800 placeholder:text-slate-400 transition-all focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 sm:rounded-2xl sm:px-4 sm:text-sm"
            required
          />
          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-xs font-bold text-white shadow-md shadow-indigo-600/20 transition-all hover:bg-indigo-700 active:scale-95 disabled:opacity-50 sm:w-auto sm:rounded-2xl"
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              <span>{submitting ? 'Publishing...' : 'Publish Tutor Post'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Discussion Threads List */}
      <div className="space-y-4 rounded-[2rem] border border-slate-100 bg-white/90 p-4 shadow-2xs backdrop-blur-xl sm:space-y-5 sm:rounded-[2.5rem] sm:p-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-indigo-100 bg-indigo-50 text-indigo-600 sm:h-8 sm:w-8">
              <MessageSquare size={15} />
            </div>
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Learner &amp; Tutor Discussions
              </h2>
              <p className="text-[10px] text-slate-400 sm:text-[11px]">
                All course threads and learner questions
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
            {rootThreads.length} {rootThreads.length === 1 ? 'Thread' : 'Threads'}
          </span>
        </div>

        {rootThreads.length === 0 ? (
          <div className="space-y-2 rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-12 text-center sm:py-16">
            <MessageSquare size={26} className="mx-auto text-slate-400 opacity-60" />
            <p className="text-xs font-bold text-slate-700">No Discussions Yet</p>
            <p className="mx-auto max-w-xs text-[11px] leading-relaxed text-slate-400">
              Learners have not started any discussion threads for this course yet.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {rootThreads.map((post) => {
              const replies = posts.filter((p) => p.title === `Re: ${post.title}`);
              const isTutorAuthor =
                post.role === 'community_tutor' || post.role === 'lecturer';

              return (
                <div
                  key={post.$id}
                  className="group space-y-3.5 rounded-2xl border border-slate-200/70 bg-white p-4 transition-all duration-200 hover:border-indigo-300 hover:shadow-xs sm:p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          {post.authorName || 'Learner'}
                        </span>
                        {isTutorAuthor ? (
                          <span className="flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                            <UserCheck size={10} /> Tutor{post.userId === userId ? ' (You)' : ''}
                          </span>
                        ) : (
                          <span className="rounded-md bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                            Learner
                          </span>
                        )}
                        <span className="text-[10px] text-slate-400">
                          {post.$createdAt
                            ? new Date(post.$createdAt).toLocaleDateString()
                            : 'Just now'}
                        </span>
                      </div>
                      <h3 className="break-words text-xs font-bold text-slate-900 transition-colors group-hover:text-indigo-600 sm:text-sm">
                        {post.title}
                      </h3>
                    </div>

                    {post.$id && (
                      <button
                        onClick={() => handleDelete(post.$id!)}
                        className="shrink-0 cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                        title="Delete thread (Tutor)"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>

                  <p className="whitespace-pre-wrap break-words rounded-xl border border-slate-100 bg-slate-50/50 p-3 text-xs leading-relaxed text-slate-600 sm:p-3.5">
                    {post.content}
                  </p>

                  {/* Nested Replies */}
                  {replies.length > 0 && (
                    <div className="my-2 space-y-2.5 border-l-2 border-indigo-200 pl-3 pt-1 sm:pl-4">
                      {replies.map((reply) => {
                        const isTutorReply =
                          reply.role === 'community_tutor' || reply.role === 'lecturer';

                        return (
                          <div
                            key={reply.$id}
                            className="space-y-1.5 rounded-xl border border-indigo-100/60 bg-indigo-50/20 p-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex min-w-0 flex-wrap items-center gap-2">
                                <span className="rounded-md border border-slate-200/60 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700">
                                  {reply.authorName || 'Tutor'}
                                </span>
                                {isTutorReply && (
                                  <span className="flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                                    <UserCheck size={10} /> Tutor
                                    {reply.userId === userId ? ' (You)' : ''}
                                  </span>
                                )}
                                <span className="text-[10px] text-slate-400">
                                  {reply.$createdAt
                                    ? new Date(reply.$createdAt).toLocaleDateString()
                                    : 'Just now'}
                                </span>
                              </div>

                              {reply.$id && (
                                <button
                                  onClick={() => handleDelete(reply.$id!)}
                                  className="shrink-0 cursor-pointer rounded p-1 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                                  title="Delete reply"
                                >
                                  <Trash2 size={12} />
                                </button>
                              )}
                            </div>
                            <p className="whitespace-pre-wrap break-words text-[11px] leading-relaxed text-slate-600 sm:text-xs">
                              {reply.content}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Reply Actions & Inline Form */}
                  <div className="flex flex-col gap-2 border-t border-slate-100 pt-2">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        onClick={() => {
                          if (replyingToId === post.$id) {
                            setReplyingToId(null);
                            setReplyContent('');
                          } else {
                            setReplyingToId(post.$id!);
                            setReplyContent('');
                          }
                        }}
                        className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-50/60 px-3 py-1.5 text-xs font-bold text-indigo-600 transition-all hover:bg-indigo-50 hover:text-indigo-700"
                      >
                        {replyingToId === post.$id ? (
                          <>
                            <X size={13} />
                            <span>Cancel Reply</span>
                          </>
                        ) : (
                          <>
                            <MessageCircle size={13} />
                            <span>Reply as Tutor ({replies.length})</span>
                          </>
                        )}
                      </button>

                      <span className="hidden items-center gap-1 text-[10px] font-medium text-slate-400 xs:flex">
                        <Sparkles size={11} className="text-indigo-500" /> Tutor Access
                      </span>
                    </div>

                    {replyingToId === post.$id && (
                      <div className="space-y-2 pt-2 animate-in fade-in duration-200">
                        <textarea
                          placeholder={`Write a tutor reply to "${post.title}"...`}
                          value={replyContent}
                          onChange={(e) => setReplyContent(e.target.value)}
                          rows={2}
                          className="w-full resize-none rounded-xl border border-indigo-100 bg-indigo-50/30 px-3.5 py-2.5 text-xs text-slate-800 placeholder:text-slate-400 transition-all focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleSendReply(post)}
                            disabled={replySubmitting || !replyContent.trim()}
                            className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition-all hover:bg-indigo-700 active:scale-95 disabled:opacity-50 xs:w-auto"
                          >
                            {replySubmitting ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <Send size={12} />
                            )}
                            <span>Post Tutor Reply</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
