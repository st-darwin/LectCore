
import {
  useEffect,
  useMemo,
  useState,
  useCallback,
  useRef,
} from 'react';

import {
  LiveKitRoom,
  RoomAudioRenderer,
  useLocalParticipant,
  useParticipants,
  useRoomContext,
} from '@livekit/components-react';

import {
  RoomEvent,
  Track,
  type RemoteParticipant,
} from 'livekit-client';

import {
  Mic,
  MicOff,
  Hand,
  Send,
  PhoneOff,
  Users,
  Volume2,
  MessageSquare,
  Wifi,
  Crown,
  ShieldCheck,
  Headphones,
  Radio,
} from 'lucide-react';

import type { LiveClassSession } from '../services/livekitClass';

interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: string;
}

type SignalPayload =
  | { type: 'chat'; message: ChatMessage }
  | {
      type: 'raise_hand';
      userId: string;
      name: string;
      raised: boolean;
    }
  | {
      type: 'speak_permission';
      targetUserId: string;
      allowed: boolean;
    }
  | {
      type: 'sync_state';
      raisedHands: Record<string, string>;
      approvedUserIds: string[];
    };

interface ClassroomInnerProps {
  session: LiveClassSession;
  currentUserId: string;
  currentUserName: string;
  isLecturer: boolean;
  onLeave: (reason?: string) => void;
  onEndClass?: () => Promise<void>;
}

const getInitials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || '?';

