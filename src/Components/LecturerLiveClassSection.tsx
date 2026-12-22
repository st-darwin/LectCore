import { useState, useEffect, useCallback } from 'react';
import { Radio, Users, Loader2, BookOpen } from 'lucide-react';
import { ID, Query } from 'appwrite';
import { account, databases, appwriteConfig } from '../appwrite/Client';
import AudioClassroom from './AudioClassroom';
import { requestLiveKitToken, type LiveClassSession } from '../services/livekitClass';
import AdminHeader from './AdminHeader';

interface LecturerCourse {
  $id: string;
  courseCode: string;
  courseTitle: string;
  level: string;
  accessScope?: string;
  university?: string;
  enrolledCount: number;
}

const LIVEKIT_URL = (import.meta.env.VITE_LIVEKIT_URL as string | undefined)?.trim() || '';

export default function LecturerLiveClassSection() {
  const [courses, setCourses] = useState<LecturerCourse[]>([]);
  const [activeSessions, setActiveSessions] = useState<Record<string, LiveClassSession>>({});
  const [joinedSession, setJoinedSession] = useState<{
    session: LiveClassSession;
    token: string;
  } | null>(null);
  const [userId, setUserId] = useState('');
  const [userName, setUserName] = useState('Lecturer');
  const [loading, setLoading] = useState(true);
  const [startingCourseId, setStartingCourseId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const liveClassesCollectionId =
    (appwriteConfig as typeof appwriteConfig & { liveClassesId?: string }).liveClassesId ||
    'live_classes';

  const loadLecturerCourses = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const user = await account.get();
      setUserId(user.$id);
      setUserName(user.name || 'Lecturer');

      const coursesResponse = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.courseId,
        [
          Query.equal('lecturerId', user.$id),
          Query.limit(100),
        ]
      );

      const docs = coursesResponse.documents;
      const courseIds = docs.map((course) => course.$id);

      const counts = new Map<string, number>();

      if (courseIds.length > 0) {
        const enrollmentsResponse = await databases.listDocuments(
          appwriteConfig.databaseId,
          appwriteConfig.enrollmentsId,
          [
            Query.equal('courseId', courseIds),
            Query.limit(500),
          ]
        );

        enrollmentsResponse.documents.forEach((enrollment: any) => {
          counts.set(
            enrollment.courseId,
            (counts.get(enrollment.courseId) || 0) + 1
          );
        });
      }

      const formattedCourses: LecturerCourse[] = docs.map((course: any) => ({
        $id: course.$id,
        courseCode: course.courseCode || 'COURSE',
        courseTitle: course.courseTitle || 'Untitled Course',
        level: String(course.level || ''),
        accessScope: course.accessScope || 'institutional',
        university: course.university || '',
        enrolledCount: counts.get(course.$id) || 0,
      }));

      setCourses(formattedCourses);

      if (courseIds.length > 0) {
        const liveResponse = await databases.listDocuments(
          appwriteConfig.databaseId,
          liveClassesCollectionId,
          [
            Query.equal('courseId', courseIds),
            Query.equal('status', 'live'),
            Query.limit(100),
          ]
        );

        const sessions: Record<string, LiveClassSession> = {};

        liveResponse.documents.forEach((doc: any) => {
          sessions[doc.courseId] = doc as LiveClassSession;
        });

        setActiveSessions(sessions);
      } else {
        setActiveSessions({});
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load your courses.'
      );
    } finally {
      setLoading(false);
    }
  }, [liveClassesCollectionId]);

  useEffect(() => {
    void loadLecturerCourses();
  }, [loadLecturerCourses]);

  const handleStartClass = async (course: LecturerCourse) => {
    if (!LIVEKIT_URL) {
      setError('VITE_LIVEKIT_URL is not configured in your frontend .env file.');
      return;
    }

    try {
      setStartingCourseId(course.$id);
      setError(null);
      setNotice(null);

      let session = activeSessions[course.$id];

      if (!session) {
        const roomName = `lectcore-${course.$id}-${Date.now()}`;

        const created = await databases.createDocument(
          appwriteConfig.databaseId,
          liveClassesCollectionId,
          ID.unique(),
          {
            courseId: course.$id,
            courseCode: course.courseCode,
            courseTitle: course.courseTitle,
            lecturerId: userId,
            lecturerName: userName,
            roomName,
            accessScope: course.accessScope || 'institutional',
            university: course.university || '',
            status: 'live',
            startedAt: new Date().toISOString(),
          }
        );

        session = created as unknown as LiveClassSession;

        setActiveSessions((prev) => ({
          ...prev,
          [course.$id]: session,
        }));

        const announcementsCollectionId =
          (appwriteConfig as typeof appwriteConfig & {
            announcementsId?: string;
          }).announcementsId || 'announcements';

        try {
          await databases.createDocument(
            appwriteConfig.databaseId,
            announcementsCollectionId,
            ID.unique(),
            {
              lecturerId: userId,
              courseId: course.$id,
              title: `Live Audio Class Started: ${course.courseCode}`,
              content: `${userName} has started a live audio class for ${course.courseTitle}. Join from your dashboard.`,
              accessScope: course.accessScope || 'institutional',
              priority: 'high',
            }
          );
        } catch (announcementError) {
          console.error('Failed to create live class announcement:', announcementError);
          setNotice('Your class started, but the announcement could not be created.');
        }
      }

      const auth = await requestLiveKitToken({
        liveClassId: session.$id,
        participantName: userName,
      });

      setJoinedSession({
        session,
        token: auth.token,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not start the live class.'
      );
    } finally {
      setStartingCourseId(null);
    }
  };

  const handleEndClass = async (sessionId: string, courseId: string) => {
    try {
      setError(null);

      await databases.updateDocument(
        appwriteConfig.databaseId,
        liveClassesCollectionId,
        sessionId,
        {
          status: 'ended',
          endedAt: new Date().toISOString(),
        }
      );

      setActiveSessions((prev) => {
        const next = { ...prev };
        delete next[courseId];
        return next;
      });

      setJoinedSession(null);
      setNotice('The live class has ended.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not end the live class.'
      );
    }
  };

  if (joinedSession) {
    return (
      <AudioClassroom
        serverUrl={LIVEKIT_URL}
        token={joinedSession.token}
        session={joinedSession.session}
        currentUserId={userId}
        currentUserName={userName}
        isLecturer
        onLeave={(reason) => {
          setJoinedSession(null);
          if (reason) setNotice(reason);
        }}
        onEndClass={() =>
          handleEndClass(
            joinedSession.session.$id,
            joinedSession.session.courseId
          )
        }
      />
    );
  }

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between">
        <AdminHeader
          title="Live Audio Classes"
          description="Start a live audio class for your courses. Students can join from their dashboard."
          icon={<Radio className="h-5 w-5 text-indigo-500" />}

        />
      </div>

      {error && (
        <div className="flex items-center rounded-2xl border border-rose-200/70 bg-rose-50/80 px-4 py-3 text-xs font-medium text-rose-700 shadow-xs backdrop-blur-sm">
          {error}
        </div>
      )}

      {notice && !error && (
        <div className="flex items-center rounded-2xl border border-indigo-200/70 bg-indigo-50/80 px-4 py-3 text-xs font-medium text-indigo-700 shadow-xs backdrop-blur-sm">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-slate-200/60 bg-white/80 py-16 shadow-xs backdrop-blur-sm">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
        </div>
      ) : courses.length === 0 ? (
        <div className="rounded-3xl border border-slate-200/60 bg-white/80 px-6 py-16 text-center shadow-xs backdrop-blur-sm">
          <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200/60 bg-slate-50/80">
            <BookOpen className="h-5 w-5 text-slate-400" />
          </div>
          <p className="text-sm font-semibold text-slate-800">
            No courses found
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Courses assigned to you will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => {
            const isLive = Boolean(activeSessions[course.$id]);
            const isBusy = startingCourseId === course.$id;

            return (
              <div
                key={course.$id}
                className={`group flex flex-col justify-between gap-5 rounded-3xl border bg-white/90 p-5 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-8px_rgba(79,70,229,0.12)] ${
                  isLive
                    ? 'border-indigo-200/90 ring-1 ring-indigo-100/80'
                    : 'border-slate-200/70 hover:border-indigo-200/80'
                }`}
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-100/80 bg-indigo-50/80 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-indigo-700">
                      <BookOpen size={12} className="text-indigo-500" />
                      {course.courseCode}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {isLive && (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/70 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-indigo-600" />
                          Live
                        </span>
                      )}
                      <span className="rounded-full border border-slate-200/60 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                        {course.level} Level
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-[15px] font-semibold leading-snug tracking-tight text-slate-900">
                      {course.courseTitle}
                    </h3>

                    <p className="inline-flex items-center gap-1.5 rounded-xl bg-slate-50/90 px-2.5 py-1 text-xs font-medium text-slate-500">
                      <Users size={13} className="text-indigo-500/90" />
                      {course.enrolledCount} enrolled students
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isBusy || Boolean(startingCourseId)}
                  onClick={() => void handleStartClass(course)}
                  className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-semibold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${
                    isLive
                      ? 'border border-indigo-200 bg-indigo-50 text-indigo-700 hover:border-indigo-300 hover:bg-indigo-100/80'
                      : 'bg-indigo-600 text-white shadow-[0_4px_12px_-3px_rgba(79,70,229,0.4)] hover:bg-indigo-700 hover:shadow-[0_6px_16px_-3px_rgba(79,70,229,0.45)] active:scale-[0.99]'
                  }`}
                >
                  {isBusy ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Radio size={14} className={isLive && !isBusy ? 'animate-pulse' : ''} />
                  )}
                  <span>
                    {isBusy
                      ? 'Connecting...'
                      : isLive
                        ? 'Rejoin Live Class'
                        : 'Start Class'}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
