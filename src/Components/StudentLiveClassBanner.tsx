
import { useState, useEffect, useCallback } from 'react';
import { Radio, Loader2, Clock3, ArrowUpRight } from 'lucide-react';
import { Query } from 'appwrite';
import { account, client, databases, appwriteConfig } from '../appwrite/Client';
import AudioClassroom from './AudioClassroom';
import { requestLiveKitToken, type LiveClassSession } from '../services/livekitClass';

const LIVEKIT_URL = (import.meta.env.VITE_LIVEKIT_URL as string | undefined)?.trim() || '';

interface EnrollmentDocument {
  courseId: string;
}

export default function StudentLiveClassBanner() {
  const [liveClasses, setLiveClasses] = useState<LiveClassSession[]>([]);
  const [enrolledCourseIds, setEnrolledCourseIds] = useState<string[]>([]);
  const [userId, setUserId] = useState('');
  const [userName, setUserName] = useState('Student');
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [joined, setJoined] = useState<{
    session: LiveClassSession;
    token: string;
  } | null>(null);

  const liveClassesCollectionId =
    (appwriteConfig as typeof appwriteConfig & { liveClassesId?: string })
      .liveClassesId || 'live_classes';

  const fetchLiveClasses = useCallback(async (isCancelled?: () => boolean) => {
    try {
      const user = await account.get();
      if (isCancelled?.()) return;

      setUserId(user.$id);
      setUserName(user.name || 'Student');

      const enrollRes = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.enrollmentsId,
        [Query.equal('studentId', user.$id), Query.limit(500)]
      );

      if (isCancelled?.()) return;

      const courseIds = Array.from(
        new Set(
          (enrollRes.documents as unknown as EnrollmentDocument[])
            .map((enrollment) => enrollment.courseId)
            .filter((id): id is string => Boolean(id))
        )
      );

      setEnrolledCourseIds(courseIds);

      if (courseIds.length === 0) {
        setLiveClasses([]);
        setError(null);
        return;
      }

      const liveRes = await databases.listDocuments(
        appwriteConfig.databaseId,
        liveClassesCollectionId,
        [
          Query.equal('courseId', courseIds),
          Query.equal('status', 'live'),
          Query.limit(50)
        ]
      );

      if (isCancelled?.()) return;

      setLiveClasses(liveRes.documents as unknown as LiveClassSession[]);
      setError(null);
    } catch (err) {
      if (!isCancelled?.()) {
        setError(
          err instanceof Error ? err.message : 'Could not refresh live classes.'
        );
      }
    }
  }, [liveClassesCollectionId]);

  useEffect(() => {
    if (!appwriteConfig.databaseId || !liveClassesCollectionId) return;

    let cancelled = false;
    const isCancelled = () => cancelled;

    void fetchLiveClasses(isCancelled);

    const channel = `databases.${appwriteConfig.databaseId}.collections.${liveClassesCollectionId}.documents`;
    let unsubscribe: (() => void) | undefined;

    try {
      unsubscribe = client.subscribe(channel, () => {
        void fetchLiveClasses(isCancelled);
      });
    } catch {
      // Realtime is optional; initial fetching still works.
    }

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [fetchLiveClasses, liveClassesCollectionId]);

  const handleJoin = async (session: LiveClassSession) => {
    if (!enrolledCourseIds.includes(session.courseId)) {
      setError('You are not enrolled in this course.');
      return;
    }

    if (!LIVEKIT_URL) {
      setError('VITE_LIVEKIT_URL is not configured in your frontend .env file.');
      return;
    }

    try {
      setJoiningId(session.$id);
      setError(null);

      const auth = await requestLiveKitToken({
        liveClassId: session.$id,
        participantName: userName
      });

      if (!auth?.token) {
        throw new Error('The server did not return a valid LiveKit token.');
      }

      setJoined({ session, token: auth.token });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not join live class.'
      );
    } finally {
      setJoiningId(null);
    }
  };

  if (joined) {
    return (
      <AudioClassroom
        serverUrl={LIVEKIT_URL}
        token={joined.token}
        session={joined.session}
        currentUserId={userId}
        currentUserName={userName}
        isLecturer={false}
        onLeave={(reason) => {
          setJoined(null);
          if (reason) setError(reason);
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      {error && (
        <div className="flex items-center gap-3 rounded-2xl border border-rose-100 bg-rose-50/70 px-4 py-3 text-xs text-rose-600">
          <Radio size={15} className="shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {liveClasses.length === 0 ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
          <div className="flex flex-col items-center px-5 py-10 text-center sm:py-12">
            <div className="mb-5 flex h-24 w-28 items-center justify-center rounded-3xl bg-indigo-50/80">
              <svg
                viewBox="0 0 120 100"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="h-24 w-28"
                aria-hidden="true"
              >
                <circle cx="60" cy="48" r="34" fill="#E0E7FF" />
                <circle cx="60" cy="48" r="25" fill="#EEF2FF" />

                <path
                  d="M36 51V44C36 30.745 46.745 20 60 20C73.255 20 84 30.745 84 44V51"
                  stroke="#6366F1"
                  strokeWidth="5"
                  strokeLinecap="round"
                />

                <rect x="31" y="46" width="12" height="22" rx="5" fill="#6366F1" />
                <rect x="77" y="46" width="12" height="22" rx="5" fill="#6366F1" />

                <path
                  d="M83 67C83 75 76 80 67 80H61"
                  stroke="#818CF8"
                  strokeWidth="3"
                  strokeLinecap="round"
                />

                <rect x="53" y="75" width="13" height="9" rx="4.5" fill="#818CF8" />

                <path
                  d="M18 34L21 29M99 30L102 25M94 73L99 75"
                  stroke="#A5B4FC"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />

                <circle cx="22" cy="73" r="3" fill="#A5B4FC" />
                <circle cx="100" cy="48" r="2.5" fill="#818CF8" />
              </svg>
            </div>

            <span className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-indigo-500">
              Live Classroom
            </span>

            <h2 className="text-lg font-semibold tracking-tight text-slate-800">
              Nothing live right now
            </h2>

            <p className="mt-2 max-w-xs text-[13px] leading-6 text-slate-500">
              Your live classes will appear here when your lecturers start a session.
            </p>

            <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-slate-100 bg-slate-50 px-3.5 py-2 text-[11px] font-medium text-slate-500">
              <Clock3 size={13} className="text-indigo-500" />
              Check back later
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-3">
            <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
            <span className="text-[10px] font-medium text-slate-400">
              Waiting for an active session
            </span>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-slate-800">
                Live Classes
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Your lecturers are currently online.
              </p>
            </div>

            <div className="flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span className="text-[10px] font-semibold text-emerald-700">
                {liveClasses.length} ACTIVE
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {liveClasses.map((cls) => (
              <div
                key={cls.$id}
                className="group flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 transition-colors hover:border-indigo-200 sm:flex-row sm:items-center sm:justify-between sm:p-5"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Radio size={19} strokeWidth={1.8} />
                  </div>

                  <div className="min-w-0">
                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold text-indigo-600">
                        {cls.courseCode}
                      </span>
                      <span className="h-1 w-1 rounded-full bg-slate-300" />
                      <span className="text-[10px] font-medium text-emerald-600">
                        Live now
                      </span>
                    </div>

                    <h3 className="truncate text-sm font-semibold text-slate-800">
                      {cls.courseTitle}
                    </h3>

                    <p className="mt-1 text-xs text-slate-500">
                      {cls.lecturerName}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={joiningId === cls.$id}
                  onClick={() => void handleJoin(cls)}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 sm:py-2.5"
                >
                  {joiningId === cls.$id ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      Joining...
                    </>
                  ) : (
                    <>
                      Join classroom
                      <ArrowUpRight size={14} />
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
