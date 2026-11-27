import React,{useEffect,useState} from 'react';
import {BookOpen,Users,CheckCircle2,XCircle,PauseCircle,CalendarDays,Clock3,Search,RefreshCw,ClipboardCheck,History,RotateCcw,AlertCircle,LogOut} from 'lucide-react';
import {adminRequest} from '@/lib/admin-api';
import {teacherRequest} from '@/lib/teacher-api';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Card,CardContent,CardHeader,CardTitle} from '@/components/ui/card';
interface Member{id:string;name:string;course:string|null;className:string|null;classDays:string|null;classTime:string;teachers:string|null;paidCount:number|null;remainingCount:number|null;attendance:{present:number;absent:number;recorded:number;used:number|null;rate:number|null};dateStatus:string;attendanceRevision:number|null;holding:{allowance:number|null;used:number;remaining:number|null};}
interface Hold{id:string;name:string;classDate:string;reason:string;cancelledAt:string|null;course:string;}
const names:Record<string,string>={present:'출석',absent:'결석',hold:'홀딩',unmarked:'미기록'};
export default function AttendanceBoard({admin=false,teacherName,onLogout,loggingOut=false}:{admin?:boolean;teacherName?:string;onLogout?:()=>void;loggingOut?:boolean}){
 const request=admin?adminRequest:teacherRequest,prefix=admin?'/api/admin':'/api/teacher';
 const [date,setDate]=useState(()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10)),[today,setToday]=useState(date),[tab,setTab]=useState<'attendance'|'holds'>('attendance');
 const [students,setStudents]=useState<Member[]>([]),[holds,setHolds]=useState<Hold[]>([]),[query,setQuery]=useState(''),[dateOnly,setDateOnly]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [history,setHistory]=useState<{name:string;records:{classDate:string;status:string}[]}|null>(null);
 async function load(){setBusy(true);setError('');try{const [a,b]=await Promise.all([request(prefix+'/attendance?date='+date),request(prefix+'/holds')]);setStudents(a.students);setToday(a.today);setHolds(b.holds);}catch(e){setError(e instanceof Error?e.message:'불러오지 못했습니다.');}finally{setBusy(false);}}
 useEffect(()=>{load();setHistory(null);setMessage('');},[date]);
 async function mark(member:Member,status:string){if(busy)return;setBusy(true);setError('');setMessage('');try{await request(`${prefix}/students/${member.id}/attendance`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({classDate:date,status,revision:member.attendanceRevision})});setMessage(`${member.name}님의 출석 기록을 저장했습니다. 수강권 횟수는 변경하지 않았습니다.`);await load();}catch(e){setError(e instanceof Error?e.message:'저장하지 못했습니다.');}finally{setBusy(false);}}
 async function openHistory(id:string){setError('');try{setHistory(await request(`${prefix}/students/${id}/attendance`));}catch(e){setError(e instanceof Error?e.message:'기록을 불러오지 못했습니다.');}}
 const shown=students.filter(s=>[s.name,s.className].some(x=>x?.includes(query))),shownHolds=holds.filter(h=>(!dateOnly||h.classDate===date)&&(!query||h.name.includes(query)));
 const classGroups=new Map<string,{key:string;title:string;course:string|null;days:string;time:string;students:Member[]}>();
 for(const member of shown){
  const title=(member.className||member.course||'반 미지정').trim();
  const days=member.classDays?member.classDays.split(/[,\/·\s]+/).filter(Boolean).sort((a,b)=>['월','화','수','목','금','토','일'].indexOf(a)-['월','화','수','목','금','토','일'].indexOf(b)).join(','):'요일 확인 필요';
  const match=String(member.classTime||'').trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  const time=match?`${match[1].padStart(2,'0')}:${match[2]}`:member.classTime||'시간 확인 필요';
  const key=JSON.stringify([member.course||'',title,days,time]);
  if(!classGroups.has(key))classGroups.set(key,{key,title,course:member.course,days,time,students:[]});
  classGroups.get(key)!.students.push(member);
 }
 const grouped=[...classGroups.values()].sort((a,b)=>`${a.title} ${a.days} ${a.time}`.localeCompare(`${b.title} ${b.days} ${b.time}`,'ko'));
 const presentToday=students.filter(s=>s.dateStatus==='present').length;
 const absentToday=students.filter(s=>s.dateStatus==='absent').length;
 const holdToday=students.filter(s=>s.dateStatus==='hold').length;
 const summary=[
  {label:'반별 출석부',value:grouped.length,unit:'개 반',icon:BookOpen,accent:'bg-primary/10 text-primary'},
  {label:'선택일 출석',value:presentToday,unit:'명',icon:CheckCircle2,accent:'bg-emerald-50 text-emerald-700'},
  {label:'선택일 결석',value:absentToday,unit:'명',icon:XCircle,accent:'bg-rose-50 text-rose-700'},
  {label:'선택일 홀딩',value:holdToday,unit:'명',icon:PauseCircle,accent:'bg-amber-50 text-amber-700'},
 ];
 return <div className="w-full min-w-0 max-w-6xl mx-auto space-y-6" data-testid="attendance-board">
  <Card className="overflow-hidden rounded-2xl border-border/70 border-t-4 border-t-primary shadow-sm">
   <CardContent className="p-5 md:p-6 flex flex-wrap items-center justify-between gap-5">
    <div className="flex items-center gap-4 min-w-0">
     <div className="hidden sm:flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"><ClipboardCheck className="h-7 w-7" aria-hidden="true" /></div>
     <div><p className="text-xs font-bold tracking-widest text-primary mb-1">THE BOX · 출석 관리</p><h2 className="text-2xl font-bold">{admin?'전체 학생 출석부':`${teacherName||''} 선생님 출석부`}</h2><div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground"><span className="inline-flex items-center gap-1.5" data-testid="teacher-student-count"><Users className="h-4 w-4" aria-hidden="true" />{admin?'전체':'담당'} 학생 {students.length}명</span><span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4" aria-hidden="true" />{date||'날짜 선택'}</span></div></div>
    </div>
    <div className="flex items-center gap-2 flex-wrap"><Button variant="outline" className="rounded-xl" onClick={load} disabled={busy}><RefreshCw className={`h-4 w-4 mr-2 ${busy?'animate-spin':''}`} aria-hidden="true" />새로고침</Button>{onLogout&&<Button variant="outline" className="rounded-xl" onClick={onLogout} disabled={loggingOut}><LogOut className="h-4 w-4 mr-2" aria-hidden="true" />선생님 로그아웃</Button>}</div>
   </CardContent>
  </Card>
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">{summary.map(item=><Card key={item.label} className="rounded-2xl border-border/70 shadow-sm"><CardContent className="p-4 md:p-5 flex items-start justify-between gap-3"><div><p className="text-sm text-muted-foreground font-medium">{item.label}</p><p className="mt-2 flex flex-wrap items-baseline gap-1.5"><strong className="text-3xl font-bold tabular-nums">{item.value}</strong><span className="text-sm text-muted-foreground">{item.unit}</span></p></div><div className={`p-2.5 rounded-xl ${item.accent}`}><item.icon className="h-5 w-5" aria-hidden="true" /></div></CardContent></Card>)}</div>
  <Card className="rounded-2xl border-border/70 shadow-sm"><CardContent className="p-4 md:p-5 space-y-4">
   <div className="inline-flex max-w-full gap-1 rounded-xl bg-muted/70 p-1"><Button className="rounded-lg" variant={tab==='attendance'?'default':'ghost'} onClick={()=>setTab('attendance')}><ClipboardCheck className="h-4 w-4 mr-2" aria-hidden="true" />출석·출석률</Button><Button className="rounded-lg" variant={tab==='holds'?'default':'ghost'} onClick={()=>setTab('holds')}><PauseCircle className="h-4 w-4 mr-2" aria-hidden="true" />담당 학생 홀딩</Button></div>
   <div className="flex flex-wrap items-end gap-4"><div className="space-y-2"><Label htmlFor="attendance-date">수업 날짜 <span className="text-muted-foreground font-normal">· 한국 시간</span></Label><Input id="attendance-date" type="date" className="rounded-xl h-11" value={date} onChange={e=>setDate(e.target.value)} data-testid="attendance-date" /></div><div className="flex-1 min-w-[180px] max-w-md space-y-2"><Label htmlFor="attendance-search">학생 찾기</Label><div className="relative"><Search className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" aria-hidden="true" /><Input id="attendance-search" className="pl-9 rounded-xl h-11" placeholder="학생 이름·반 검색" value={query} onChange={e=>setQuery(e.target.value)} /></div></div></div>
   <details className="text-sm text-muted-foreground"><summary className="cursor-pointer font-medium">출석률·결석 집계 기준</summary><p className="pt-2 leading-relaxed">누적 출석률 = (현재 수강권의 전체 결제횟수 − 남은 횟수) ÷ 전체 결제횟수 × 100. 결석은 날짜별 기록을 따로 집계하며 같은 날짜는 한 번만 셉니다. 출결 입력은 수강권 횟수와 누적 출석률을 변경하지 않습니다.</p></details>
  </CardContent></Card>
  {error&&<p role="alert" className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />{error}</p>}{message&&<p role="status" className="flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-800"><CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />{message}</p>}
  {tab==='attendance'&&<>
   <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm font-medium text-muted-foreground" data-testid="class-group-count">반별 출석부 {grouped.length}개 · 반명과 수업 요일·시간으로 구분합니다.</p><span className="text-sm text-muted-foreground">{shown.length}명 표시 중</span></div>
   {date>today&&<p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">미래 날짜의 홀딩은 볼 수 있으며, 출석은 수업 당일 이후에 기록할 수 있습니다.</p>}
   <div className="space-y-6">{grouped.map(group=><section key={group.key} data-testid="attendance-class-section" className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm" aria-label={`${group.title} ${group.days} ${group.time} 출석부`}>
    <div className="border-b border-border/70 bg-gradient-to-r from-primary/5 to-card px-4 py-4 md:px-5 flex flex-wrap items-center justify-between gap-4">
     <div className="flex items-center gap-3"><div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-card text-primary shadow-sm border border-primary/10"><BookOpen className="h-5 w-5" aria-hidden="true" /></div><div><h3 className="text-lg font-bold">{group.title}</h3><div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground"><span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />{group.days}</span><span className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" aria-hidden="true" />{group.time}</span>{group.course&&group.course!==group.title&&<span>{group.course}</span>}</div></div></div>
     <div className="flex flex-wrap items-center gap-2 text-sm"><span className="rounded-full bg-card px-3 py-1.5 font-semibold border border-border/60">{group.students.length}명</span><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">출석 {group.students.filter(s=>s.dateStatus==='present').length}</span><span className="rounded-full bg-rose-50 px-2.5 py-1 text-rose-700">결석 {group.students.filter(s=>s.dateStatus==='absent').length}</span><span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-700">홀딩 {group.students.filter(s=>s.dateStatus==='hold').length}</span></div>
    </div>
    <div className="max-w-full overflow-x-auto" data-testid="attendance-table-scroll">
     <table className="w-full min-w-[1100px] border-collapse text-sm" data-testid="attendance-table">
      <caption className="sr-only">{date} {group.title} {group.days} {group.time} 출석부</caption>
      <thead className="bg-muted/40 text-muted-foreground"><tr className="border-b border-border/60 text-left">
       <th scope="col" className="sticky left-0 z-20 min-w-[120px] bg-muted px-4 py-3.5 font-semibold border-r border-border/60">학생 이름</th>
       <th scope="col" className="px-3 py-3.5 font-semibold text-center">선택일 출결</th>
       <th scope="col" className="px-4 py-3.5 font-semibold text-center">누적 출석률</th>
       <th scope="col" className="px-3 py-3.5 font-semibold text-center">누적 결석</th>
       <th scope="col" className="px-3 py-3.5 font-semibold text-center">남은 홀딩</th>
       <th scope="col" className="px-3 py-3.5 font-semibold text-center">남은 수업</th>
       <th scope="col" className="px-4 py-3.5 font-semibold">출결 입력</th>
       <th scope="col" className="px-3 py-3.5 font-semibold text-center">이력</th>
      </tr></thead>
      <tbody className="divide-y divide-border/60">{group.students.map(s=><tr key={s.id} data-member-id={s.id} className="group even:bg-muted/10 hover:bg-primary/[0.025] transition-colors">
       <th scope="row" className="sticky left-0 z-10 bg-card group-hover:bg-muted min-w-[120px] border-r border-border/60 px-4 py-4 text-left align-middle font-semibold whitespace-nowrap">{s.name}{admin&&<div className="font-normal text-muted-foreground mt-1">{s.teachers||'담당 미지정'}</div>}</th>
       <td className="px-3 py-4 text-center align-middle"><span className={`inline-block whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium ${s.dateStatus==='present'?'bg-emerald-50 text-emerald-700':s.dateStatus==='absent'?'bg-rose-50 text-rose-700':s.dateStatus==='hold'?'bg-amber-50 text-amber-700':'bg-muted text-muted-foreground'}`}>{names[s.dateStatus]}</span></td>
       <td className="px-4 py-4 text-center align-middle whitespace-nowrap"><strong className="text-base tabular-nums" data-testid="paid-attendance-rate">{s.attendance.rate===null?'확인 필요':s.attendance.rate+'%'}</strong>{s.attendance.rate!==null&&<div className="mx-auto mt-2 h-1.5 w-28 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={`${s.name} 누적 출석률`} aria-valuenow={s.attendance.rate} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-primary" style={{width:`${s.attendance.rate}%`}} /></div>}<div className="text-muted-foreground mt-1.5">사용 {s.attendance.used??'—'} / 결제 {s.paidCount??'—'}회</div></td>
       <td className="px-3 py-4 text-center align-middle whitespace-nowrap"><strong className={`inline-flex rounded-lg px-2.5 py-1 text-base tabular-nums ${s.attendance.absent>0?'bg-rose-50 text-rose-700':'text-muted-foreground'}`} data-testid="absence-count">{s.attendance.absent}회</strong></td>
       <td className="px-3 py-4 text-center align-middle whitespace-nowrap"><strong className="text-base tabular-nums">{s.holding.remaining??'—'}회</strong><div className="text-muted-foreground mt-1">전체 {s.holding.allowance??'—'}회</div></td>
       <td className="px-3 py-4 text-center align-middle whitespace-nowrap font-semibold tabular-nums">{s.remainingCount===null?'확인 필요':s.remainingCount+'회'}</td>
       <td className="px-4 py-4 align-middle"><div className="flex items-center gap-1.5 whitespace-nowrap"><Button size="sm" className={`rounded-lg min-h-11 md:min-h-9 ${s.dateStatus==='present'?'border-emerald-200 bg-emerald-50 text-emerald-700 disabled:opacity-100':''}`} variant="outline" disabled={busy||date>today||s.dateStatus==='hold'||s.dateStatus==='present'} onClick={()=>mark(s,'present')}><CheckCircle2 className="h-3.5 w-3.5 mr-1" aria-hidden="true" />출석</Button><Button size="sm" className={`rounded-lg min-h-11 md:min-h-9 ${s.dateStatus==='absent'?'border-rose-200 bg-rose-50 text-rose-700 disabled:opacity-100':''}`} variant="outline" disabled={busy||date>today||s.dateStatus==='hold'||s.dateStatus==='absent'} onClick={()=>mark(s,'absent')}><XCircle className="h-3.5 w-3.5 mr-1" aria-hidden="true" />결석</Button><Button size="sm" className="rounded-lg min-h-11 md:min-h-9 text-muted-foreground" variant="ghost" disabled={busy||date>today||s.attendanceRevision===null} onClick={()=>mark(s,'clear')}><RotateCcw className="h-3.5 w-3.5 mr-1" aria-hidden="true" />기록 삭제</Button></div></td>
       <td className="px-3 py-4 text-center align-middle"><Button size="sm" className="rounded-lg min-h-11 md:min-h-9 whitespace-nowrap text-muted-foreground" variant="ghost" onClick={()=>openHistory(s.id)} aria-label={`${s.name} 출석 이력 보기`}><History className="h-4 w-4 mr-1" aria-hidden="true" />보기</Button></td>
      </tr>)}</tbody>
     </table>
    </div>
   </section>)}</div>
   <p className="md:hidden text-sm text-muted-foreground">표를 좌우로 밀면 출결 입력과 이력을 볼 수 있습니다. 이름 칸은 고정되어 있습니다.</p>
   {!busy&&!shown.length&&<Card className="rounded-2xl border-dashed"><CardContent className="py-12 text-center text-muted-foreground"><Users className="h-8 w-8 mx-auto mb-3 text-muted-foreground/60" aria-hidden="true" /><p>표시할 담당 학생이 없습니다.</p><p className="text-sm mt-1">검색어를 확인하거나 관리자에게 담당 배정을 요청해주세요.</p></CardContent></Card>}
   {history&&<Card className="rounded-2xl border-border/70 shadow-sm"><CardHeader className="border-b border-border/60 bg-muted/20"><CardTitle className="text-lg flex items-center gap-2"><History className="h-5 w-5 text-primary" aria-hidden="true" />{history.name}님 출석 이력</CardTitle></CardHeader><CardContent className="p-5 space-y-3">{history.records.length?history.records.map((r,i)=><div key={i} className="flex items-center justify-between gap-3 rounded-xl bg-muted/30 px-4 py-3 text-sm"><span>{r.classDate}</span><span className={`font-medium ${r.status==='present'?'text-emerald-700':'text-rose-700'}`}>{names[r.status]}</span></div>):<p className="text-sm text-muted-foreground">아직 출석 기록이 없습니다.</p>}<Button variant="outline" className="rounded-xl" onClick={()=>setHistory(null)}>닫기</Button></CardContent></Card>}
  </>}
  {tab==='holds'&&<div className="space-y-4"><div className="flex flex-wrap gap-3 items-center justify-between"><label className="inline-flex items-center gap-2 rounded-xl border border-border/70 bg-card px-4 py-2.5 text-sm"><input type="checkbox" checked={dateOnly} onChange={e=>setDateOnly(e.target.checked)} />선택한 날짜만 보기</label><p className="text-sm text-muted-foreground">홀딩 {shownHolds.length}건 · 신청·취소 내역</p></div><div className="grid md:grid-cols-2 gap-4">{shownHolds.map(h=><Card key={h.id} className={`rounded-2xl border-border/70 shadow-sm border-l-4 ${h.cancelledAt?'border-l-muted-foreground/30':'border-l-amber-400'}`}><CardContent className="p-5 space-y-3 text-sm"><div className="flex justify-between items-start gap-3"><div><p className="font-bold text-base">{h.name}</p><p className="text-muted-foreground mt-1 inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4" aria-hidden="true" />{h.classDate}</p></div><span className={`shrink-0 rounded-full px-3 py-1.5 font-medium ${h.cancelledAt?'bg-muted text-muted-foreground':'bg-amber-50 text-amber-800'}`}>{h.cancelledAt?'취소됨':'홀딩 확정'}</span></div><p className="text-muted-foreground">{h.course}</p>{h.reason&&<p className="rounded-xl bg-muted/30 px-3 py-2.5 break-words">{h.reason}</p>}{!h.cancelledAt&&<p className="text-amber-800">수업 횟수 차감 없음</p>}</CardContent></Card>)}</div>{!shownHolds.length&&<Card className="rounded-2xl border-dashed"><CardContent className="py-12 text-center text-muted-foreground"><PauseCircle className="h-8 w-8 mx-auto mb-3" aria-hidden="true" /><p>해당하는 홀딩 내역이 없습니다.</p></CardContent></Card>}</div>}
 </div>;
}
