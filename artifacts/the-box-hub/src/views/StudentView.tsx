import React, { useState, useEffect } from "react";
import { WeeklyTopic } from "../types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { LogOut, UserRound, BookOpen, PauseCircle, CalendarDays, Clock3, CreditCard, CheckCircle2, AlertCircle, History, Eye, EyeOff, FileText, ChevronDown, LoaderCircle } from "lucide-react";
import LearningShortcuts from "@/components/LearningShortcuts";
import StudentAttendanceHistory from "@/components/StudentAttendanceHistory";
import AttendanceBoard from "./AttendanceBoard";
import {Teacher,teacherFetch,teacherRequest,saveTeacherSession} from "@/lib/teacher-api";
import { saveAdminSession } from "@/lib/admin-api";
import { studentFetch, saveStudentSession } from "@/lib/student-api";

interface Props {
  topic: WeeklyTopic;
  onAdminLogin: () => void;
  onTeacherLogin: () => void;
  onStudentLogin: () => void;
}
interface MemberPass {
  id: string;
  passId: string;
  name: string;
  course: string;
  className: string | null;
  classDays: string | null;
  classTime: string;
  paidCount: number | null;
  remainingCount: number | null;
  purchaseMonths: number | null;
}
interface Holding {
  allowance: number | null;
  used: number;
  remaining: number | null;
  today: string;
  holds: { id: string; passId: string; classDate: string; requestedAt: string; reason: string; cancelledAt: string | null }[];
}

