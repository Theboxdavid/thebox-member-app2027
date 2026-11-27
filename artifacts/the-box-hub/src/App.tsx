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
import { WeeklyTopic, Notice } from "@/types";
import {GalleryPhoto} from "@/lib/storage";
import {DEFAULT_TOPIC} from "@/data/defaults";
import {SharedContent,readSharedContent,writeSharedContent,uploadSharedPhoto,removeSharedPhoto} from "@/lib/content-api";
import LegacyContentImport from "@/components/LegacyContentImport";
import ScreenErrorBoundary from "@/components/ScreenErrorBoundary";
import { Menu, Home, User, Megaphone, Puzzle, HelpCircle, BookOpen, RefreshCw, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

function App() {
  const activeRole=useRef<string|null>(null);
  const [currentView, setCurrentView] = useState<ViewType>("dashboard");
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [topic, setTopicState] = useState<WeeklyTopic | null>(null);
  const [gallery, setGalleryState] = useState<GalleryPhoto[]>([]);
  const [notices, setNoticesState] = useState<Notice[]>([]);

  const [shared,setShared]=useState<SharedContent|null>(null);
  const [contentError,setContentError]=useState("");
  const contentSequence=useRef(0);
  async function refreshContent(){
    const sequence=++contentSequence.current;
    try{const next=await readSharedContent();if(sequence!==contentSequence.current)return;setShared(next);setTopicState(next.topic);setNoticesState(next.notices);setGalleryState(next.gallery);setContentError("");}
    catch(e){if(sequence!==contentSequence.current)return;setContentError(e instanceof Error?e.message:"공유 내용을 불러오지 못했습니다.");setTopicState(old=>old||DEFAULT_TOPIC);throw e;}
  }
  useEffect(() => {
    adminFetch("/api/admin/me").then(r=>{if(r.ok&&activeRole.current===null)setIsAdminLoggedIn(true);}).catch(()=>{});
    void refreshContent().catch(()=>{});
    const timer=window.setInterval(()=>{if(!document.hidden)void refreshContent().catch(()=>{});},60000);
    const focus=()=>{void refreshContent().catch(()=>{});};window.addEventListener('focus',focus);
    const visibility=()=>{if(!document.hidden)focus();};document.addEventListener('visibilitychange',visibility);
    return ()=>{++contentSequence.current;clearInterval(timer);window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',visibility);};
  }, []);

  const teacherAuthenticated = () => {
    activeRole.current='teacher';
    adminFetch('/api/admin/logout',{method:'POST'}).catch(()=>{});saveAdminSession(null);setIsAdminLoggedIn(false);
    studentFetch('/api/student/logout',{method:'POST'}).catch(()=>{});saveStudentSession(null);
    setCurrentView('student');
  };
  const setTopic = async(value:WeeklyTopic,revision:number|null)=>{
    if(!shared)throw new Error("공유 내용을 먼저 불러와주세요.");++contentSequence.current;
    try{const saved=await writeSharedContent('topic',value,revision);++contentSequence.current;setTopicState(saved.value);setShared(old=>old?{...old,topic:saved.value,topicRevision:saved.revision}:old);return saved.revision as number;}
    catch(e){void refreshContent().catch(()=>{});throw e;}
  };
  const setNotices=async(value:Notice[])=>{
    if(!shared)throw new Error("공유 내용을 먼저 불러와주세요.");++contentSequence.current;
    try{const saved=await writeSharedContent('notices',value,shared.noticesRevision);++contentSequence.current;setNoticesState(saved.value);setShared(old=>old?{...old,notices:saved.value,noticesRevision:saved.revision}:old);}
    catch(e){void refreshContent().catch(()=>{});throw e;}
  };
  const addGalleryPhoto=async(photo:GalleryPhoto)=>{
    const result=await uploadSharedPhoto(photo);++contentSequence.current;
    setGalleryState(old=>[result.photo,...old.filter(p=>p.id!==result.photo.id)]);
  };
  const deleteGalleryPhoto=async(id:string)=>{
    await removeSharedPhoto(id);++contentSequence.current;setGalleryState(old=>old.filter(p=>p.id!==id));
  };

  if(!topic)return <div className="min-h-screen flex items-center justify-center gap-3 text-muted-foreground" role="status"><RefreshCw className="h-5 w-5 animate-spin" aria-hidden="true" />공유 내용을 불러오는 중…</div>;

  const adminViews: ViewType[] = ["today", "admin", "topic", "requests"];
  if (!isAdminLoggedIn && adminViews.includes(currentView)) {
    setCurrentView("dashboard");
  }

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
          {contentError&&<div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 flex flex-wrap items-center justify-between gap-3" role="alert"><span className="flex items-center gap-2"><AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />{contentError}</span><button className="font-semibold underline" onClick={()=>{void refreshContent().catch(()=>{});}}>다시 불러오기</button></div>}
          {isAdminLoggedIn&&shared&&<ScreenErrorBoundary resetKey="legacy-import"><LegacyContentImport shared={shared} onRefresh={refreshContent} /></ScreenErrorBoundary>}
          <ScreenErrorBoundary resetKey={currentView} onHome={()=>setCurrentView("dashboard")}>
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
              topic={topic}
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
            <TopicAdmin topic={topic} revision={shared?.topicRevision??null} setTopic={setTopic} />
          )}
          </ScreenErrorBoundary>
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
