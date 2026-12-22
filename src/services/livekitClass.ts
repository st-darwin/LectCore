
import { Functions, ExecutionMethod } from 'appwrite';
import { client, appwriteConfig } from '../appwrite/Client';

const functions = new Functions(client);

export interface LiveClassSession {
  $id: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  lecturerId: string;
  lecturerName: string;
  roomName: string;
  accessScope?: string;
  university?: string;
  status: 'live' | 'ended';
  startedAt: string;
  endedAt?: string;
}

export interface LiveKitTokenResponse {
  token: string;
  roomName: string;
  canPublish: boolean;
  role: string;
}

export async function requestLiveKitToken(params: {
  liveClassId: string;
  participantName: string;
}): Promise<LiveKitTokenResponse> {
  if (!params.liveClassId) {
    throw new Error('Live class ID is required.');
  }

  const functionId = appwriteConfig.livekitTokenFunctionId;

  if (!functionId) {
    throw new Error(
      'LiveKit Token Function ID is missing from Appwrite configuration.'
    );
  }

  const execution = await functions.createExecution(
    functionId,
    JSON.stringify({
      liveClassId: params.liveClassId,
      participantName: params.participantName,
    }),
    false,
    '/',
    ExecutionMethod.POST
  );

  let payload: Partial<LiveKitTokenResponse> & {
    error?: string;
    details?: string;
  } = {};

  try {
    payload = execution.responseBody
      ? JSON.parse(execution.responseBody)
      : {};
  } catch {
    throw new Error(
      `Invalid Function response. HTTP status: ${execution.responseStatusCode}`
    );
  }

  if (
    execution.responseStatusCode < 200 ||
    execution.responseStatusCode >= 300
  ) {
    throw new Error(
      payload.details ||
        payload.error ||
        `LiveKit Function failed with status ${execution.responseStatusCode}.`
    );
  }

  if (!payload.token || !payload.roomName) {
    throw new Error(
      payload.error ||
        'The LiveKit Function returned an incomplete response.'
    );
  }

  if (payload.canPublish !== true) {
    throw new Error(
      'Your LiveKit token does not have microphone publishing permission.'
    );
  }

  return payload as LiveKitTokenResponse;
}