export default function StudentView({ topic, onAdminLogin, onTeacherLogin, onStudentLogin }: Props) {
  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [ownerSignInRequired, setOwnerSignInRequired] = useState(false);
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [member, setMember] = useState<MemberPass | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const [holding, setHolding] = useState<Holding | null>(null);
  const [holdDate, setHoldDate] = useState("");
  const [holdReason, setHoldReason] = useState("");
  const [holdBusy, setHoldBusy] = useState(false);
  const [holdError, setHoldError] = useState("");
  const [holdSuccess, setHoldSuccess] = useState("");
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const body = await teacherRequest("/api/teacher/me");
        if (alive) { setTeacher(body.teacher); onTeacherLogin(); }
        return;
      } catch {}
      const response = await studentFetch("/api/student/me", { cache: "no-store" });
      if (response.status === 401) saveStudentSession(null);
      if (response.ok) {
        const body = await response.json();
        if (alive) { setMember(body.student); setHolding(body.holding); onStudentLogin(); }
      }
    })().catch(() => {}).finally(() => { if (alive) setRestoring(false); });
    return () => { alive = false; };
  }, []);

  async function logout() {
    setBusy(true);
    try {
      const response = await studentFetch("/api/student/logout", { method: "POST" });
      if (!response.ok && response.status !== 401) throw new Error("로그아웃하지 못했습니다. 다시 시도해주세요.");
      saveStudentSession(null);
      setMember(null); setHolding(null); setError(""); setHoldError(""); setHoldSuccess(""); setHoldDate(""); setHoldReason("");
    } catch (err) { setHoldError(err instanceof Error ? err.message : "잠시 후 다시 시도해주세요."); }
    finally { setBusy(false); }
  }
  async function submitHold(e: React.FormEvent) {
    e.preventDefault();
    if (holdBusy) return;
    setHoldError(""); setHoldSuccess("");
    if (!holdDate) { setHoldError("홀딩할 수업 날짜를 선택해주세요."); return; }
    setHoldBusy(true);
    try {
      const response = await studentFetch("/api/student/holds", { method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify({classDate: holdDate, reason: holdReason}) });
      const body = await response.json();
      if (response.status === 401) {
        saveStudentSession(null); setMember(null); setHolding(null);
        setError("로그인 시간이 만료되었습니다. 다시 로그인해주세요.");
        return;
      }
      if (!response.ok) throw new Error(body.error || "홀딩을 신청하지 못했습니다.");
      setHolding(body.holding); if(body.student)setMember(body.student); setHoldDate(""); setHoldReason("");
      setHoldSuccess("홀딩 신청이 완료되었습니다. 해당 수업의 횟수는 차감하지 않습니다.");
    } catch (err) { setHoldError(err instanceof Error ? err.message : "잠시 후 다시 시도해주세요."); }
    finally { setHoldBusy(false); }
  }

  async function cancelHolding(id: string) {
    if(holdBusy)return;
    setHoldBusy(true);setHoldError("");setHoldSuccess("");
    try {
      const response=await studentFetch(`/api/student/holds/${id}/cancel`,{method:"POST"});
      const body=await response.json();
      if(response.status===401){saveStudentSession(null);setMember(null);setHolding(null);setError("다시 로그인해주세요.");return;}
      if(!response.ok)throw new Error(body.error||"취소하지 못했습니다.");
      setHolding(body.holding);if(body.student)setMember(body.student);
      setHoldSuccess("홀딩을 취소했습니다. 홀딩 가능 횟수가 복원되었습니다.");
    }catch(err){setHoldError(err instanceof Error?err.message:"잠시 후 다시 시도해주세요.");}
    finally{setHoldBusy(false);}
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(""); setOwnerSignInRequired(false);
    if (!/^\d{4}$/.test(loginId) || !/^\d{4}$/.test(password)) {
      setError("아이디와 비밀번호를 각각 숫자 4자리로 입력해주세요.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loginId, password }), cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok) { setOwnerSignInRequired(body.ownerSignInRequired === true); throw new Error(body.error || "로그인에 실패했습니다."); }
      setLoginId(""); setPassword(""); setShowPassword(false);
      if (body.role === "admin") { saveAdminSession(body.sessionToken); onAdminLogin(); return; }
      if (body.role === "teacher") { saveTeacherSession(body.sessionToken); setTeacher(body.teacher); onTeacherLogin(); return; }
      onStudentLogin();
      saveStudentSession(body.sessionToken || null);
      setMember(body.student); setHolding(body.holding);
      setLoginId(""); setPassword(""); setShowPassword(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "잠시 후 다시 시도해주세요.");
    } finally { setBusy(false); }
  }

  if (restoring) return <div className="max-w-5xl mx-auto rounded-3xl border border-border/70 bg-card p-10 md:p-16 text-center text-muted-foreground" role="status"><LoaderCircle className="h-7 w-7 mx-auto mb-4 animate-spin text-primary" aria-hidden="true" /><p>내 수업 정보를 확인하고 있어요.</p></div>;

  if (teacher) return <div className="space-y-5">{error && <p role="alert" className="text-destructive text-sm">{error}</p>}<AttendanceBoard teacherName={teacher.name} loggingOut={busy} onLogout={async () => {
    if(busy)return;setBusy(true);setError("");
    try { const response=await teacherFetch("/api/teacher/logout", {method:"POST"}); if(!response.ok&&response.status!==401)throw new Error("로그아웃하지 못했습니다. 다시 시도해주세요."); saveTeacherSession(null); setTeacher(null); }
    catch(err) { setError(err instanceof Error ? err.message : "로그아웃하지 못했습니다."); }
    finally { setBusy(false); }
  }} /></div>;

  if (!member) return (
    <div className="max-w-5xl mx-auto py-2 md:py-6" data-testid="member-login">
      <div className="grid lg:grid-cols-2 overflow-hidden rounded-3xl border border-border/70 bg-card shadow-sm">
        <section className="relative overflow-hidden bg-zinc-950 text-white p-6 sm:p-8 lg:p-10 hidden lg:flex flex-col justify-between gap-7 lg:gap-12 border-t-4 border-t-primary" aria-label="더박스 멤버 안내">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-3"><span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border-2 border-red-500 text-red-500 text-xs font-black">BOX</span><span className="text-sm font-semibold tracking-widest text-zinc-300">THE BOX MEMBERS</span></div>
            <div><p className="text-sm font-medium text-red-400 mb-3">나의 영어, 나의 페이스</p><h2 className="text-3xl sm:text-4xl font-bold leading-tight tracking-tight">내 수업을<br className="hidden lg:block" /> 한눈에 확인하세요.</h2><p className="mt-4 text-base leading-relaxed text-zinc-300">남은 수업부터 홀딩 신청까지,<br />더박스와 함께하는 시간을 편하게 관리하세요.</p></div>
          </div>
          <div className="hidden sm:grid gap-4">{[
            {icon:CreditCard,title:'내 수강권',desc:'결제한 수업과 남은 횟수 확인'},
            {icon:PauseCircle,title:'홀딩 신청',desc:'쉬어가는 수업은 전날까지 미리 신청'},
            {icon:BookOpen,title:'이번 주 스터디',desc:'수업 주제와 학습 자료 미리 보기'},
          ].map(item=><div key={item.title} className="flex items-center gap-3"><div className="rounded-xl bg-white/10 p-2.5 text-red-400"><item.icon className="h-5 w-5" aria-hidden="true" /></div><div><p className="font-semibold text-sm">{item.title}</p><p className="text-sm text-zinc-400 mt-0.5">{item.desc}</p></div></div>)}</div>
        </section>
        <section className="p-6 sm:p-8 lg:p-10 flex flex-col justify-center" aria-labelledby="student-login-title">
          <div className="mb-7"><div className="h-11 w-11 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-4"><UserRound className="h-5 w-5" aria-hidden="true" /></div><h2 id="student-login-title" className="text-2xl font-bold">수강생 로그인</h2><p className="mt-2 text-base text-muted-foreground">내 수업과 수강권을 확인해보세요.</p></div>
          <form onSubmit={handleLogin} className="space-y-5">
            <div className="space-y-2"><Label htmlFor="student-id">아이디</Label><Input id="student-id" name="username" autoComplete="username" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} required value={loginId} onChange={e=>setLoginId(e.target.value.replace(/\D/g,""))} placeholder="가운데 4자리" aria-describedby="login-help" className="h-12 rounded-xl px-4 text-base tracking-wider placeholder:tracking-normal" data-testid="input-student-phone" disabled={busy} /></div>
            <div className="space-y-2"><Label htmlFor="student-password">비밀번호</Label><div className="relative"><Input id="student-password" name="password" type={showPassword?'text':'password'} autoComplete="current-password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} required value={password} onChange={e=>setPassword(e.target.value.replace(/\D/g,""))} placeholder="마지막 4자리" aria-describedby="login-help" className="h-12 rounded-xl pl-4 pr-14 text-base tracking-wider placeholder:tracking-normal" data-testid="input-student-pin" disabled={busy} /><button type="button" onClick={()=>setShowPassword(v=>!v)} className="absolute right-1 top-1 h-10 w-10 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={showPassword?'비밀번호 숨기기':'비밀번호 보기'} aria-pressed={showPassword} disabled={busy}>{showPassword?<EyeOff className="h-4 w-4" aria-hidden="true" />:<Eye className="h-4 w-4" aria-hidden="true" />}</button></div></div>
            <div id="login-help" className="rounded-xl bg-muted/40 px-4 py-3.5 text-sm leading-relaxed"><p className="font-medium">등록한 휴대폰 번호로 로그인해요.</p><p className="text-muted-foreground mt-1">010-<strong className="text-foreground">1234</strong>-<strong className="text-foreground">5678</strong>이라면</p><p className="text-muted-foreground">아이디 <span className="font-medium text-foreground">1234</span> · 비밀번호 <span className="font-medium text-foreground">5678</span></p></div>
            {error&&<p role="alert" className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 p-3.5 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />{error}</p>}
            {ownerSignInRequired&&<a href="/signin-with-chatgpt?return_to=/" target="_top" className="block rounded-xl border border-primary p-3 text-center text-sm font-medium text-primary" data-testid="owner-signin">운영자 ChatGPT 계정 로그인</a>}
            <Button type="submit" className="w-full text-base h-12 rounded-xl" disabled={busy} data-testid="button-student-login">{busy?<><LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />확인 중…</>:'로그인'}</Button>
          </form>
          <div className="mt-6 border-t border-border/60 pt-5 space-y-2 text-sm text-muted-foreground"><p>선생님·운영자도 같은 창에서 학원 계정으로 로그인하세요.</p><p>로그인이 어렵거나 전화번호가 미등록된 경우 학원에 문의해주세요.</p></div>
        </section>
      </div>
    </div>
  );

  const minHoldDate = new Date(new Date((holding?.today || new Date(Date.now()+9*3600000).toISOString().slice(0,10)) + "T00:00:00Z").getTime() + 86400000).toISOString().slice(0,10);
  const canHold = holding?.remaining !== null && holding?.remaining !== undefined && holding.remaining > 0;
  const remainingRatio=member.paidCount!==null&&member.paidCount>0&&member.remainingCount!==null&&member.remainingCount>=0&&member.remainingCount<=member.paidCount?Math.round(member.remainingCount/member.paidCount*100):null;
  const count=(value:number|null|undefined)=>value===null||value===undefined?'확인 필요':`${value}회`;
  const shell='rounded-2xl border-border/70 shadow-sm';
  const stats=[
    {label:'남은 수업',value:count(member.remainingCount),icon:CreditCard,accent:'bg-primary/10 text-primary'},
    {label:'전체 결제 수업',value:count(member.paidCount),icon:BookOpen,accent:'bg-indigo-50 text-indigo-700'},
    {label:'남은 홀딩',value:count(holding?.remaining),icon:PauseCircle,accent:'bg-amber-50 text-amber-700'},
    {label:'수강 기간',value:member.purchaseMonths===null?'확인 필요':`${member.purchaseMonths}개월`,icon:CalendarDays,accent:'bg-emerald-50 text-emerald-700'},
  ];
  return (
    <div className="w-full min-w-0 max-w-6xl mx-auto space-y-6" data-testid="member-pass">
      <Card className={`${shell} overflow-hidden border-t-4 border-t-primary`}><CardContent className="p-5 md:p-6 flex flex-wrap items-center justify-between gap-4"><div className="flex items-center gap-4 min-w-0"><div className="hidden sm:flex h-14 w-14 rounded-2xl bg-primary/10 items-center justify-center text-primary text-2xl font-bold shrink-0">{member.name.slice(0,1)}</div><div><p className="text-xs font-bold tracking-widest text-primary mb-1">THE BOX · MY CLASS</p><h2 className="text-2xl font-bold">{member.name}님 수강권</h2><p className="text-sm text-muted-foreground mt-2">오늘도 한 걸음, 나의 영어를 쌓아가세요.</p></div></div><Button variant="outline" className="rounded-xl" onClick={logout} disabled={busy||holdBusy}><LogOut className="h-4 w-4" aria-hidden="true" />로그아웃</Button></CardContent></Card>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">{stats.map((item,i)=><Card key={item.label} className={`${shell} ${i===0?'border-primary/20 bg-primary/[0.025]':''}`}><CardContent className="p-4 md:p-5 flex items-start justify-between gap-2"><div className="min-w-0"><p className="text-sm font-medium text-muted-foreground">{item.label}</p><p className={`mt-2 text-2xl sm:text-3xl font-bold tabular-nums ${i===0?'text-primary':''}`} data-testid={i===0?'member-remaining':undefined}>{item.value}</p>{i===0&&remainingRatio!==null&&<div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-primary/10" role="progressbar" aria-label="수업 잔여 비율" aria-valuenow={remainingRatio} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-primary" style={{width:`${remainingRatio}%`}} /></div>}</div><div className={`p-2.5 rounded-xl shrink-0 ${item.accent}`}><item.icon className="h-5 w-5" aria-hidden="true" /></div></CardContent></Card>)}</div>

      <div className="flex flex-wrap gap-2"><Button asChild variant="outline" className="rounded-xl"><a href="#my-holding"><PauseCircle className="h-4 w-4" aria-hidden="true" />홀딩 신청</a></Button><Button asChild variant="outline" className="rounded-xl"><a href="#my-attendance-history"><CalendarDays className="h-4 w-4" aria-hidden="true" />내 출석 이력</a></Button></div>
      <LearningShortcuts />

      <div className="grid lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-5 items-start">
        <div className="min-w-0 space-y-5">
          <Card className={`${shell} overflow-hidden`} id="my-holding" data-testid="holding-section"><CardHeader className="border-b border-border/60 bg-amber-50/50"><div className="flex items-start gap-3"><div className="rounded-xl bg-amber-100/70 p-2.5 text-amber-800"><PauseCircle className="h-5 w-5" aria-hidden="true" /></div><div><CardTitle className="text-lg leading-snug">홀딩 신청</CardTitle><CardDescription className="mt-1.5 text-sm leading-relaxed">수업을 쉬는 날을 미리 신청하세요.<br />홀딩한 수업은 횟수를 차감하지 않아요.</CardDescription></div></div></CardHeader><CardContent className="p-5 md:p-6 space-y-5">
            <div className="grid grid-cols-3 divide-x divide-border/60 rounded-xl border border-border/60 bg-muted/20 py-4 text-center"><div className="px-2"><p className="text-sm text-muted-foreground">전체 홀딩</p><p className="text-lg font-bold mt-1.5">{count(holding?.allowance)}</p></div><div className="px-2"><p className="text-sm text-muted-foreground">사용한 홀딩</p><p className="text-lg font-bold mt-1.5" data-testid="hold-used">{count(holding?.used)}</p></div><div className="px-2"><p className="text-sm text-muted-foreground">남은 홀딩</p><p className="text-lg font-bold mt-1.5 text-primary" data-testid="hold-remaining">{count(holding?.remaining)}</p></div></div>
            {holding?.allowance!==null&&holding?.allowance!==undefined&&member.purchaseMonths?<p className="text-sm text-muted-foreground">{member.purchaseMonths}개월 수강권 · {member.course.includes('스터디')?'스터디 월 2회':'아카데미 월 1회'} · 총 {holding.allowance}회</p>:<p className="rounded-xl bg-amber-50 p-3.5 text-sm text-amber-800">수강 정보 확인 후 신청할 수 있어요. 학원에 문의해주세요.</p>}
            <form onSubmit={submitHold} className="space-y-4"><div className="space-y-2"><Label htmlFor="hold-class-date">쉬어갈 수업 날짜</Label><Input id="hold-class-date" className="h-12 rounded-xl w-full min-w-0" type="date" min={minHoldDate} required value={holdDate} onChange={e=>setHoldDate(e.target.value)} disabled={!canHold||holdBusy} data-testid="input-hold-date" /></div><div className="space-y-2"><Label htmlFor="hold-reason">사유 <span className="text-muted-foreground font-normal">· 선택</span></Label><Input id="hold-reason" className="h-12 rounded-xl" maxLength={300} value={holdReason} onChange={e=>setHoldReason(e.target.value)} placeholder="예: 출장, 개인 일정" disabled={!canHold||holdBusy} data-testid="input-hold-reason" /></div>
              <p className="flex items-start gap-2 rounded-xl bg-muted/40 p-3.5 text-sm leading-relaxed text-muted-foreground"><Clock3 className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" /><span><strong className="text-foreground">수업 전날 밤 11시 59분까지</strong> 신청·취소할 수 있어요. 당일·지난 날짜는 신청할 수 없습니다. <span className="whitespace-nowrap">(한국 시간)</span></span></p>
              {holdError&&<p role="alert" className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 p-3.5 text-sm text-red-700"><AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />{holdError}</p>}{holdSuccess&&<p role="status" className="flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50 p-3.5 text-sm text-emerald-800"><CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />{holdSuccess}</p>}
              {holding?.remaining===0&&<p className="text-sm text-muted-foreground">이번 수강권의 홀딩 횟수를 모두 사용했어요.</p>}
              <Button type="submit" className="w-full h-12 rounded-xl text-base" disabled={!canHold||holdBusy} data-testid="button-submit-hold">{holdBusy?<><LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />처리 중…</>:<><PauseCircle className="h-4 w-4" aria-hidden="true" />홀딩 신청하기</>}</Button>
            </form>
          </CardContent></Card>

          <Card className={`${shell} overflow-hidden`}><CardHeader className="border-b border-border/60 bg-muted/20"><div className="flex justify-between items-center gap-3"><CardTitle className="text-lg flex items-center gap-2"><History className="h-5 w-5 text-primary" aria-hidden="true" />홀딩 신청 내역</CardTitle><span className="text-sm text-muted-foreground">{holding?.holds.length??0}건</span></div></CardHeader><CardContent className="p-5 space-y-3">{holding?.holds.length?<ul className="space-y-3">{holding.holds.map(hold=><li key={hold.id} className="rounded-xl border border-border/60 bg-muted/10 p-4 space-y-3"><div className="flex flex-wrap justify-between items-start gap-2"><div><p className="inline-flex items-center gap-1.5 font-semibold"><CalendarDays className="h-4 w-4 text-muted-foreground" aria-hidden="true" />{hold.classDate}</p>{hold.passId!==member.passId&&<p className="text-sm text-muted-foreground mt-1">이전 수강권</p>}</div><span className={`rounded-full px-2.5 py-1.5 text-sm font-medium ${hold.cancelledAt?'bg-muted text-muted-foreground':'bg-amber-50 text-amber-800'}`}>{hold.cancelledAt?'취소됨':'홀딩 완료'}</span></div>{hold.reason&&<p className="text-sm text-muted-foreground break-words">{hold.reason}</p>}<div className="flex flex-wrap justify-between items-center gap-2">{!hold.cancelledAt&&<p className="text-sm text-amber-800">수업 횟수 차감 없음</p>}{!hold.cancelledAt&&hold.classDate>holding.today&&<Button type="button" variant="outline" size="sm" className="rounded-lg min-h-10 text-sm ml-auto" disabled={holdBusy} onClick={()=>cancelHolding(hold.id)} data-testid="button-cancel-hold">홀딩 취소</Button>}</div></li>)}</ul>:<div className="py-5 text-center text-muted-foreground"><History className="h-7 w-7 mx-auto mb-3 opacity-60" aria-hidden="true" /><p className="text-sm">아직 신청한 홀딩이 없어요.</p></div>}</CardContent></Card>
        </div>

        <aside className="min-w-0 space-y-5" aria-label="내 수업 안내">
          <Card className={`${shell} overflow-hidden`}><CardHeader className="border-b border-border/60 bg-primary/[0.03]"><CardTitle className="text-lg flex items-center gap-2"><BookOpen className="h-5 w-5 text-primary" aria-hidden="true" />내 수업 정보</CardTitle></CardHeader><CardContent className="p-5 space-y-5"><div><span className="inline-flex rounded-full bg-primary/10 px-3 py-1.5 text-sm font-medium text-primary">{member.course}</span><p className="font-bold text-lg mt-3 break-words">{member.className||'수강반 확인 중'}</p></div><dl className="space-y-3"><div className="flex justify-between gap-3 border-t border-border/60 pt-4"><dt className="inline-flex items-center gap-2 text-sm text-muted-foreground"><CalendarDays className="h-4 w-4" aria-hidden="true" />수업 요일</dt><dd className="text-sm font-semibold text-right">{member.classDays||'확인 중'}</dd></div><div className="flex justify-between gap-3"><dt className="inline-flex items-center gap-2 text-sm text-muted-foreground"><Clock3 className="h-4 w-4" aria-hidden="true" />수업 시간</dt><dd className="text-sm font-semibold">{member.classTime||'확인 중'}</dd></div></dl><p className="rounded-xl bg-muted/40 p-3.5 text-sm text-muted-foreground leading-relaxed">잔여횟수는 학원에서 확인해 반영합니다. 수강 정보가 다르면 학원에 알려주세요.</p></CardContent></Card>
          <Card className={shell}><CardContent className="p-5"><div className="rounded-xl bg-amber-50 w-fit p-2.5 text-amber-800 mb-3"><PauseCircle className="h-5 w-5" aria-hidden="true" /></div><h3 className="font-bold text-base">홀딩은 이렇게 사용해요.</h3><ul className="mt-3 space-y-3 text-sm text-muted-foreground leading-relaxed"><li className="flex gap-2"><CheckCircle2 className="h-4 w-4 mt-1 shrink-0 text-amber-700" aria-hidden="true" /><span>스터디는 월 2회, 아카데미는 월 1회씩 결제한 개월수에 따라 제공돼요.</span></li><li className="flex gap-2"><CheckCircle2 className="h-4 w-4 mt-1 shrink-0 text-amber-700" aria-hidden="true" /><span>쉬는 날짜를 미리 신청하면 그날 수업은 횟수를 차감하지 않아요.</span></li><li className="flex gap-2"><CheckCircle2 className="h-4 w-4 mt-1 shrink-0 text-amber-700" aria-hidden="true" /><span>전날까지 취소하면 사용한 홀딩 횟수가 돌아와요.</span></li></ul></CardContent></Card>
        </aside>
      </div>

      <StudentAttendanceHistory onExpired={()=>{saveStudentSession(null);setMember(null);setHolding(null);setError("로그인 시간이 만료되었습니다. 다시 로그인해주세요.");}} />
      <section className="space-y-4" aria-labelledby="member-weekly-title"><div className="flex items-center gap-3"><div className="p-2.5 rounded-xl bg-primary/10 text-primary"><BookOpen className="h-5 w-5" aria-hidden="true" /></div><div><h2 id="member-weekly-title" className="text-xl font-bold">이번 주 스터디 수업 주제</h2><p className="text-sm text-muted-foreground mt-1">수업 전에 가볍게 읽어보세요.</p></div></div><div className="grid md:grid-cols-2 gap-5">{topic.sessions.map((session,i)=><Card key={i} className={`${shell} min-w-0 overflow-hidden`}><CardContent className="p-5 md:p-6 space-y-4"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-primary/10 px-3 py-1.5 text-sm font-medium text-primary">스터디 주제</span><span className="text-sm text-muted-foreground">단어 {session.words.length}개 · 표현 {session.phrases.length}개</span></div><h3 className="font-bold text-lg leading-relaxed break-words">{session.title}</h3><p className="text-sm text-muted-foreground leading-relaxed">{session.desc}</p><details className="group rounded-xl border border-border/60 bg-muted/10"><summary className="cursor-pointer list-none flex justify-between items-center gap-2 px-4 py-3.5 text-sm font-medium">단어·표현 살펴보기<ChevronDown className="h-4 w-4 text-muted-foreground group-open:rotate-180 transition-transform" aria-hidden="true" /></summary><div className="border-t border-border/60 p-4 space-y-5"><div><h4 className="text-sm font-semibold mb-3">핵심 단어</h4><ul className="text-sm space-y-3">{session.words.map(([en,ko],j)=><li key={j} className="flex flex-wrap justify-between gap-x-4 gap-y-1"><span className="font-medium">{en}</span><span className="text-muted-foreground">{ko}</span></li>)}</ul></div><div><h4 className="text-sm font-semibold mb-3">수업에서 쓰는 표현</h4><div className="space-y-3">{session.phrases.map(([en,ko],j)=><div key={j} className="text-sm leading-relaxed rounded-lg bg-card p-3"><p className="font-medium">{en}</p><p className="text-muted-foreground mt-1">{ko}</p></div>)}</div></div></div></details>{session.pdf&&session.pdf!=='#'&&<a href={session.pdf} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-border/70 px-4 py-2.5 text-sm font-medium text-primary hover:bg-muted/30"><FileText className="h-4 w-4" aria-hidden="true" />수업 자료 PDF 보기</a>}</CardContent></Card>)}</div></section>
    </div>
  );
}