const ClassroomInner = ({
  session,
  currentUserId,
  currentUserName,
  isLecturer,
  onLeave,
  onEndClass,
}: ClassroomInnerProps) => {
  const room = useRoomContext();
  const participants = useParticipants();

  const {
    localParticipant,
    isMicrophoneEnabled,
  } = useLocalParticipant();

  const [raisedHands, setRaisedHands] = useState<
    Record<string, string>
  >({});

  const [approvedSpeakers, setApprovedSpeakers] = useState<
    Set<string>
  >(() => new Set(isLecturer ? [currentUserId] : []));

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [ending, setEnding] = useState(false);

  const [signalError, setSignalError] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [micBusy, setMicBusy] = useState(false);

  const raisedHandsRef = useRef(raisedHands);
  const approvedSpeakersRef = useRef(approvedSpeakers);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  raisedHandsRef.current = raisedHands;
  approvedSpeakersRef.current = approvedSpeakers;

  const canSpeak =
    isLecturer || approvedSpeakers.has(currentUserId);

  const hasRaisedHand = Boolean(raisedHands[currentUserId]);

  // Send classroom data messages.
  const sendSignal = useCallback(
    async (
      payload: SignalPayload,
      destinationIdentities?: string[]
    ) => {
      try {
        setSignalError(null);

        const encoded = new TextEncoder().encode(
          JSON.stringify(payload)
        );

        await room.localParticipant.publishData(encoded, {
          reliable: true,
          destinationIdentities,
        });
      } catch (err) {
        console.error('Classroom signal error:', err);

        setSignalError(
          'Could not deliver classroom update. Check your connection.'
        );
      }
    },
    [room]
  );

  // Listen for classroom messages and participant updates.
  useEffect(() => {
    const handleData = (payload: Uint8Array) => {
      try {
        const parsed = JSON.parse(
          new TextDecoder().decode(payload)
        ) as SignalPayload;

        if (parsed.type === 'chat') {
          setMessages((prev) =>
            prev.some((message) => message.id === parsed.message.id)
              ? prev
              : [...prev, parsed.message]
          );
        } else if (parsed.type === 'raise_hand') {
          setRaisedHands((prev) => {
            const next = { ...prev };

            if (parsed.raised) {
              next[parsed.userId] = parsed.name;
            } else {
              delete next[parsed.userId];
            }

            return next;
          });
        } else if (parsed.type === 'speak_permission') {
          setApprovedSpeakers((prev) => {
            const next = new Set(prev);

            if (parsed.allowed) {
              next.add(parsed.targetUserId);
            } else {
              next.delete(parsed.targetUserId);

              if (parsed.targetUserId === currentUserId) {
                void localParticipant
                  .setMicrophoneEnabled(false)
                  .catch((err) => {
                    console.error(
                      'Could not disable revoked microphone:',
                      err
                    );

                    setMicError(
                      'Your microphone could not be disabled. Check your audio device.'
                    );
                  });
              }
            }

            return next;
          });
        } else if (
          parsed.type === 'sync_state' &&
          !isLecturer
        ) {
          setRaisedHands(parsed.raisedHands);

          setApprovedSpeakers(
            new Set(parsed.approvedUserIds)
          );
        }
      } catch (err) {
        console.error('Invalid classroom data:', err);
      }
    };

    // Send the current approval state to a newly joined student.
    const handleParticipantConnected = (
      participant: RemoteParticipant
    ) => {
      if (!isLecturer) return;

      void sendSignal(
        {
          type: 'sync_state',
          raisedHands: raisedHandsRef.current,
          approvedUserIds: Array.from(
            approvedSpeakersRef.current
          ),
        },
        [participant.identity]
      );
    };

    room.on(RoomEvent.DataReceived, handleData);

    room.on(
      RoomEvent.ParticipantConnected,
      handleParticipantConnected
    );

    return () => {
      room.off(RoomEvent.DataReceived, handleData);

      room.off(
        RoomEvent.ParticipantConnected,
        handleParticipantConnected
      );
    };
  }, [
    room,
    currentUserId,
    localParticipant,
    isLecturer,
    sendSignal,
  ]);

  // Scroll chat to the latest message.
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({
      behavior: 'smooth',
    });
  }, [messages.length]);

  // Microphone control.
  const toggleMic = async () => {
    if (!canSpeak || micBusy) return;

    try {
      setMicBusy(true);
      setMicError(null);

      const enableMic = !isMicrophoneEnabled;

      if (enableMic) {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error(
            'Microphone access is unavailable. Use a supported browser and a secure connection.'
          );
        }

        await localParticipant.setMicrophoneEnabled(true);

        const publication =
          localParticipant.getTrackPublication(
            Track.Source.Microphone
          );

        if (!publication?.track) {
          throw new Error(
            'Your microphone was accessed, but its audio track was not published to LiveKit.'
          );
        }

        console.log('Microphone successfully published:', {
          identity: localParticipant.identity,
          source: publication.source,
          trackSid: publication.trackSid,
          muted: publication.isMuted,
        });
      } else {
        await localParticipant.setMicrophoneEnabled(false);

        console.log(
          'Microphone disabled:',
          localParticipant.identity
        );
      }
    } catch (err) {
      console.error('LiveKit microphone error:', err);

      setMicError(
        err instanceof Error
          ? err.message
          : 'Could not access your microphone. Check browser permissions and your audio device.'
      );

      try {
        await localParticipant.setMicrophoneEnabled(false);
      } catch (disableError) {
        console.error(
          'Microphone cleanup failed:',
          disableError
        );
      }
    } finally {
      setMicBusy(false);
    }
  };

  // Raise or lower hand.
  const toggleRaiseHand = async () => {
    const nextRaised = !hasRaisedHand;

    setRaisedHands((prev) => {
      const next = { ...prev };

      if (nextRaised) {
        next[currentUserId] = currentUserName;
      } else {
        delete next[currentUserId];
      }

      return next;
    });

    await sendSignal({
      type: 'raise_hand',
      userId: currentUserId,
      name: currentUserName,
      raised: nextRaised,
    });
  };

  // Lecturer approves or mutes a student's speaking permission.
  const setSpeakerApproval = async (
    targetUserId: string,
    allowed: boolean
  ) => {
    setApprovedSpeakers((prev) => {
      const next = new Set(prev);

      if (allowed) {
        next.add(targetUserId);
      } else {
        next.delete(targetUserId);
      }

      return next;
    });

    if (!allowed) {
      setRaisedHands((prev) => {
        const next = { ...prev };
        delete next[targetUserId];
        return next;
      });
    }

    await sendSignal({
      type: 'speak_permission',
      targetUserId,
      allowed,
    });
  };

  // Classroom chat.
  const handleSendChat = async (
    e: React.FormEvent
  ) => {
    e.preventDefault();

    const trimmed = chatInput.trim();

    if (!trimmed) return;

    const msg: ChatMessage = {
      id: `${Date.now()}-${currentUserId}`,
      senderId: currentUserId,
      senderName: currentUserName,
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    setMessages((prev) => [...prev, msg]);
    setChatInput('');

    await sendSignal({
      type: 'chat',
      message: msg,
    });
  };

  // End classroom.
  const handleEndClass = async () => {
    if (!onEndClass) return;

    setEnding(true);

    try {
      await onEndClass();
      await room.disconnect();
      onLeave('Class ended.');
    } finally {
      setEnding(false);
    }
  };

  // Participant information.
  const participantList = useMemo(
    () =>
      participants.map((p) => {
        const isHost =
          p.identity === session.lecturerId;

        const displayName = p.name || p.identity;

        return {
          identity: p.identity,
          name: displayName,
          initials: getInitials(displayName),
          isSpeaking: p.isSpeaking,
          isMicOn: p.isMicrophoneEnabled,
          isLocal: p.identity === currentUserId,
          isHost,
          handRaised: Boolean(raisedHands[p.identity]),
          canSpeak:
            isHost || approvedSpeakers.has(p.identity),
        };
      }),
    [
      participants,
      currentUserId,
      raisedHands,
      approvedSpeakers,
      session.lecturerId,
    ]
  );

  const raisedHandCount = Object.keys(raisedHands).length;

  // Choose the active speaker for the main stage.
  const featuredParticipant =
    participantList.find((p) => p.isSpeaking) ||
    participantList.find((p) => p.isHost) ||
    participantList.find((p) => p.isLocal) ||
    participantList[0];

  return (
    <div className="w-full space-y-5">

      <RoomAudioRenderer />

      {/* Error messages */}
      {signalError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
          {signalError}
        </div>
      )}

      {micError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {micError}
        </div>
      )}

      {/* Main room container */}
      <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_8px_35px_-15px_rgba(15,23,42,0.12)]">

        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-7">

          <div className="flex min-w-0 items-center gap-3">

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <Headphones size={21} />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-base font-semibold tracking-tight text-slate-900 sm:text-lg">
                  {session.courseTitle}
                </h2>

                <span className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">
                  {session.courseCode}
                </span>
              </div>

              <p className="mt-1 text-xs text-slate-500">
                Live classroom session
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">

            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-2">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>

              <span className="text-[11px] font-semibold text-emerald-700">
                Live
              </span>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2">
              <Users size={13} className="text-slate-500" />
              <span className="text-[11px] font-semibold text-slate-700">
                {participantList.length}
              </span>
            </div>
          </div>
        </header>

        {/* Main workspace */}
        <div className="grid grid-cols-1 gap-5 bg-slate-50/50 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_320px]">

          {/* Main content */}
          <div className="min-w-0 space-y-5">

            {/* Speaker stage */}
            <section className="relative flex min-h-[300px] flex-col items-center justify-center overflow-hidden rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-blue-50 px-5 py-10 text-center sm:min-h-[350px]">

              <div className="absolute left-0 top-0 h-40 w-40 rounded-full bg-indigo-100/40 blur-3xl" />
              <div className="absolute bottom-0 right-0 h-48 w-48 rounded-full bg-blue-100/50 blur-3xl" />

              {featuredParticipant ? (
                <div className="relative z-10 flex flex-col items-center">

                  <div className="relative mb-6">

                    <div
                      className={`flex h-28 w-28 items-center justify-center rounded-full border-[5px] border-white text-3xl font-semibold shadow-[0_8px_30px_-8px_rgba(79,70,229,0.25)] transition-all duration-300 sm:h-32 sm:w-32 ${
                        featuredParticipant.isSpeaking
                          ? 'bg-indigo-600 text-white ring-4 ring-indigo-200/80'
                          : featuredParticipant.isHost
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {featuredParticipant.initials}
                    </div>

                    {featuredParticipant.isSpeaking && (
                      <>
                        <span className="absolute inset-[-10px] rounded-full border border-indigo-300/60 animate-pulse" />

                        <span className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-white bg-indigo-600 text-white shadow-sm">
                          <Volume2 size={15} />
                        </span>
                      </>
                    )}

                    {!featuredParticipant.isSpeaking && (
                      <span className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-white bg-white text-slate-500 shadow-sm">
                        {featuredParticipant.isMicOn ? (
                          <Mic size={15} />
                        ) : (
                          <MicOff size={15} />
                        )}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <h3 className="text-xl font-semibold tracking-tight text-slate-900">
                      {featuredParticipant.name}
                    </h3>

                    {featuredParticipant.isHost && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-1 text-[10px] font-semibold text-indigo-700">
                        <Crown size={11} />
                        Lecturer
                      </span>
                    )}
                  </div>

                  <p className="mt-2 text-sm text-slate-500">
                    {featuredParticipant.isSpeaking
                      ? 'Currently speaking'
                      : featuredParticipant.isHost
                        ? 'Classroom host'
                        : 'In the classroom'}
                  </p>

                  <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/90 px-3.5 py-2 shadow-sm">
                    {featuredParticipant.isSpeaking ? (
                      <>
                        <span className="flex items-center gap-0.5">
                          <span className="h-2 w-1 animate-pulse rounded-full bg-indigo-500" />
                          <span className="h-3 w-1 animate-pulse rounded-full bg-indigo-500 [animation-delay:100ms]" />
                          <span className="h-2 w-1 animate-pulse rounded-full bg-indigo-500 [animation-delay:200ms]" />
                        </span>
                        <span className="text-[11px] font-semibold text-indigo-700">
                          Audio active
                        </span>
                      </>
                    ) : (
                      <>
                        <Wifi size={13} className="text-emerald-500" />
                        <span className="text-[11px] font-medium text-slate-600">
                          Connected to classroom
                        </span>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className="relative z-10 text-center">
                  <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
                    <Users size={30} />
                  </div>
                  <p className="text-sm font-semibold text-slate-700">
                    Waiting for participants
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Participants will appear here when they join.
                  </p>
                </div>
              )}

             
            </section>

            {/* Participant preview */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5">

              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    In this room
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Everyone connected to this session
                  </p>
                </div>

                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">
                  {participantList.length} participants
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {participantList.map((p) => (
                  <div
                    key={p.identity}
                    className={`relative flex min-w-0 flex-col items-center rounded-2xl border p-4 text-center transition-all duration-200 ${
                      p.isSpeaking
                        ? 'border-indigo-200 bg-indigo-50/70 shadow-sm'
                        : 'border-slate-100 bg-slate-50/70 hover:border-slate-200 hover:bg-white'
                    }`}
                  >
                    <div className="relative mb-3">

                      <div
                        className={`flex h-14 w-14 items-center justify-center rounded-full text-sm font-semibold transition-all ${
                          p.isSpeaking
                            ? 'bg-indigo-600 text-white ring-4 ring-indigo-100'
                            : p.isHost
                              ? 'bg-indigo-100 text-indigo-700'
                              : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {p.initials}
                      </div>

                      <span
                        className={`absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-white ${
                          p.isMicOn
                            ? 'bg-emerald-500'
                            : 'bg-slate-400'
                        }`}
                      />
                    </div>

                    <p className="w-full truncate text-xs font-semibold text-slate-800">
                      {p.name}
                    </p>

                    <p className="mt-1 text-[10px] text-slate-500">
                      {p.isLocal
                        ? 'You'
                        : p.isHost
                          ? 'Lecturer'
                          : p.isSpeaking
                            ? 'Speaking'
                            : 'Student'}
                    </p>

                    {p.isSpeaking && (
                      <span className="mt-2 rounded-full bg-indigo-100 px-2 py-1 text-[9px] font-semibold text-indigo-700">
                        Active speaker
                      </span>
                    )}

                    {p.handRaised && (
                      <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                        <Hand size={12} />
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right sidebar */}
          <aside className="flex min-w-0 flex-col gap-5">

            {/* Participants panel */}
            <section className="flex max-h-[390px] min-h-[250px] flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white">

              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Users size={15} />
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-slate-900">
                      Participants
                    </h3>
                    <p className="text-[10px] text-slate-500">
                      {participantList.length} in room
                    </p>
                  </div>
                </div>

                {raisedHandCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-700">
                    <Hand size={11} />
                    {raisedHandCount} raised
                  </span>
                )}
              </div>

              <div className="flex-1 space-y-1 overflow-y-auto p-3">

                {participantList.map((p) => (
                  <div
                    key={p.identity}
                    className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2.5 transition-colors ${
                      p.isSpeaking
                        ? 'bg-indigo-50/80'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="relative shrink-0">

                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-full text-[11px] font-semibold ${
                          p.isHost
                            ? 'bg-indigo-100 text-indigo-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {p.initials}
                      </div>

                      <span
                        className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white ${
                          p.isMicOn
                            ? 'bg-emerald-500'
                            : 'bg-slate-400'
                        }`}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-800">
                        {p.name}
                        {p.isLocal && (
                          <span className="ml-1 font-normal text-slate-400">
                            (You)
                          </span>
                        )}
                      </p>

                      <p className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-500">
                        {p.isHost ? (
                          <>
                            <Crown size={10} className="text-indigo-500" />
                            Lecturer
                          </>
                        ) : p.canSpeak ? (
                          <>
                            <ShieldCheck size={10} className="text-emerald-600" />
                            Approved speaker
                          </>
                        ) : (
                          'Listener'
                        )}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">

                      {p.handRaised && (
                        <Hand size={13} className="text-amber-500" />
                      )}

                      {p.isMicOn ? (
                        <Mic size={13} className="text-emerald-600" />
                      ) : (
                        <MicOff size={13} className="text-slate-400" />
                      )}

                      {isLecturer && !p.isHost && (
                        p.canSpeak ? (
                          <button
                            type="button"
                            onClick={() =>
                              void setSpeakerApproval(p.identity, false)
                            }
                            className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1.5 text-[9px] font-semibold text-rose-700 transition-colors hover:bg-rose-100"
                            title="Revoke speaking permission"
                          >
                            Mute
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              void setSpeakerApproval(p.identity, true)
                            }
                            className="rounded-lg bg-indigo-600 px-2 py-1.5 text-[9px] font-semibold text-white transition-colors hover:bg-indigo-700"
                            title="Approve to speak"
                          >
                            Approve
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Classroom chat */}
            <section className="flex min-h-[350px] flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white">

              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <MessageSquare size={15} />
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-slate-900">
                      Class discussion
                    </h3>
                    <p className="text-[10px] text-slate-500">
                      Messages from the room
                    </p>
                  </div>
                </div>

                <span className="text-[10px] font-medium text-slate-400">
                  {messages.length} messages
                </span>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/40 p-3">

                {messages.length === 0 ? (
                  <div className="flex h-full min-h-[180px] flex-col items-center justify-center text-center">
                    <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-sm">
                      <MessageSquare size={18} />
                    </div>

                    <p className="text-xs font-semibold text-slate-700">
                      No messages yet
                    </p>

                    <p className="mt-1 max-w-[180px] text-[10px] leading-relaxed text-slate-400">
                      Start a conversation with everyone in the classroom.
                    </p>
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMine = m.senderId === currentUserId;

                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${
                          isMine ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div
                          className={`max-w-[90%] rounded-2xl px-3 py-2.5 ${
                            isMine
                              ? 'rounded-br-md bg-indigo-600 text-white'
                              : 'rounded-bl-md border border-slate-200 bg-white text-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span
                              className={`text-[10px] font-semibold ${
                                isMine
                                  ? 'text-indigo-100'
                                  : 'text-slate-700'
                              }`}
                            >
                              {isMine ? 'You' : m.senderName}
                            </span>

                            <span
                              className={`text-[9px] ${
                                isMine
                                  ? 'text-indigo-200'
                                  : 'text-slate-400'
                              }`}
                            >
                              {m.timestamp}
                            </span>
                          </div>

                          <p className="mt-1 text-[11px] leading-relaxed">
                            {m.text}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}

                <div ref={chatEndRef} />
              </div>

              <form
                onSubmit={(e) => void handleSendChat(e)}
                className="flex items-center gap-2 border-t border-slate-100 bg-white p-3"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Write a message..."
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-500/10"
                />

                <button
                  type="submit"
                  disabled={!chatInput.trim()}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition-all hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
                  title="Send message"
                >
                  <Send size={15} />
                </button>
              </form>
            </section>
          </aside>
        </div>

        {/* Bottom control bar */}
        <footer className="border-t border-slate-200/80 bg-white px-4 py-4 sm:px-7">

          <div className="flex flex-wrap items-center justify-between gap-4">

            {/* Room status */}
            <div className="hidden items-center gap-2 sm:flex">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Wifi size={16} />
              </span>

              <div>
                <p className="text-[11px] font-semibold text-slate-800">
                  Audio connected
                </p>
                <p className="text-[10px] text-slate-400">
                  {participantList.length} participants
                </p>
              </div>
            </div>

            {/* Main controls */}
            <div className="mx-auto flex flex-wrap items-center justify-center gap-2 sm:gap-3">

              {/* Microphone */}
              <button
                type="button"
                onClick={() => void toggleMic()}
                disabled={!canSpeak || micBusy}
                className={`group flex min-w-[104px] items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs font-semibold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${
                  isMicrophoneEnabled
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200 hover:bg-indigo-700'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700'
                }`}
              >
                {isMicrophoneEnabled ? (
                  <Mic size={17} />
                ) : (
                  <MicOff size={17} />
                )}

                <span>
                  {!canSpeak
                    ? 'Mic locked'
                    : micBusy
                      ? 'Connecting'
                      : isMicrophoneEnabled
                        ? 'Mute'
                        : 'Unmute'}
                </span>
              </button>

              {/* Raise hand */}
              {!isLecturer && (
                <button
                  type="button"
                  onClick={() => void toggleRaiseHand()}
                  className={`flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold transition-all duration-200 ${
                    hasRaisedHand
                      ? 'border-amber-200 bg-amber-50 text-amber-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700'
                  }`}
                >
                  <Hand size={17} />
                  <span>
                    {hasRaisedHand ? 'Lower hand' : 'Raise hand'}
                  </span>
                </button>
              )}

              {/* End / Leave */}
              {isLecturer ? (
                <button
                  type="button"
                  disabled={ending}
                  onClick={() => void handleEndClass()}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-rose-600 px-5 py-3 text-xs font-semibold text-white shadow-sm shadow-rose-200 transition-all hover:bg-rose-700 disabled:opacity-50"
                >
                  <PhoneOff size={16} />
                  <span>
                    {ending ? 'Ending...' : 'End class'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    void room.disconnect();
                    onLeave();
                  }}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-rose-600 px-5 py-3 text-xs font-semibold text-white shadow-sm shadow-rose-200 transition-all hover:bg-rose-700"
                >
                  <PhoneOff size={16} />
                  <span>Leave class</span>
                </button>
              )}
            </div>

            {/* Role indicator */}
            <div className="hidden items-center gap-2 sm:flex">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                {isLecturer ? (
                  <Crown size={16} />
                ) : (
                  <Users size={16} />
                )}
              </span>

              <div>
                <p className="text-[11px] font-semibold text-slate-800">
                  {isLecturer ? 'Lecturer' : 'Student'}
                </p>
                <p className="text-[10px] text-slate-400">
                  {isLecturer ? 'Room host' : 'Class participant'}
                </p>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};

interface AudioClassroomProps {
  serverUrl: string;
  token: string;
  session: LiveClassSession;
  currentUserId: string;
  currentUserName: string;
  isLecturer: boolean;
  onLeave: (reason?: string) => void;
  onEndClass?: () => Promise<void>;
}

export default function AudioClassroom({
  serverUrl,
  token,
  session,
  currentUserId,
  currentUserName,
  isLecturer,
  onLeave,
  onEndClass,
}: AudioClassroomProps) {
  if (!serverUrl || !token) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-rose-50 p-5 text-xs font-medium text-rose-700">
        Missing LiveKit connection details. Check `VITE_LIVEKIT_URL` and your session token.
      </div>
    );
  }

  return (
    <LiveKitRoom
      serverUrl={serverUrl}
      token={token}
      connect
      audio={isLecturer}
      video={false}
      onDisconnected={() =>
        onLeave('Disconnected from audio classroom.')
      }
    >
      <ClassroomInner
        session={session}
        currentUserId={currentUserId}
        currentUserName={currentUserName}
        isLecturer={isLecturer}
        onLeave={onLeave}
        onEndClass={onEndClass}
      />
    </LiveKitRoom>
  );
}
