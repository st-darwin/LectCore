import { createBrowserRouter, RouterProvider, createRoutesFromElements, Route, Navigate } from "react-router-dom";
import Login from "./Sections/Root/Login";
import Signup from "./Sections/Root/SiginUp";
import LecturerLayout, { Loader as lecturerLoader } from "./Sections/Lecturer/LecturerLayout";
import AdminLayout, { Loader as adminLoader } from "./Sections/Admin/AdminLayout";
import StudentLayout, { Loader as studentLoader } from "./Sections/Student/StudentLayout";
import LecturerDashboard, { Loader as DashbaordLoader } from "./Sections/Lecturer/LecturerDashboard";
import StudyNotes from "./Sections/Student/StudyNotes";
import CreateCourse from "./Sections/Lecturer/CreateCourse";
import CourseView from "./Sections/Lecturer/CourseView";
import CourseDetail from "./Sections/Lecturer/CourseDetail";
import MyStudents from "./Sections/Lecturer/MyStudents";
import AssignmentView from "./Sections/Lecturer/AssignmentView";
import CourseEdit from "./Sections/Lecturer/CourseEdit";
import Announcements , {Loader as AnnouncementLoader} from "./Sections/Lecturer/Announcements";
import StudentDashboard from "./Sections/Student/StudentDashboard";
import StudentCourseView from "./Sections/Student/StudentCourseView";
import StudentCourseBrowse from "./Sections/Student/StudentCourseBrowse";
import StudentCourseDetail from "./Sections/Student/StudentCourseDetail";
import StudentAnnouncement from "./Sections/Student/StudentAnnouncement";
import CreateAssignment from "./Sections/Lecturer/CreateAssignment";
import SubmissionsView from "./Sections/Lecturer/SubmissionView";
import StudentAssignmentsView from "./Sections/Student/StudentAssignmentsView";
import StudentAssignmentSubmit from "./Sections/Student/StudentAssignmentSubmit";
import AdminDashboard from "./Sections/Admin/AdminDashboard";
import UsersView from "./Sections/Admin/UsersView";
import CreateUser from "./Sections/Admin/CreateNewUser";
import AdminCourseView from "./Sections/Admin/AdminCourseView";
import EditUser from "./Sections/Admin/EditUser";
import ViewCourseMaterials from "./Sections/Admin/ViewCourseMaterials";
import UploadNewMaterial , {Loader as UploadLoader} from "./Sections/Admin/UploadNewMaterial";
import CreateNewCourse from "./Sections/Admin/CreateNewCourse";
import ViewAllMaterials from "./Sections/Admin/ViewAllMaterials";
import ViewEnrollments from "./Sections/Admin/ViewEnrollments";
import ViewAnnouncement from "./Sections/Admin/ViewAnnouncement";
import ViewAssignments from "./Sections/Admin/ViewAssignments";
import SysLog from "./Sections/Admin/SysLog";
import Settings from "./Sections/Admin/Settings";
import Log from "./Sections/Student/Log"
import Chat from "./Sections/Student/Chat";
import StudentSettings from "./Sections/Student/Settings";
import ViewGrades from "./Sections/Student/ViewGrades";
import ViewAnalytics from "./Sections/Lecturer/ViewAnalytics";
import NotifcationView from "./Sections/Student/NotifcationView";
import Flashcards from "./Sections/Lecturer/Flashcards";
import PomodoroTimer from "./Sections/Student/PomodoroTimer";
import CourseDiscussions from "./Sections/Student/CourseDiscussion";
import LecturerCourseDiscussions from "./Sections/Lecturer/LecturerCourseDiscussions";
import StudentTimetable from "./Sections/Student/StudentTimetable";
import LecturerTimetable from "./Sections/Lecturer/LecturerTimetable";
import LecturerCBTManager from "./Sections/Lecturer/LecturerCBTManager";
import StudentCBT from "./Sections/Student/StudentCBT";
import ComTutorDashboard , {Loader as ComTutorDashboardLoader } from "./Sections/ComTutor/ComTutorDashboard";
import ComTutorLayout , {Loader as ComTutorLoader} from "./Sections/ComTutor/ComTutorLayout";
import ComTutorCourseView from "./Sections/ComTutor/ComTutorCourseView";
import ComTutorCreateCourse from "./Sections/ComTutor/ComTutorCreateCourse";
import ComTutorCourseDetail from "./Sections/ComTutor/ComTutorCourseDetail";
import ComTutorAssignmentView from "./Sections/ComTutor/ComTutorAssignmentView";
import ComTutorCreateAssignment from "./Sections/ComTutor/ComTutorCreateAssignment";
import ComTutorSubmissionView from "./Sections/ComTutor/ComTutorSubmissionView";
import ComTutorEditCourse from "./Sections/ComTutor/ComTutorEditCourse";
import ComTutorAnnouncement , {Loader as ComTutorAnnouncementLoader} from "./Sections/ComTutor/ComTutorAnnouncement"
import ComTutorStudents from "./Sections/ComTutor/ComTutorMyStudents";
import ComTutorCbtManager from "./Sections/ComTutor/ComTutorCbtManager";
import ComStudentLayout , {Loader as ComStudentLoader} from "./Sections/ComStudent/ComStudentLayout";
import ComTutorCourseDiscussions from "./Sections/ComTutor/ComTutorCourseDiscussions";
import ComStudentDashboard from "./Sections/ComStudent/ComStudentDashboard";
import ComStudentCourseView from "./Sections/ComStudent/ComStudentCourseView";
import ComStudentCourseBrowse from "./Sections/ComStudent/ComStudentCourseBrowse";
import ComStudentCourseDetail from "./Sections/ComStudent/ComStudentCourseDetail";
import ComStudentAnnouncement from "./Sections/ComStudent/ComStudentAnnoucement";
import ComStudentAssignmentView from "./Sections/ComStudent/ComStudentAssignmentsView";
import ComStudentAssignmentSubmit from "./Sections/ComStudent/ComStudentAssignmentSubmit";
import ComStudentCBT from "./Sections/ComStudent/ComStudentCBT";
import LecturerLiveClassSection from "./Components/LecturerLiveClassSection";
import StudentLiveClassBanner from "./Components/StudentLiveClassBanner";

