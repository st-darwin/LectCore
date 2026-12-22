import { Client, Account, Databases, Storage, Functions  } from 'appwrite';


export const appwriteConfig = {

  endPoint : import.meta.env.VITE_APPWRITE_ENDPOINT,
  projectId : import.meta.env.VITE_APPWRITE_PROJECT_ID,
  userCollectionId : import.meta.env.VITE_APPWRITE_USER_COLLECTION_ID,
  databaseId : import.meta.env.VITE_APPWRITE_DATABASE_ID,
  courseId : import.meta.env.VITE_APPWRITE_COURSES_COLLECTION_ID,
  courseMaterialsId : import.meta.env.VITE_APPWRITE_COURSE_MATERIALS_COLLECTION_ID,
  storageId : import.meta.env.VITE_APPWRITE_STORAGE_BUCKET_ID,
  announcementsId : import.meta.env.VITE_APPWRITE_ANNOUNCEMENTS_COLLECTION_ID,
  enrollmentsId : import.meta.env.VITE_APPWRITE_ENROLLMENTS_COLLECTION_ID,
  assignmentId: import.meta.env.VITE_APPWRITE_ASSIGNMENTS_COLLECTION_ID,
  submissionsId: import.meta.env.VITE_APPWRITE_SUBMISSIONS_COLLECTION_ID,
  notificationsId: import.meta.env.VITE_APPWRITE_NOTIFICATION_COLLECTION_ID,
  threadsId : import.meta.env.VITE_APPWRITE_THREADS_COLLECTION_ID,
  messagesId : import.meta.env.VITE_APPWRITE_MESSAGES_COLLECTION_ID,
  flashcardDecksId:import.meta.env.VITE_APPWRITE_FLASHCARD_DECKS_ID,
  flashcardsId: import.meta.env.VITE_APPWRITE_FLASHCARD_ID,
  studySessionsId: import.meta.env.VITE_APPWRITE_STUDY_SESSIONS_ID,
  quizzesId: import.meta.env.VITE_APPWRITE_QUIZZES_ID,
   studyNotesId: import.meta.env.VITE_APPWRITE_STUDYNOTES_ID,
  quizAttemptsId: import.meta.env.VITE_APPWRITE_QUIZ_ATTEMPT_ID,
  courseDiscussionsId: import.meta.env.VITE_APPWRITE_COURSE_DISCUSSIONS_ID,
  timetableId : import.meta.env.VITE_APPWRITE_TIMETABLE_ID,
  questionsId:import.meta.env.VITE_APPWRITE_QUESTIONS_ID,
  cbtTestId:import.meta.env.VITE_APPWRITE_CBT_TEST_ID,
  cbtResultId:import.meta.env.VITE_APPWRITE_CBT_RESULT_ID,
  liveClassesId:import.meta.env.VITE_APPWRITE_LIVE_CLASSES_ID,
  livekitTokenFunctionId:import.meta.env.VITE_APPWRITE_LIVEKIT_TOKEN_FUNCTION_ID,


  



}
export const client = new Client()
  .setEndpoint(appwriteConfig.endPoint)
  .setProject(appwriteConfig.projectId);

export const account = new Account(client);
export const databases = new Databases(client);
export const storage = new Storage(client);
export const functions = new Functions(client);