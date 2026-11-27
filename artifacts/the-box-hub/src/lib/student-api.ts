const SESSION_KEY = "thebox-student-session-v1";
let inMemorySession: string | null = null;

export function saveStudentSession(token: string | null) {
  inMemorySession = token && /^[a-f0-9]{64}$/.test(token) ? token : null;
  try {
    if (inMemorySession) sessionStorage.setItem(SESSION_KEY, inMemorySession);
    else sessionStorage.removeItem(SESSION_KEY);
  } catch { /* An embedded preview may block browser storage. Keep the session in memory. */ }
}
function getStudentSession() {
  if (inMemorySession) return inMemorySession;
  try {
    const token = sessionStorage.getItem(SESSION_KEY);
    if (token && /^[a-f0-9]{64}$/.test(token)) inMemorySession = token;
  } catch { /* HttpOnly cookie authentication remains available when supported. */ }
  return inMemorySession;
}
export function studentFetch(path: string, init: RequestInit = {}) {
  if (!path.startsWith("/api/student/")) throw new Error("Invalid student API path");
  const headers = new Headers(init.headers);
  const token = getStudentSession();
  // Explicitly carry this tab's session when third-party cookies are unavailable.
  if (token) headers.set("X-Thebox-Session", token);
  return fetch(path, { ...init, headers, credentials: "same-origin", cache: "no-store" });
}
