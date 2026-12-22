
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

        const initials = displayName
          .split(' ')
          .filter(Boolean)
          .slice(0, 2)
          .map((part) => part[0]?.toUpperCase())
          .join('') || '?';

        return {
          identity: p.identity,
          name: displayName,
          initials,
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

  return (
    <div className="space-y-5 rounded-3xl border border-slate-200/70 bg-white/90 p-5 shadow-[0_4px_24px_-8px_rgba(15,23,42,0.08)] backdrop-blur-sm sm:p-6">

      <RoomAudioRenderer />

      {signalError && (
        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/90 px-4 py-2.5 text-xs font-medium text-amber-800">
          {signalError}
        </div>
      )}

      {micError && (
        <div className="rounded-2xl border border-rose-200/80 bg-rose-50/90 px-4 py-2.5 text-xs font-medium text-rose-700">
          {micError}
        </div>
      )}

      {/* Top Classroom Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">

            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/70 bg-indigo-50/90 px-3 py-1 text-[11px] font-semibold text-indigo-700">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-indigo-600" />
              <Volume2 size={12} />
              Live Audio Class
            </span>

            <span className="rounded-full border border-slate-200/70 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              {session.courseCode}
            </span>

            <span className="text-[11px] font-medium text-slate-400">
              {participantList.length} in room
            </span>
          </div>

          <h2 className="text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">
            {session.courseTitle}
          </h2>
        </div>

        {/* Control Bar */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/70 bg-slate-50/80 p-1.5">

          <button
            type="button"
            onClick={() => void toggleMic()}
            disabled={!canSpeak || micBusy}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
              isMicrophoneEnabled
                ? 'bg-indigo-600 text-white shadow-xs hover:bg-indigo-700'
                : 'border border-slate-200/80 bg-white text-slate-700 hover:bg-slate-100/80'
            }`}
          >
            {isMicrophoneEnabled ? (
              <Mic size={14} />
            ) : (
              <MicOff size={14} />
            )}

            <span>
              {!canSpeak
                ? 'Mic Locked'
                : micBusy
                  ? 'Connecting...'
                  : isMicrophoneEnabled
                    ? 'Mute Mic'
                    : 'Unmute Mic'}
            </span>
          </button>

          {!isLecturer && (
            <button
              type="button"
              onClick={() => void toggleRaiseHand()}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                hasRaisedHand
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200/80 bg-white text-slate-700 hover:bg-slate-100/80'
              }`}
            >
              <Hand size={14} />
              <span>
                {hasRaisedHand ? 'Lower Hand' : 'Raise Hand'}
              </span>
            </button>
          )}

          {isLecturer ? (
            <button
              type="button"
              disabled={ending}
              onClick={() => void handleEndClass()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-rose-200/80 bg-rose-50/90 px-3.5 py-2 text-xs font-semibold text-rose-700 transition-all hover:bg-rose-600 hover:text-white disabled:opacity-50"
            >
              <PhoneOff size={14} />
              <span>
                {ending ? 'Ending...' : 'End Class'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                void room.disconnect();
                onLeave();
              }}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-all hover:bg-slate-100/80"
            >
              <PhoneOff size={14} />
              <span>Leave</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">

        {/* Participants Panel */}
        <div className="flex h-[420px] flex-col rounded-2xl border border-slate-200/70 bg-slate-50/60 lg:col-span-1">

          <div className="flex items-center justify-between rounded-t-2xl border-b border-slate-200/60 bg-white/70 px-4 py-3">
            <h3 className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <Users size={14} className="text-indigo-500" />
              Participants

              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                {participantList.length}
              </span>
            </h3>

            {raisedHandCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                <Hand size={10} />
                {raisedHandCount}
              </span>
            )}
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto p-3">

            {participantList.map((p) => (
              <div
                key={p.identity}
                className={`flex items-center justify-between gap-2.5 rounded-2xl border px-3 py-2.5 transition-all ${
                  p.isSpeaking
                    ? 'border-indigo-200 bg-indigo-50/60 shadow-2xs'
                    : 'border-slate-200/60 bg-white'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">

                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[11px] font-semibold ${
                      p.isHost
                        ? 'bg-indigo-600 text-white'
                        : p.isSpeaking
                          ? 'bg-indigo-100 text-indigo-700 ring-2 ring-indigo-300/70'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {p.initials}
                  </div>

                  <div className="min-w-0">

                    <p className="truncate text-xs font-semibold text-slate-800">
                      {p.name}

                      {p.isLocal && (
                        <span className="ml-1.5 font-normal text-slate-400">
                          (You)
                        </span>
                      )}
                    </p>

                    <p className="flex items-center gap-1 text-[10px] text-slate-500">

                      <span>
                        {p.isHost
                          ? 'Lecturer'
                          : p.canSpeak
                            ? 'Approved Speaker'
                            : 'Listener'}
                      </span>

                      {p.isSpeaking && (
                        <span className="font-semibold text-indigo-600">
                          • Speaking
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">

                  {p.handRaised && (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-indigo-200/70 bg-indigo-50 px-2 py-1 text-[10px] font-semibold text-indigo-700">
                      <Hand size={10} />
                      Hand
                    </span>
                  )}

                  {/* Lecturer speaking permission controls */}
                  {isLecturer && !p.isHost && (
                    p.canSpeak ? (
                      <button
                        type="button"
                        onClick={() =>
                          void setSpeakerApproval(p.identity, false)
                        }
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[10px] font-semibold text-rose-700 transition-colors hover:bg-rose-100"
                        title="Mute this student's microphone permission"
                      >
                        <MicOff size={12} />
                        Mute
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          void setSpeakerApproval(p.identity, true)
                        }
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-600 px-2.5 py-1.5 text-[10px]  text-white transition-colors hover:bg-indigo-700"
                        title="Approve this student to speak"
                      >
                        <Mic size={12} />
                        Approve
                      </button>
                    )
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Classroom Chat Panel */}
        <div className="flex h-[420px] flex-col rounded-2xl border border-slate-200/70 bg-white lg:col-span-2">

          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h3 className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <MessageSquare size={14} className="text-indigo-500" />
              Classroom Chat
            </h3>

            <span className="text-[11px] font-medium text-slate-400">
              {messages.length}{' '}
              {messages.length === 1 ? 'message' : 'messages'}
            </span>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/30 p-4">

            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">

                <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200/70 bg-white text-slate-400">
                  <MessageSquare size={16} />
                </div>

                <p className="text-xs font-medium text-slate-600">
                  No messages yet
                </p>

                <p className="mt-0.5 text-[11px] text-slate-400">
                  Start the discussion below.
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
                      className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 shadow-2xs ${
                        isMine
                          ? 'rounded-br-md border border-indigo-200/80 bg-indigo-50/90 text-slate-800'
                          : 'rounded-bl-md border border-slate-200/70 bg-white text-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-[10px]">

                        <span
                          className={`font-semibold ${
                            isMine
                              ? 'text-indigo-700'
                              : 'text-slate-700'
                          }`}
                        >
                          {isMine ? 'You' : m.senderName}
                        </span>

                        <span className="text-slate-400">
                          {m.timestamp}
                        </span>
                      </div>

                      <p className="mt-1 text-xs leading-relaxed text-slate-700">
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
            className="flex items-center gap-2 rounded-b-2xl border-t border-slate-100 bg-white p-3"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Send a message to the class..."
              className="flex-1 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-800 placeholder:text-slate-400 outline-none transition-all focus:border-indigo-400 focus:bg-white focus:ring-3 focus:ring-indigo-500/10"
            />

            <button
              type="submit"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-indigo-700 active:scale-[0.99]"
            >
              <Send size={13} />
              <span>Send</span>
            </button>
          </form>
        </div>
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
      <div className="rounded-3xl border border-rose-200/80 bg-rose-50/90 p-5 text-xs font-medium text-rose-700 shadow-xs">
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
