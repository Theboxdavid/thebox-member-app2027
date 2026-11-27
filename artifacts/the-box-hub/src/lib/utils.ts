import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { AttendanceEntry } from "../types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function calculateAttendanceRate(entries: AttendanceEntry[]) {
  const validEntries = entries.filter((e) => e.status !== "hold");
  if (validEntries.length === 0) return 0;
  const presentCount = validEntries.filter((e) => e.status === "present").length;
  return Math.round((presentCount / validEntries.length) * 100);
}

export function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit" });
}

export function getDayName(dayIndex: number) {
  const days = ["일", "월", "화", "수", "목", "금", "토"];
  return days[dayIndex];
}
