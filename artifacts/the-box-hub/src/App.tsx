import React, { useState, useEffect, useRef } from "react";
import Sidebar, { ViewType } from "@/components/Sidebar";
import Dashboard from "@/views/Dashboard";
import StudentView from "@/views/StudentView";
import LearningTools from "@/views/LearningTools";
import AttendanceBoard from "@/views/AttendanceBoard";
import {teacherFetch,saveTeacherSession} from "@/lib/teacher-api";
import {studentFetch,saveStudentSession} from "@/lib/student-api";
import AdminDashboard from "@/views/AdminDashboard";
import TopicAdmin from "@/views/TopicAdmin";
import MemberAdmin from "@/views/MemberAdmin";
import {adminFetch,saveAdminSession} from "@/lib/admin-api";
import NoticeBoard from "@/views/NoticeBoard";
import ClubActivities from "@/views/ClubActivities";
import FAQ from "@/views/FAQ";
import { Student, WeeklyTopic, Notice } from "@/types";
import {
  loadStudents, saveStudents,
  loadTopic, saveTopic,
  loadGallery, saveGallery, GalleryPhoto,
  loadNotices, saveNotices,
} from "@/lib/storage";
import { Menu, Home, User, Megaphone, Puzzle, HelpCircle, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

function App() {
  const activeRole=useRef<string|null>(null);
  const [currentView, setCurrentView] = useState<ViewType>("dashboard");
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [students, setStudentsState] = useState<Student[]>([]);
  const [topic, setTopicState] = useState<WeeklyTopic | null>(null);
  const [gallery, setGalleryState] = useState<GalleryPhoto[]>([]);
  const [notices, setNoticesState] = useState<Notice[]>([]);

  useEffect(() => {
    adminFetch("/api/admin/me").then(r=>{if(r.ok&&activeRole.current===null)setIsAdminLoggedIn(true);}).catch(()=>{});
    setStudentsState(loadStudents());
    setTopicState(loadTopic());
    setGalleryState(loadGallery());
    setNoticesState(loadNotices());
  }, []);

  const teacherAuthenticated = () => {
    activeRole.current='teacher';
    adminFetch('/api/admin/logout',{method:'POST'}).catch(()=>{});saveAdminSession(null);setIsAdminLoggedIn(false);
    studentFetch('/api/student/logout',{method:'POST'}).catch(()=>{});saveStudentSession(null);
    setCurrentView('student');
  };
  const setStudents = (s: Student[]) => { setStudentsState(s); saveStudents(s); };
  const setTopic    = (t: WeeklyTopic) => { setTopicState(t); saveTopic(t); };
  const setNotices  = (n: Notice[]) => { setNoticesState(n); saveNotices(n); };

  const addGalleryPhoto = (photo: GalleryPhoto) => {
    const updated = [photo, ...gallery];
    setGalleryState(updated); saveGallery(updated);
  };
  const deleteGalleryPhoto = (id: string) => {
    const updated = gallery.filter(p => p.id !== id);
    setGalleryState(updated); saveGallery(updated);
  };

  if (!topic) return null;

  const adminViews: ViewType[] = ["today", "admin", "topic", "requests"];
  if (!isAdminLoggedIn && adminViews.includes(currentView)) {
    setCurrentView("dashboard");
  }

  const pendingRequests = students.reduce((acc, s) => {
    const holds = s.holdRequests.filter(r => r.status === "pending").length;
    const certs = s.certificateRequests.filter(r => r.status === "pending").length;
    return acc + holds + certs;
  }, 0);

  const bottomNavItems = [
    { id: "dashboard" as ViewType, label: "홈",     icon: Home     },
    { id: "student"   as ViewType, label: "수강권",  icon: User     },
    { id: "learning" as ViewType, label: "학습", icon: BookOpen },
    { id: "notices"   as ViewType, label: "공지",    icon: Megaphone },
    { id: "clubs"     as ViewType, label: "클럽",    icon: Puzzle   },
    { id: "faq"       as ViewType, label: "FAQ",     icon: HelpCircle },
  ];

  return (
    <div className="flex min-h-screen bg-gray-50/50">
      <Sidebar
        currentView={currentView}
        setCurrentView={setCurrentView}
        isAdminLoggedIn={isAdminLoggedIn}
        setIsAdminLoggedIn={value=>{if(!value){adminFetch("/api/admin/logout",{method:"POST"}).catch(()=>{});saveAdminSession(null);}setIsAdminLoggedIn(value);}}
        pendingRequests={pendingRequests}
        mobileOpen={mobileMenuOpen}
        onMobileClose={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col min-h-screen md:block">
        {/* Mobile top header */}
        <header className="md:hidden sticky top-0 z-40 flex items-center justify-between bg-white border-b border-border px-4 h-14 flex-shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 border-2 border-red-600 flex items-center justify-center rounded">
              <span className="text-red-600 font-black text-[10px] tracking-tighter leading-none">BOX</span>
            </div>
            <span className="text-sm font-semibold text-foreground">더박스 영어 허브</span>
          </div>
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 rounded-md text-muted-foreground hover:bg-muted"
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>

        {/* Main content */}
        <main className="flex-1 min-w-0 p-4 md:p-8 overflow-y-auto pb-24 md:pb-8">
          {currentView === "dashboard" && (
            <Dashboard
              topic={topic}
              gallery={gallery}
              isAdmin={isAdminLoggedIn}
              onAddPhoto={addGalleryPhoto}
              onDeletePhoto={deleteGalleryPhoto}
            />
          )}
          {currentView === "student" && (
            <StudentView
              students={students}
              topic={topic}
              onUpdateStudent={s => setStudents(students.map(st => st.id === s.id ? s : st))}
              onAdminLogin={() => {activeRole.current='admin';teacherFetch('/api/teacher/logout',{method:'POST'}).catch(()=>{});saveTeacherSession(null);studentFetch('/api/student/logout',{method:'POST'}).catch(()=>{});saveStudentSession(null);setIsAdminLoggedIn(true);setCurrentView('admin');}}
              onTeacherLogin={teacherAuthenticated}
              onStudentLogin={()=>{activeRole.current='student';adminFetch('/api/admin/logout',{method:'POST'}).catch(()=>{});saveAdminSession(null);setIsAdminLoggedIn(false);teacherFetch('/api/teacher/logout',{method:'POST'}).catch(()=>{});saveTeacherSession(null);}}
            />
          )}
          {currentView === "learning" && <LearningTools />}
          {currentView === "notices" && (
            <NoticeBoard notices={notices} setNotices={setNotices} isAdmin={isAdminLoggedIn} />
          )}
          {currentView === "clubs" && (
            <ClubActivities />
          )}
          {currentView === "faq" && (
            <FAQ isAdmin={isAdminLoggedIn} />
          )}
          {currentView === "today" && isAdminLoggedIn && (
            <AttendanceBoard admin />
          )}
          {currentView === "requests" && isAdminLoggedIn && (
            <MemberAdmin initialTab="holds" />
          )}
          {currentView === "admin" && isAdminLoggedIn && (
            <MemberAdmin />
          )}
          {currentView === "topic" && isAdminLoggedIn && (
            <TopicAdmin topic={topic} setTopic={setTopic} />
          )}
        </main>

        {/* Mobile bottom nav */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-border flex">
          {bottomNavItems.map(item => (
            <button
              key={item.id}
              onClick={() => setCurrentView(item.id)}
              className={cn(
                "flex-1 flex flex-col items-center justify-center py-2 gap-0.5 text-sm font-medium transition-colors",
                currentView === item.id
                  ? "text-primary"
                  : "text-muted-foreground"
              )}
            >
              <item.icon className={cn("h-5 w-5", currentView === item.id ? "text-primary" : "text-muted-foreground")} />
              {item.label}
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}

export default App;
