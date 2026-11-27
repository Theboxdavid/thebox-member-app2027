import * as React from "react";
import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { LayoutDashboard, CalendarCheck, Megaphone } from "lucide-react";

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();

  const navigation = [
    { name: "대시보드", href: "/", icon: LayoutDashboard },
    { name: "출석·수강권", href: "/attendance", icon: CalendarCheck },
    { name: "공지사항", href: "/announcements", icon: Megaphone },
  ];

  return (
    <div className="flex min-h-screen bg-white">
      {/* Desktop Sidebar */}
      <aside className="w-[190px] flex-shrink-0 flex flex-col border-r border-gray-100 bg-white min-h-screen">
        {/* Logo */}
        <div className="px-4 pt-5 pb-6">
          <div className="flex items-center gap-1">
            <div className="w-8 h-8 rounded border-2 border-red-600 flex items-center justify-center">
              <span className="text-red-600 font-black text-xs leading-none tracking-tighter">BOX</span>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-2 space-y-0.5">
          {navigation.map((item) => {
            const isActive = location === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  "flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm font-medium transition-colors w-full",
                  isActive
                    ? "bg-red-600 text-white"
                    : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                )}
                data-testid={`link-nav-${item.href.replace("/", "") || "dashboard"}`}
              >
                <Icon className="h-4 w-4 flex-shrink-0" />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-h-screen bg-gray-50">
        {children}
      </main>
    </div>
  );
}
