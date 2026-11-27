export interface AttendanceEntry {
  id: string;
  date: string;
  status: "present" | "absent" | "hold";
  note: string;
}

export interface HoldRequest {
  id: string;
  classDate: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  requestedAt: string;
}

export interface CertificateRequest {
  id: string;
  requestedAt: string;
  status: "pending" | "approved";
}

export interface Student {
  id: string;
  name: string;
  phone: string;
  pin: string;
  course: "더박스 스터디" | "더박스 아카데미";
  plan: 8 | 16 | 24;
  remaining: number;
  months: 1 | 2;
  startDate: string;
  expiryDate: string;
  memo: string;
  classDays: number[];
  lastAutoDeductedDate: string;
  holdsUsed: number;
  sentAlerts: Record<string, boolean>;
  holdRequests: HoldRequest[];
  certificateRequests: CertificateRequest[];
  attendanceLog: AttendanceEntry[];
}

export interface Session {
  title: string;
  desc: string;
  pdf: string;
  words: [string, string][];
  phrases: [string, string][];
}

export interface Event {
  title: string;
  desc: string;
  date: string;
  imageUrl?: string;
}

export interface WeeklyTopic {
  sessions: Session[];
  event: Event;
}

export interface Notice {
  id: string;
  title: string;
  content: string;
  pinned: boolean;
  createdAt: string;
}

export interface AppState {
  students: Student[];
  weeklyTopic: WeeklyTopic;
}
