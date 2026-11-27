import React from "react";
import { LogOut, Home, User, CalendarCheck, Settings, Users, BookOpen, Megaphone, ClipboardList, Puzzle, HelpCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "../lib/utils";

export type ViewType = "dashboard" | "student" | "learning" | "notices" | "clubs" | "faq" | "today" | "admin" | "topic" | "requests";

interface SidebarProps {
  currentView: ViewType;
  setCurrentView: (view: ViewType) => void;
  isAdminLoggedIn: boolean;
  setIsAdminLoggedIn: (val: boolean) => void;
  pendingRequests?: number;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export default function Sidebar({ currentView, setCurrentView, isAdminLoggedIn, setIsAdminLoggedIn, pendingRequests = 0, mobileOpen = false, onMobileClose }: SidebarProps) {
  const handleLogout = () => {
    setIsAdminLoggedIn(false);
    setCurrentView("dashboard");
  };

  const handleNav = (view: ViewType) => {
    setCurrentView(view);
    onMobileClose?.();
  };

  const navItems = [
    { id: "dashboard" as ViewType,  label: "대시보드",      icon: Home,          adminOnly: false },
    { id: "student"   as ViewType,  label: "출석·수강권",   icon: User,          adminOnly: false },
    { id: "learning" as ViewType, label: "보카·영상학습", icon: BookOpen, adminOnly: false },
    { id: "notices"   as ViewType,  label: "공지사항",      icon: Megaphone,     adminOnly: false },
    { id: "clubs"     as ViewType,  label: "클럽 활동",     icon: Puzzle,        adminOnly: false },
    { id: "faq"       as ViewType,  label: "자주 묻는 질문", icon: HelpCircle,   adminOnly: false },
    { id: "today"     as ViewType,  label: "전체 출석부",   icon: CalendarCheck, adminOnly: true  },
    { id: "requests"  as ViewType,  label: "홀딩 관리",     icon: ClipboardList, adminOnly: true, badge: pendingRequests },
    { id: "admin"     as ViewType,  label: "회원 관리",     icon: Users,         adminOnly: true  },
    { id: "topic"     as ViewType,  label: "주제 관리",     icon: BookOpen,      adminOnly: true  },
  ];

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="p-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 border-2 border-red-600 flex items-center justify-center rounded">
            <span className="text-red-600 font-black text-xs tracking-tighter leading-none">BOX</span>
          </div>
        </div>
        {onMobileClose && (
          <button onClick={onMobileClose} className="md:hidden p-1 rounded-md text-muted-foreground hover:bg-muted">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <div className="flex-1 px-4 space-y-1 overflow-y-auto">
        {navItems.filter(item => !item.adminOnly || isAdminLoggedIn).map(item => (
          <button
            key={item.id}
            onClick={() => handleNav(item.id)}
            className={cn(
              "w-full flex items-center px-4 py-3 rounded-md text-sm font-medium transition-colors",
              currentView === item.id
                ? "bg-primary text-white"
                : "text-foreground hover:bg-muted"
            )}
            data-testid={`nav-${item.id}`}
          >
            <item.icon className={cn("mr-3 h-5 w-5 flex-shrink-0", currentView === item.id ? "text-white" : "text-muted-foreground")} />
            <span className="flex-1 text-left">{item.label}</span>
            {"badge" in item && item.badge != null && item.badge > 0 && (
              <span className={cn(
                "text-xs font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center",
                currentView === item.id ? "bg-white/25 text-white" : "bg-red-500 text-white"
              )}>
                {item.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {isAdminLoggedIn && (
        <div className="p-4 border-t border-border mt-auto">
          <div className="space-y-3">
            <div className="text-xs font-medium text-center text-muted-foreground flex items-center justify-center gap-2">
              <Settings className="h-3 w-3" /> 관리자 모드
            </div>
            <Button variant="outline" className="w-full" onClick={handleLogout} data-testid="button-admin-logout">
              <LogOut className="mr-2 h-4 w-4" /> 로그아웃
            </Button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <div className="hidden md:flex w-64 bg-white border-r border-border flex-col h-screen sticky top-0">
        {sidebarContent}
      </div>

      {/* Mobile drawer overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={onMobileClose}
          />
          <div className="absolute left-0 top-0 h-full w-72 bg-white shadow-xl flex flex-col animate-in slide-in-from-left duration-200">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
