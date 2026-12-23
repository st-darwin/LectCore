import { LayoutDashboard, BookOpen, Users, FileText, ShieldAlert, Settings, Megaphone, Activity, MessagesSquare, Settings2Icon, GraduationCap, ChartAreaIcon, BellOff, Layers, TimerIcon, Calendar1Icon, FileQuestion, Radio } from 'lucide-react';

// nav items for the lecturer
export const LecturerNavItems = [
  {
    label: 'Dashboard',
    path: '/lecturer',
    icon: LayoutDashboard,
  },
  {
    label: 'Courses',
    path: '/lecturer/courses',
    icon: BookOpen,
  },
  {
    label: 'My Students',
    path: '/lecturer/students',
    icon: Users,
  },
  {
    label: 'CBT Manager',
    path: '/lecturer/cbt',
    icon: FileQuestion,
  },
  {
    label : "Start a class",
    path: '/lecturer/live-class',
    icon: Radio,
  },
  {
    label: 'Flashcards',
    path: '/lecturer/flashcards',
    icon: Layers,
  },
  {
    label: 'Timetable',
    path: '/lecturer/timetable',
    icon: Calendar1Icon,
  },
  {
    label: 'Announcements',
    path: '/lecturer/announcements',
    icon: Megaphone,
  },
  {
    label: 'Assignments',
    path: '/lecturer/assignments',
    icon: FileText,
  },
  {
    label: "Chat",
    path: "/lecturer/chat",
    icon: MessagesSquare
  },
  {
    label: "View Analysis",
    path: "/lecturer/analysis",
    icon: ChartAreaIcon
  },
  {
    label: "Settings",
    path: "/lecturer/settings",
    icon: Settings2Icon
  }
];

export const StudentNavItems = [
  {
    label: 'Dashboard',
    path: '/student',
    icon: LayoutDashboard,
  },
  {
    label: 'Courses',
    path: '/student/courses',
    icon: BookOpen,
  },
  {
    label: 'CBT Portal',
    path: '/student/cbt',
    icon: FileQuestion,
  },
  {
    label: 'Join a live Class',
    path: '/student/live-class',
    icon: Radio,
  },
  {
    label: 'Flashcards',
    path: '/student/flashcards',
    icon: Layers,
  },
  {
    label: "Timetables",
    path: "/student/timetable",
    icon: Calendar1Icon
  },
  {
    label: "Pomodoro Timer",
    path: "/student/pomodoro-timer",
    icon: TimerIcon
  },
  {
    label: 'Assignments',
    path: '/student/assignments',
    icon: FileText,
  },
  {
    label: 'Announcements',
    path: '/student/announcements',
    icon: Megaphone,
  },
  {
    label: "Real time Sync",
    path: "/student/real-time-sync",
    icon: Activity
  },
  {
    label: "Chat",
    path: "/student/chat",
    icon: MessagesSquare
  },
  {
    label: "Grades",
    path: "/student/grades",
    icon: GraduationCap,
  },
  {
    label: "Notifications",
    path: "/student/notifications",
    icon: BellOff,
  },
  {
    label: "Settings",
    path: "/student/settings",
    icon: Settings2Icon
  }
];

export const ComStudentNavItems = [
  {
    label: 'Dashboard',
    path: '/community_student',
    icon: LayoutDashboard,
  },
  {
    label: 'Courses',
    path: '/community_student/courses',
    icon: BookOpen,
  },
  {
    label: 'CBT Portal',
    path: '/community_student/cbt',
    icon: FileQuestion,
  },
   {
    label: 'Join a live Class',
    path: '/community_student/live-class',
    icon: Radio,
  },
  {
    label: 'Flashcards',
    path: '/community_student/flashcards',
    icon: Layers,
  },
  {
    label: "Timetables",
    path: "/community_student/timetable",
    icon: Calendar1Icon
  },
  {
    label: "Pomodoro Timer",
    path: "/community_student/pomodoro-timer",
    icon: TimerIcon
  },
  {
    label: 'Assignments',
    path: '/community_student/assignments',
    icon: FileText,
  },
  {
    label: 'Announcements',
    path: '/community_student/announcements',
    icon: Megaphone,
  },
  {
    label: "Real time Sync",
    path: "/community_student/real-time-sync",
    icon: Activity
  },
  {
    label: "Chat",
    path: "/community_student/chat",
    icon: MessagesSquare
  },
  {
    label: "Grades",
    path: "/community_student/grades",
    icon: GraduationCap,
  },
  {
    label: "Notifications",
    path: "/community_student/notifications",
    icon: BellOff,
  },
  {
    label: "Settings",
    path: "/community_student/settings",
    icon: Settings2Icon
  }

]

export const AdminNavItems = [
  {
    label: 'Dashboard',
    path: '/admin',
    icon: LayoutDashboard,
  },
  {
    label: 'User Management',
    path: '/admin/users',
    icon: Users,
  },
  {
    label: 'All Courses',
    path: '/admin/courses',
    icon: BookOpen,
  },
  {
    label: 'Announcements',
    path: '/admin/announcements',
    icon: Megaphone,
  },
  {
    label: 'System Logs',
    path: '/admin/logs',
    icon: ShieldAlert,
  },
  {
    label: 'Settings',
    path: '/admin/settings',
    icon: Settings,
  },
  {
    label: "Chat",
    path: "/admin/chat",
    icon: MessagesSquare
  },
  {
    label: "Profile Settings",
    path: "/admin/profile",
    icon: Settings2Icon
  }
];
export const ComTutorNavItems = [
    {
    label: 'Dashboard',
    path: '/community_tutor',
    icon: LayoutDashboard,
  },
  {
    label: 'Courses',
    path: '/community_tutor/courses',
    icon: BookOpen,
  },
  {
    label: 'My Students',
    path: '/community_tutor/students',
    icon: Users,
  },
    {
    label: 'CBT Manager',
    path: '/community_tutor/cbt',
    icon: FileQuestion,
  },
   {
    label: 'Start a Class',
    path: '/community_tutor/live-class',
    icon: Radio,
  },
    {
    label: 'Flashcards',
    path: '/community_tutor/flashcards',
    icon: Layers,
  },
    {
    label: 'Timetable',
    path: '/community_tutor/timetable',
    icon: Calendar1Icon,
  },
    {
    label: 'Announcements',
    path: '/community_tutor/announcements',
    icon: Megaphone,
  },
    {
    label: 'Assignments',
    path: '/community_tutor/assignments',
    icon: FileText,
  },
  {
    label: "Chat",
    path: '/community_tutor/chat',
    icon: MessagesSquare,
  },
  {
    label: "View Analysis",
    path: '/community_tutor/analysis',
    icon: ChartAreaIcon,
  },
  {
    label: "Settings",
    path: '/community_tutor/settings',
    icon: Settings2Icon,
  },
]