const router = createBrowserRouter(
  createRoutesFromElements(
    <>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/sign-up" element={<Signup />} />

      {/* Admin Routes */}
      <Route path="/admin" element={<AdminLayout />} loader={adminLoader}>
        <Route index element={<AdminDashboard />} />
        <Route path="users" element={<UsersView />} />
        <Route path="users/edit/:id" element={<EditUser />} />
        <Route path="users/new" element={<CreateUser />} />
        <Route path="courses" element={<AdminCourseView />} />
        <Route path="courses/:courseId/materials" element={<ViewCourseMaterials/>} />
        <Route path="courses/:courseId/materials/new" element={<UploadNewMaterial/>} loader={UploadLoader}/>
        <Route path="courses/new" element={<CreateNewCourse/>} />
        <Route path="materials" element={<ViewAllMaterials/>}/>
        <Route path="enrollments" element={<ViewEnrollments/>} />
        <Route path="announcements" element={<ViewAnnouncement/>}/> 
        <Route path="assignments" element={<ViewAssignments/>} />
        <Route path="logs" element={<SysLog/>} />
        <Route path="settings" element={<Settings/>} />
        <Route path="chat" element={<Chat/>} />
        <Route path="profile" element={<StudentSettings/>} />
      </Route>

      {/* Lecturer Routes */}
      <Route path="/lecturer" element={<LecturerLayout />} loader={lecturerLoader}>
        <Route index element={<LecturerDashboard />} loader={DashbaordLoader} />
        <Route path="courses" element={<CourseView />} />
        <Route path="course/create" element={<CreateCourse />} />
        <Route path="courses/:id" element={<CourseDetail />} />

        <Route path="courses/edit/:id" element={<CourseEdit />} />
       <Route path="courses/:courseId/discussions" element={<LecturerCourseDiscussions />} />
        <Route path="students" element={<MyStudents />} />
        <Route path="announcements" element={<Announcements />} loader={AnnouncementLoader} />
        <Route path="assignments" element={<AssignmentView />} />
        <Route path="assignments/create" element={<CreateAssignment />} />
        <Route path="submissions/:assignmentId" element={<SubmissionsView />} />
        <Route path="chat" element={<Chat/>} />
        <Route path="settings" element={<StudentSettings/>} />
        <Route path="analysis" element={<ViewAnalytics/>}/>
        <Route path="flashcards" element={<Flashcards/>} />
        <Route path="timetable" element={<LecturerTimetable />} />
        <Route path="cbt" element={<LecturerCBTManager />} />
        <Route path="live-class" element={<LecturerLiveClassSection />} />
        

      </Route>

      {/* Student Routes */}
      <Route path="/student" element={<StudentLayout />} loader={studentLoader}>
         <Route index element={<StudentDashboard />} />
         <Route path="courses" element={<StudentCourseView/>} />
         <Route path="courses/browse" element={<StudentCourseBrowse/>} />
         <Route path="courses/:courseId" element={<StudentCourseDetail/>} />
         <Route path="announcements" element={<StudentAnnouncement/>} />
         <Route path="assignments" element={<StudentAssignmentsView/>} />
         <Route path="assignment/:assignmentId" element={<StudentAssignmentSubmit/>} />
         <Route path="real-time-sync" element={<Log/>} />
         <Route path="chat" element={<Chat/>} />
         <Route path="settings" element={<StudentSettings/>} />
         <Route path="grades" element={<ViewGrades/>} />
         <Route path="notifications" element={<NotifcationView />} />
         <Route path="flashcards" element={<Flashcards/>} />
         <Route path="pomodoro-timer" element={<PomodoroTimer/>} />
         <Route path="timetable" element={<StudentTimetable />} />
         <Route path="notes/:courseId" element={<StudyNotes />} />
         <Route path="cbt" element={<StudentCBT />} />
         <Route path="courses/:courseId/discussions" element={<CourseDiscussions />} />
         <Route path="live-class" element={<StudentLiveClassBanner/>} />
       
      </Route>

        {/* Community Tutor Routes */}
      <Route  path="/community_tutor" element={<ComTutorLayout />} loader={ComTutorLoader}>
        <Route index element={<ComTutorDashboard/>} loader={ComTutorDashboardLoader} />
         <Route path="courses" element={<ComTutorCourseView />} />
         <Route path="courses/:courseId/discussions" element={<ComTutorCourseDiscussions />} />
         <Route path="courses/:courseId/discussions"  />
          <Route path="courses/create" element={<ComTutorCreateCourse />} />
           <Route path="courses/edit/:id" element={<ComTutorEditCourse />} />
          <Route path="courses/:id" element={<ComTutorCourseDetail />} />
         <Route path= "assignments" element={<ComTutorAssignmentView/>} />
          <Route path= "assignments/create" element={<ComTutorCreateAssignment/>} />
           <Route path= "announcements" element={<ComTutorAnnouncement/>} loader={ComTutorAnnouncementLoader} />
           <Route path="flashcards" element={<Flashcards/>} />
            <Route path="timetable" element={<LecturerTimetable />} />
             <Route path="analysis" element={<ViewAnalytics/>}/>
             <Route path="chat" element={<Chat/>} />

             <Route path="settings" element={<StudentSettings/>} />
             <Route path="students" element={<ComTutorStudents />} />
             <Route path="cbt" element={<ComTutorCbtManager/>} />
             <Route path="live-class" element={<LecturerLiveClassSection />} />


          <Route  path= "submissions/:assignmentId" element={<ComTutorSubmissionView />} />  
      </Route>

      {/* community student routes  */}
      <Route path= "/community_student" element={<ComStudentLayout/>} loader={ComStudentLoader}   >
         <Route index  element= {<ComStudentDashboard/>}/>
         <Route path="courses" element={<ComStudentCourseView/>} />
         <Route  path="courses/browse" element={<ComStudentCourseBrowse/>} />
         <Route path="courses/:courseId" element={<ComStudentCourseDetail/>} />
         <Route path="announcements" element={<ComStudentAnnouncement/>} />
         <Route path="flashcards" element={<Flashcards/>} />
         <Route path="timetable" element={<StudentTimetable />} />
         <Route path="chat" element={<Chat/>} />
         <Route path="settings" element={<StudentSettings/>} />
         <Route path="assignments" element={<ComStudentAssignmentView/>} />
         <Route path="assignment/:assignmentId" element={<ComStudentAssignmentSubmit/>} />
         <Route path="notifications" element={<NotifcationView />} />
         <Route path="pomodoro-timer" element={<PomodoroTimer/>} />
         <Route path="courses/:courseId/discussions" element={<CourseDiscussions />} />
         <Route path="notes/:courseId" element={<StudyNotes />} />
         <Route path="cbt" element={<ComStudentCBT />} />
          <Route path="real-time-sync" element={<Log/>} />
          <Route path="grades" element={<ViewGrades/>} />
          <Route path="live-class" element={<StudentLiveClassBanner/>} />


        
      </Route>
    </>
  ),
  {
   
  }
);

export default function App() {
  return <RouterProvider router={router} />;
}