import React,{useEffect,useRef,useState} from 'react';
import {groupByClass,formatClassDays,formatClassTime} from '@/lib/class-groups';
import {courseType} from '@/lib/course-type';
import BalanceHistory from '@/components/BalanceHistory';
import {adminRequest} from '@/lib/admin-api';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Card,CardContent,CardHeader,CardTitle} from '@/components/ui/card';
import {Users,BookOpen,GraduationCap,PauseCircle,RefreshCw,Search,CalendarDays,Clock3,Phone,UserRound,SlidersHorizontal,CheckCircle2,AlertCircle,History,CreditCard,Save,Plus,Link2,Download,Copy,ChevronDown,ShieldCheck} from 'lucide-react';
interface Holding{allowance:number|null;used:number;remaining:number|null;}
interface Member{id:string;name:string;phone:string|null;course:string|null;className:string|null;classDays:string|null;classTime:string;paidCount:number|null;remainingCount:number|null;purchaseMonths:number|null;passId:string;revision:number;teachers:string|null;isTest?:boolean;holding:Holding;}
interface Hold{id:string;memberId:string;name:string;classDate:string;reason:string;cancelledAt:string|null;course:string|null;requestedAt:string;}
interface ManualRun{state:string;startedAt?:string;finishedAt?:string;checked?:number;changed?:number;conflicts?:number;message?:string;}
interface SyncInfo{lastSync:string|null;configured:boolean;manual?:{connected:boolean;version:string|null;lastRun:ManualRun|null};}
type Tab='students'|'holds'|'changes'|'sync';
export default function MemberAdmin({initialTab='students'}:{initialTab?:Tab}){
 const [tab,setTab]=useState<Tab>(initialTab),[members,setMembers]=useState<Member[]>([]),[holds,setHolds]=useState<Hold[]>([]);
 const [query,setQuery]=useState(''),[date,setDate]=useState(''),[includeTest,setIncludeTest]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [teacherIds,setTeacherIds]=useState<string[]>([]);
 const [courseFilter,setCourseFilter]=useState('all'),[teacherFilter,setTeacherFilter]=useState('all');
 const [selected,setSelected]=useState<Member|null>(null),[history,setHistory]=useState<any[]>([]),[remaining,setRemaining]=useState('');
 const [months,setMonths]=useState('3'),[paid,setPaid]=useState('24'),[newRemaining,setNewRemaining]=useState('24'),[course,setCourse]=useState('더박스 아카데미'),[renewKey,setRenewKey]=useState('');
 const [sync,setSync]=useState<SyncInfo|null>(null),[syncKey,setSyncKey]=useState('');
 const [syncing,setSyncing]=useState(false);
 const selection=useRef<string|null>(null);
 const closeMember=()=>{selection.current=null;setSelected(null);};
 useEffect(()=>{setTab(initialTab);closeMember();},[initialTab]);
 async function load(){
  setLoading(true);setError('');
  try{
   const flag=includeTest?'?includeTest=1':'';
   const [a,b,c]=await Promise.all([adminRequest('/api/admin/students'+flag),adminRequest('/api/admin/holds'+flag),adminRequest('/api/admin/sync')]);
   setMembers(a.students);setHolds(b.holds);setSync(c);
  }catch(e){setError(e instanceof Error?e.message:'불러오지 못했습니다.');}finally{setLoading(false);}
 }
 useEffect(()=>{load();},[includeTest]);
 async function openMember(member:Member){
  selection.current=member.id;
  setTeacherIds(['seoyoung','jiyeon'].filter(id=>String(member.teachers||'').includes(id==='seoyoung'?'서영':'지연')));
  setSelected(member);setRemaining(member.remainingCount===null?'':String(member.remainingCount));setMonths(String(member.purchaseMonths||3));setPaid(String(member.paidCount||24));setNewRemaining(String(member.paidCount||24));setCourse(courseType(member.course)==='study'?'더박스 원어민 스터디':courseType(member.course)==='academy'?'더박스 아카데미':'');setRenewKey(crypto.randomUUID());setHistory([]);setError('');setMessage('');
  try{const r=await adminRequest(`/api/admin/students/${member.id}/history`);if(selection.current===member.id)setHistory(r.passes);}catch(e){setError(e instanceof Error?e.message:'이력을 불러오지 못했습니다.');}
 }
 async function saveTeachers(e:React.FormEvent){
  e.preventDefault();if(!selected)return;setLoading(true);setError('');
  try{await adminRequest(`/api/admin/students/${selected.id}/teachers`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:selected.revision,teacherIds})});closeMember();setMessage('담당 선생님을 저장했습니다. 다음 조회부터 담당 학생 범위가 반영됩니다.');await load();}
  catch(e){setError(e instanceof Error?e.message:'담당을 변경하지 못했습니다.');}finally{setLoading(false);}
 }
 async function saveBalance(e:React.FormEvent){
  e.preventDefault();if(!selected||remaining==='')return;setLoading(true);setError('');
  try{await adminRequest(`/api/admin/students/${selected.id}/balance`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:selected.revision,remainingCount:Number(remaining)})});closeMember();setMessage('잔여횟수를 수정했습니다. 연결된 시트에는 다음 동기화 때 반영됩니다.');await load();}
  catch(e){setError(e instanceof Error?e.message:'수정하지 못했습니다.');}finally{setLoading(false);}
 }
 async function renew(e:React.FormEvent){
  e.preventDefault();if(!selected)return;setLoading(true);setError('');
  try{await adminRequest(`/api/admin/students/${selected.id}/renew`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:selected.revision,previousPassId:selected.passId,operationKey:renewKey,course,purchaseMonths:Number(months),paidCount:Number(paid),remainingCount:Number(newRemaining)})});closeMember();setMessage('새 수강권을 등록했습니다. 기존 수강권과 홀딩 이력은 보관됩니다.');await load();}
  catch(e){setError(e instanceof Error?e.message:'재등록하지 못했습니다.');}finally{setLoading(false);}
 }
 async function createKey(){
  setLoading(true);setError('');try{const r=await adminRequest('/api/admin/sync/key',{method:'POST'});setSyncKey(r.connectionCode);setSync(old=>({lastSync:old?.lastSync||null,configured:true,manual:{connected:false,version:null,lastRun:null}}));}catch(e){setError(e instanceof Error?e.message:'키를 만들지 못했습니다.');}finally{setLoading(false);}
 }
 async function syncNow(){
  if(syncing)return;
  if(!sync?.manual?.connected){setTab('sync');closeMember();setMessage('사이트 동기화를 한 번 연결하면 이 버튼에서 바로 실행할 수 있습니다. 아래 연결 안내를 확인해주세요.');return;}
  setSyncing(true);setError('');setMessage('');
  try{const r=await adminRequest('/api/admin/sync/run',{method:'POST'});await load();if(r.run.state==='conflicts')setError(`일부 항목을 확인해주세요. 학생 ${r.run.checked}명 확인 · 변경 ${r.run.changed}명 · 확인 필요 ${r.run.conflicts}건. 시트의 앱_동기화로그에서 상세 내용을 확인할 수 있습니다.`);else setMessage(`동기화 완료 · 학생 ${r.run.checked}명 확인 · 변경 ${r.run.changed}명 · 충돌 0건`);}
  catch(e){await load();setError(e instanceof Error?e.message:'동기화를 완료하지 못했습니다.');}
  finally{setSyncing(false);}
 }
 const shown=members.filter(m=>
  [m.name,m.phone,m.className,m.teachers].some(s=>s?.includes(query))&&
  (courseFilter==='all'||courseType(m.course)===courseFilter)&&
  (teacherFilter==='all'||(teacherFilter==='unassigned'?!m.teachers:m.teachers?.includes(teacherFilter)))
 );
 const shownHolds=holds.filter(h=>(!date||h.classDate===date)&&(!query||h.name.includes(query)));
 const realMembers=members.filter(m=>!m.isTest);
 const grouped=groupByClass(shown);
 const summary=[
  {label:'전체 수강생',value:realMembers.length,icon:Users,accent:'bg-primary/10 text-primary'},
  {label:'아카데미',value:realMembers.filter(m=>courseType(m.course)==='academy').length,icon:GraduationCap,accent:'bg-indigo-50 text-indigo-700'},
  {label:'스터디',value:realMembers.filter(m=>courseType(m.course)==='study').length,icon:BookOpen,accent:'bg-emerald-50 text-emerald-700'},
  {label:'담당 미배정',value:realMembers.filter(m=>!m.teachers).length,icon:UserRound,accent:'bg-amber-50 text-amber-700'},
 ];
 const tabs=[{id:'students' as Tab,label:'학생 목록',icon:Users},{id:'holds' as Tab,label:'홀딩 내역',icon:PauseCircle},{id:'changes' as Tab,label:'횟수 변경 이력',icon:History},{id:'sync' as Tab,label:'구글 시트 연결',icon:Link2}];
 const count=(value:number|null)=>value===null?'확인 필요':`${value}회`;
 const shell='rounded-2xl border-border/70 shadow-sm';
 const field='h-11 rounded-xl';
 const activeHolds=shownHolds.filter(h=>!h.cancelledAt).length;
 const lastSync=sync?.lastSync?new Date(sync.lastSync).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'아직 동기화 내역이 없습니다';
 return <div className="w-full min-w-0 max-w-6xl mx-auto space-y-6" data-testid="member-admin">
  <Card className={`${shell} overflow-hidden border-t-4 border-t-primary`}>
   <CardContent className="p-5 md:p-6 flex flex-wrap items-center justify-between gap-5">
    <div className="flex items-center gap-4 min-w-0">
     <div className="hidden sm:flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Users className="h-7 w-7" aria-hidden="true" /></div>
     <div><p className="text-xs font-bold tracking-widest text-primary mb-1">THE BOX · 학원 운영</p><h2 className="text-2xl font-bold">회원 관리</h2><p className="mt-2 text-sm text-muted-foreground">반별 학생과 수강권, 홀딩을 한곳에서 관리하세요.</p></div>
    </div>
    <div className="flex flex-wrap items-center gap-3"><span className="inline-flex items-center gap-1.5 rounded-full bg-primary/5 px-3 py-2 text-sm font-medium text-primary"><ShieldCheck className="h-4 w-4" aria-hidden="true" />운영자 전용</span><Button variant="outline" className="rounded-xl" onClick={load} disabled={loading||syncing}>목록 새로고침</Button><Button className="rounded-xl" onClick={syncNow} disabled={loading||syncing} data-testid="button-sync-now"><RefreshCw className={`h-4 w-4 mr-2 ${syncing?'animate-spin':''}`} aria-hidden="true" />{syncing?'시트 동기화 중…':'지금 동기화'}</Button></div>
   </CardContent>
  </Card>

  <div className="rounded-xl border border-border/70 bg-card px-4 py-3 text-sm text-muted-foreground flex flex-wrap items-center justify-between gap-2" data-testid="sync-status"><span>{syncing?'구글 시트의 최신 정보를 가져오고 있습니다.':sync?.manual?.connected?'사이트 동기화 연결됨':'사이트 동기화 연결 필요'} · 최근 동기화: {lastSync}</span>{!sync?.manual?.connected&&<button className="font-semibold text-primary underline" onClick={()=>{setTab('sync');closeMember();}}>연결 방법 보기</button>}</div>

  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">{summary.map(item=><Card key={item.label} className={shell}><CardContent className="p-4 md:p-5 flex items-start justify-between gap-3"><div><p className="text-sm text-muted-foreground font-medium">{item.label}</p><p className="mt-2 flex flex-wrap items-baseline gap-1.5"><strong className="text-3xl font-bold tabular-nums">{loading&&!members.length?'—':item.value}</strong><span className="text-sm text-muted-foreground">명</span></p></div><div className={`p-2.5 rounded-xl ${item.accent}`}><item.icon className="h-5 w-5" aria-hidden="true" /></div></CardContent></Card>)}</div>

  <Card className={shell}><CardContent className="p-4 md:p-5 space-y-5">
   <div className="flex flex-wrap gap-1 rounded-xl bg-muted/70 p-1 w-fit max-w-full" role="tablist" aria-label="회원 관리 메뉴">{tabs.map(t=><Button key={t.id} role="tab" id={`member-tab-${t.id}`} aria-controls={`member-panel-${t.id}`} aria-selected={tab===t.id} className="rounded-lg" variant={tab===t.id?'default':'ghost'} onClick={()=>{setTab(t.id);closeMember();}}><t.icon className="h-4 w-4 mr-2" aria-hidden="true" />{t.label}</Button>)}</div>
   {(tab==='students'||tab==='holds')&&!selected&&<div className="flex flex-wrap items-end gap-4">
    <div className="space-y-2 flex-1 min-w-[180px] max-w-md"><Label htmlFor="member-search">{tab==='students'?'학생 찾기':'홀딩 찾기'}</Label><div className="relative"><Search className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" aria-hidden="true" /><Input id="member-search" className={`${field} pl-9`} placeholder={tab==='students'?'이름·전화번호·반·선생님 검색':'학생 이름 검색'} value={query} onChange={e=>setQuery(e.target.value)} /></div></div>
    {tab==='students'&&<>
     <div className="space-y-2"><Label htmlFor="member-course-filter">수강 유형</Label><div className="relative"><select id="member-course-filter" className="h-11 w-full min-w-[130px] appearance-none rounded-xl border border-input bg-background pl-3 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-ring" value={courseFilter} onChange={e=>setCourseFilter(e.target.value)}><option value="all">전체 수강 유형</option><option value="academy">아카데미</option><option value="study">스터디</option><option value="unknown">수강 유형 확인 필요</option></select><ChevronDown className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-muted-foreground" aria-hidden="true" /></div></div>
     <div className="space-y-2"><Label htmlFor="member-teacher-filter">담당 선생님</Label><div className="relative"><select id="member-teacher-filter" className="h-11 w-full min-w-[130px] appearance-none rounded-xl border border-input bg-background pl-3 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-ring" value={teacherFilter} onChange={e=>setTeacherFilter(e.target.value)}><option value="all">전체 선생님</option><option value="서영">서영 선생님</option><option value="지연">지연 선생님</option><option value="unassigned">담당 미배정</option></select><ChevronDown className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-muted-foreground" aria-hidden="true" /></div></div>
    </>}
    {tab==='holds'&&<div className="space-y-2"><Label htmlFor="admin-hold-date">수업 날짜</Label><Input id="admin-hold-date" type="date" className={`${field} w-auto`} value={date} onChange={e=>setDate(e.target.value)} /></div>}
    <label className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border/70 px-3 text-sm text-muted-foreground"><input type="checkbox" className="h-4 w-4 accent-primary" checked={includeTest} onChange={e=>setIncludeTest(e.target.checked)} />테스트 계정 포함</label>
   </div>}
  </CardContent></Card>

  {error&&<p role="alert" className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />{error}</p>}
  {message&&<p role="status" className="flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-800"><CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />{message}</p>}
  {loading&&!members.length&&<div className="rounded-2xl border border-border/70 bg-card p-10 text-center text-muted-foreground" role="status"><RefreshCw className="h-6 w-6 mx-auto mb-3 animate-spin text-primary" aria-hidden="true" />학생 정보를 불러오고 있습니다.</div>}

  {tab==='students'&&<section id="member-panel-students" role="tabpanel" aria-labelledby="member-tab-students" className="space-y-6">
   {!selected?<>
    <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm font-medium text-muted-foreground" data-testid="member-group-count">반별 학생 목록 {grouped.length}개 · 같은 반은 함께 표시하고, 일정은 학생별로 확인합니다.</p><span className="text-sm text-muted-foreground" data-testid="member-result-count">{shown.length}명 표시 중</span></div>
    <div className="space-y-6">{grouped.map(group=><section key={group.key} className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm" data-testid="member-class-section" aria-label={`${group.title} ${group.days} ${group.time} 학생 목록`}>
     <div className="border-b border-border/70 bg-gradient-to-r from-primary/5 to-card px-4 py-4 md:px-5 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3"><div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-card text-primary shadow-sm border border-primary/10"><BookOpen className="h-5 w-5" aria-hidden="true" /></div><div><h3 className="text-lg font-bold">{group.title}</h3><div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground"><span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />{group.days}</span><span className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" aria-hidden="true" />{group.time}</span>{group.course!==group.title&&<span>{group.course||'수강 유형 확인 필요'}</span>}</div></div></div>
      <span className="rounded-full border border-border/60 bg-card px-3 py-1.5 text-sm font-semibold">{group.students.length}명</span>
     </div>
     <div className="max-w-full overflow-x-auto" data-testid="member-table-scroll"><table className="w-full min-w-[1100px] border-collapse text-sm" data-testid="member-table">
      <caption className="sr-only">{group.title} {group.days} {group.time} 학생별 수강권 및 홀딩 현황</caption>
      <thead className="bg-muted/40 text-muted-foreground"><tr className="border-b border-border/60 text-left"><th scope="col" className="sticky left-0 z-20 min-w-[120px] bg-muted px-4 py-3.5 font-semibold border-r border-border/60">학생 이름</th><th scope="col" className="px-4 py-3.5 font-semibold">수업 요일·시간</th><th scope="col" className="px-4 py-3.5 font-semibold">연락처</th><th scope="col" className="px-4 py-3.5 font-semibold">담당 선생님</th><th scope="col" className="px-4 py-3.5 font-semibold text-center">결제 수강권</th><th scope="col" className="px-4 py-3.5 font-semibold text-center">남은 수업</th><th scope="col" className="px-4 py-3.5 font-semibold text-center">남은 홀딩</th><th scope="col" className="px-4 py-3.5 font-semibold text-right">학생 관리</th></tr></thead>
      <tbody className="divide-y divide-border/60">{group.students.map(m=>{
       const remainingRatio=m.paidCount!==null&&m.paidCount>0&&m.remainingCount!==null&&m.remainingCount<=m.paidCount?Math.round(m.remainingCount/m.paidCount*100):null;
       return <tr key={m.id} data-member-id={m.id} className="group even:bg-muted/10 hover:bg-primary/[0.025] transition-colors">
        <th scope="row" className="sticky left-0 z-10 min-w-[120px] border-r border-border/60 bg-card group-hover:bg-muted px-4 py-4 text-left align-middle font-semibold whitespace-nowrap">{m.name}{m.isTest&&<span className="block mt-1 text-xs font-medium text-muted-foreground">테스트 계정</span>}</th>
        <td className="px-4 py-4 align-middle whitespace-nowrap text-muted-foreground" data-testid="student-class-schedule"><p className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />{formatClassDays(m.classDays)}</p><p className="flex items-center gap-1.5 mt-1.5"><Clock3 className="h-3.5 w-3.5" aria-hidden="true" />{formatClassTime(m.classTime)}</p></td>
        <td className="px-4 py-4 align-middle whitespace-nowrap text-muted-foreground">{m.phone||<span className="inline-flex rounded-lg bg-amber-50 px-2.5 py-1.5 text-amber-800">번호 미등록</span>}</td>
        <td className="px-4 py-4 align-middle whitespace-nowrap"><span className={`inline-flex rounded-full px-3 py-1.5 font-medium ${m.teachers?'bg-primary/5 text-primary':'bg-amber-50 text-amber-800'}`}>{m.teachers||'미배정'}</span></td>
        <td className="px-4 py-4 align-middle text-center whitespace-nowrap"><strong className="text-base tabular-nums">{count(m.paidCount)}</strong><p className="mt-1 text-muted-foreground">{m.purchaseMonths===null?'개월수 확인 필요':`${m.purchaseMonths}개월 수강권`}</p></td>
        <td className="px-4 py-4 align-middle text-center whitespace-nowrap"><strong className={`text-base tabular-nums ${m.remainingCount!==null&&m.remainingCount<=2?'text-rose-700':''}`}>{count(m.remainingCount)}</strong>{remainingRatio!==null&&<div className="mx-auto mt-2 h-1.5 w-24 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={`${m.name} 수업 잔여 비율`} aria-valuenow={remainingRatio} aria-valuemin={0} aria-valuemax={100}><div className={`h-full rounded-full ${m.remainingCount!==null&&m.remainingCount<=2?'bg-rose-400':'bg-primary'}`} style={{width:`${remainingRatio}%`}} /></div>}</td>
        <td className="px-4 py-4 align-middle text-center whitespace-nowrap"><strong className="inline-flex rounded-lg bg-amber-50 px-2.5 py-1 text-base tabular-nums text-amber-800">{count(m.holding.remaining)}</strong><p className="mt-1 text-muted-foreground">전체 {count(m.holding.allowance)}</p></td>
        <td className="px-4 py-4 align-middle text-right"><Button variant="outline" size="sm" className="rounded-lg whitespace-nowrap min-h-11 md:min-h-9" onClick={()=>openMember(m)} disabled={loading} aria-label={`${m.name} 상세 관리`}><SlidersHorizontal className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />상세 관리</Button></td>
       </tr>;
      })}</tbody>
     </table></div>
    </section>)}</div>
    <p className="md:hidden text-sm text-muted-foreground">표를 좌우로 밀면 수강권 정보와 상세 관리를 볼 수 있습니다. 학생 이름은 고정되어 있습니다.</p>
    {!loading&&!shown.length&&<Card className={`${shell} border-dashed`}><CardContent className="py-12 text-center text-muted-foreground"><Users className="h-8 w-8 mx-auto mb-3 text-muted-foreground/60" aria-hidden="true" /><p>조건에 맞는 학생이 없습니다.</p><p className="text-sm mt-1">검색어나 수강 유형, 담당 선생님을 확인해주세요.</p><Button variant="outline" className="rounded-xl mt-4" onClick={()=>{setQuery('');setCourseFilter('all');setTeacherFilter('all');}}>검색 조건 초기화</Button></CardContent></Card>}
   </>:<>
    <Card className={`${shell} overflow-hidden`}><CardContent className="p-5 md:p-6 flex flex-wrap items-center justify-between gap-5"><div className="flex items-center gap-4"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary text-2xl font-bold shrink-0">{selected.name.slice(0,1)}</div><div><h3 className="text-xl font-bold">{selected.name}님{selected.isTest&&<span className="ml-2 text-sm text-muted-foreground">테스트</span>}</h3><p className="mt-1 text-sm text-muted-foreground">{selected.className||selected.course||'반 정보 확인 필요'}</p><div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground"><span className="inline-flex gap-1.5 items-center"><Phone className="h-3.5 w-3.5" aria-hidden="true" />{selected.phone||'전화번호 미등록'}</span><span className="inline-flex gap-1.5 items-center"><CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />{selected.classDays||'요일 확인 필요'} · {selected.classTime||'시간 확인 필요'}</span></div></div></div><Button variant="outline" className="rounded-xl" onClick={closeMember} disabled={loading}>목록으로</Button></CardContent></Card>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-4">{[{label:'현재 결제 수강권',value:count(selected.paidCount),note:`${selected.purchaseMonths??'—'}개월`,icon:CreditCard},{label:'남은 수업',value:count(selected.remainingCount),note:'현재 수강권 기준',icon:BookOpen},{label:'남은 홀딩',value:count(selected.holding.remaining),note:`전체 ${count(selected.holding.allowance)}`,icon:PauseCircle}].map(item=><Card key={item.label} className={shell}><CardContent className="p-5 flex items-start justify-between gap-3"><div><p className="text-sm text-muted-foreground">{item.label}</p><p className="text-2xl font-bold mt-2">{item.value}</p><p className="text-sm text-muted-foreground mt-1">{item.note}</p></div><div className="rounded-xl bg-primary/5 p-2.5 text-primary"><item.icon className="h-5 w-5" aria-hidden="true" /></div></CardContent></Card>)}</div>
    <Card className={shell}><CardHeader className="border-b border-border/60 bg-muted/20 rounded-t-2xl"><CardTitle className="text-lg flex items-center gap-2"><UserRound className="h-5 w-5 text-primary" aria-hidden="true" />담당 선생님 배정</CardTitle></CardHeader><CardContent className="p-5"><form onSubmit={saveTeachers} className="space-y-4"><div className="grid sm:grid-cols-2 gap-3">{[{id:'seoyoung',name:'서영'},{id:'jiyeon',name:'지연'}].map(t=><label key={t.id} className={`flex items-center gap-3 cursor-pointer rounded-xl border p-4 transition-colors ${teacherIds.includes(t.id)?'border-primary/30 bg-primary/5':'border-border/70 hover:bg-muted/30'}`}><input type="checkbox" className="h-4 w-4 accent-primary" checked={teacherIds.includes(t.id)} disabled={loading} onChange={e=>setTeacherIds(old=>e.target.checked?[...old,t.id]:old.filter(x=>x!==t.id))} /><span className="inline-flex h-9 w-9 rounded-full bg-card items-center justify-center text-primary font-semibold shadow-sm">{t.name.slice(0,1)}</span><span className="text-sm font-semibold">{t.name} 선생님</span></label>)}</div><p className="text-sm text-muted-foreground leading-relaxed">두 분을 선택하면 공동 담당입니다. 선택하지 않으면 선생님 계정의 담당 학생 목록에 표시되지 않습니다.</p><Button className="rounded-xl" disabled={loading}><Save className="h-4 w-4 mr-2" aria-hidden="true" />담당 선생님 저장</Button></form></CardContent></Card>
    <div className="grid lg:grid-cols-2 gap-5 items-start">
     <Card className={shell}><CardHeader className="border-b border-border/60 bg-muted/20 rounded-t-2xl"><CardTitle className="text-lg flex items-center gap-2"><SlidersHorizontal className="h-5 w-5 text-primary" aria-hidden="true" />잔여횟수 수정</CardTitle><p className="text-sm text-muted-foreground pt-1">현재 수강권의 남은 수업을 변경합니다.</p></CardHeader><CardContent className="p-5"><form onSubmit={saveBalance} className="space-y-4"><div className="space-y-2"><Label htmlFor="admin-remaining">남은 수업횟수</Label><Input id="admin-remaining" className={field} type="number" min="0" step="1" required value={remaining} onChange={e=>setRemaining(e.target.value)} /></div><p className="rounded-xl bg-muted/40 p-3.5 text-sm text-muted-foreground leading-relaxed">이번 수강권의 잔여횟수만 수정하며, 홀딩 한도는 그대로 유지됩니다.</p><Button className="rounded-xl" disabled={loading}><Save className="h-4 w-4 mr-2" aria-hidden="true" />잔여횟수 저장</Button></form></CardContent></Card>
     <Card className={shell}><CardHeader className="border-b border-border/60 bg-primary/[0.03] rounded-t-2xl"><CardTitle className="text-lg flex items-center gap-2"><CreditCard className="h-5 w-5 text-primary" aria-hidden="true" />새 수강권 재등록</CardTitle><p className="text-sm text-muted-foreground pt-1">결제 내용에 맞춰 새 수강권을 등록합니다.</p></CardHeader><CardContent className="p-5"><form onSubmit={renew} className="space-y-4"><div className="space-y-2"><Label htmlFor="renew-course">수강 유형</Label><div className="relative"><select id="renew-course" className="w-full h-11 appearance-none border border-input rounded-xl pl-3 pr-9 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring" required value={course} onChange={e=>setCourse(e.target.value)}><option value="" disabled>수강 유형 선택</option><option>더박스 아카데미</option><option>더박스 원어민 스터디</option></select><ChevronDown className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-muted-foreground" aria-hidden="true" /></div></div><div className="grid sm:grid-cols-2 gap-4"><div className="space-y-2"><Label htmlFor="renew-months">결제 개월수</Label><Input id="renew-months" className={field} type="number" min="1" max="36" required value={months} onChange={e=>setMonths(e.target.value)} /></div><div className="space-y-2"><Label htmlFor="renew-paid">결제 횟수</Label><Input id="renew-paid" className={field} type="number" min="1" required value={paid} onChange={e=>{setPaid(e.target.value);setNewRemaining(e.target.value);}} /></div></div><div className="space-y-2"><Label htmlFor="renew-remaining">새 수강권 시작 잔여횟수</Label><Input id="renew-remaining" className={field} type="number" min="0" required value={newRemaining} onChange={e=>setNewRemaining(e.target.value)} /></div><div className="rounded-xl bg-amber-50 p-3.5 space-y-1.5 text-sm"><p className="font-semibold text-amber-900 inline-flex items-center gap-2"><PauseCircle className="h-4 w-4" aria-hidden="true" />새 홀딩 한도 {course?`${Number(months)*(courseType(course)==='study'?2:1)}회`:'수강 유형 선택 필요'}</p><p className="text-amber-800 leading-relaxed">이전 잔여횟수는 자동 이월하지 않으며, 기존 수강권과 홀딩은 이력에 보관합니다.</p></div><Button className="rounded-xl" disabled={loading}><Plus className="h-4 w-4 mr-2" aria-hidden="true" />새 수강권 등록</Button></form></CardContent></Card>
    </div>
    <BalanceHistory memberId={selected.id} />
    <Card className={shell}><CardHeader className="border-b border-border/60 bg-muted/20 rounded-t-2xl"><CardTitle className="text-lg flex items-center gap-2"><History className="h-5 w-5 text-primary" aria-hidden="true" />수강권 이력</CardTitle></CardHeader><CardContent className="p-5 space-y-3">{history.length?history.map(p=><div key={p.passId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/10 p-4"><div><span className={`inline-flex rounded-full px-2.5 py-1 text-sm font-medium ${p.passId===selected.passId?'bg-primary/10 text-primary':'bg-muted text-muted-foreground'}`}>{p.passId===selected.passId?'현재 수강권':'이전 수강권'}</span><p className="mt-2 font-semibold">{p.course}</p></div><p className="text-sm text-muted-foreground">{p.purchaseMonths??'—'}개월 · 결제 {p.paidCount??'—'}회 · 잔여 <strong className="text-foreground">{p.remainingCount??'—'}회</strong></p></div>):<p className="text-sm text-muted-foreground">수강권 이력을 확인하고 있습니다.</p>}</CardContent></Card>
   </>}
  </section>}

  {tab==='holds'&&<section id="member-panel-holds" role="tabpanel" aria-labelledby="member-tab-holds" className="space-y-4">
   <div className="flex flex-wrap justify-between items-center gap-3"><p className="text-sm font-medium text-muted-foreground">신청·취소 내역을 함께 보관합니다.</p><div className="flex items-center gap-2 text-sm"><span className="rounded-full bg-amber-50 px-3 py-1.5 text-amber-800 font-medium">홀딩 {activeHolds}건</span><span className="rounded-full bg-muted px-3 py-1.5 text-muted-foreground">취소 {shownHolds.length-activeHolds}건</span></div></div>
   <div className="grid md:grid-cols-2 gap-4">{shownHolds.map(h=><Card key={h.id} className={`${shell} border-l-4 ${h.cancelledAt?'border-l-muted-foreground/30':'border-l-amber-400'}`}><CardContent className="p-5 space-y-3 text-sm"><div className="flex justify-between items-start gap-3"><div><p className="font-bold text-base">{h.name}</p><p className="text-muted-foreground mt-1 inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4" aria-hidden="true" />{h.classDate}</p></div><span className={`shrink-0 rounded-full px-3 py-1.5 font-medium ${h.cancelledAt?'bg-muted text-muted-foreground':'bg-amber-50 text-amber-800'}`}>{h.cancelledAt?'취소됨':'홀딩 확정'}</span></div><p className="text-muted-foreground">{h.course||'수강 유형 확인 필요'}</p>{h.reason&&<p className="rounded-xl bg-muted/30 px-3 py-2.5 break-words">{h.reason}</p>}{!h.cancelledAt&&<p className="text-amber-800">수업 횟수 차감 없음</p>}<p className="pt-2 border-t border-border/60 text-muted-foreground">신청: {new Date(h.requestedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})}</p></CardContent></Card>)}</div>
   {!loading&&!shownHolds.length&&<Card className={`${shell} border-dashed`}><CardContent className="py-12 text-center text-muted-foreground"><PauseCircle className="h-8 w-8 mx-auto mb-3" aria-hidden="true" /><p>해당하는 홀딩 신청이 없습니다.</p><p className="text-sm mt-1">학생 이름과 수업 날짜를 확인해주세요.</p></CardContent></Card>}
  </section>}

  {tab==='changes'&&<section id="member-panel-changes" role="tabpanel" aria-labelledby="member-tab-changes" className="space-y-4"><label className="inline-flex items-center gap-2 text-sm text-muted-foreground"><input type="checkbox" checked={includeTest} onChange={e=>setIncludeTest(e.target.checked)} />테스트 계정 포함</label><BalanceHistory includeTest={includeTest} /></section>}
  {tab==='sync'&&<section id="member-panel-sync" role="tabpanel" aria-labelledby="member-tab-sync" className="space-y-5">
   <Card className={shell} data-testid="manual-sync-setup"><CardHeader><CardTitle className="text-lg">사이트에서 동기화하기</CardTitle><p className="text-sm text-muted-foreground pt-1">한 번 연결하면 회원 관리의 ‘지금 동기화’ 버튼으로 구글 시트 정보를 반영할 수 있습니다.</p></CardHeader><CardContent className="space-y-4 text-sm"><ol className="list-decimal pl-5 space-y-3 leading-relaxed"><li><a href="/integration/apps-script.gs" target="_blank" rel="noreferrer" className="font-semibold text-primary underline">최신 연결 코드 열기</a>에서 전체 코드를 복사해 Apps Script의 기존 더박스 연결 코드 파일만 교체하고 저장합니다.</li><li>Apps Script 오른쪽 위 <strong>배포 → 새 배포 → 웹 앱</strong>을 선택합니다. 실행 사용자는 <strong>나</strong>, 접근 권한은 <strong>모든 사용자</strong>로 배포합니다. 이미 웹 앱을 배포했다면 배포 관리에서 새 버전으로 업데이트합니다.</li><li>함수 목록에서 <strong>connectTheBoxWebSync</strong>를 선택해 실행하고, 입력창에 배포 관리의 <strong>웹 앱 URL</strong>을 붙여넣습니다. 연결 완료 안내가 나오면 이 화면에서 목록 새로고침을 누릅니다.</li></ol><p className="rounded-xl bg-muted/40 p-3 leading-relaxed">동기화 실행은 운영자 로그인과 별도 연결 인증으로 보호됩니다. 자동 동기화 설정과 관계없이 버튼으로 실행할 수 있습니다.</p>{sync?.manual?.version&&<p>연결된 스크립트: {sync.manual.version}</p>}{sync?.manual?.lastRun&&<p className="text-muted-foreground">최근 실행: {({running:'진행 중',completed:'완료',conflicts:'일부 항목 확인 필요',busy:'다른 동기화 진행 중',failed:'실패',timeout:'응답 확인 필요'} as Record<string,string>)[sync.manual.lastRun.state]||'결과 확인 필요'}{sync.manual.lastRun.message?` · ${sync.manual.lastRun.message}`:''}</p>}</CardContent></Card>

   <Card className={shell}><CardContent className="p-5 md:p-6 flex flex-wrap items-center justify-between gap-4"><div className="flex gap-3 items-start"><div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700"><Link2 className="h-5 w-5" aria-hidden="true" /></div><div><h3 className="text-lg font-bold">구글 시트 연결</h3><p className="text-sm text-muted-foreground mt-1">마지막 동기화: {lastSync}</p></div></div><span className={`rounded-full px-3 py-1.5 text-sm font-medium ${sync?.configured?'bg-emerald-50 text-emerald-700':'bg-muted text-muted-foreground'}`}>{sync?.configured?'연결코드 발급됨':'연결 설정 전'}</span></CardContent></Card>
   <div className="grid lg:grid-cols-2 gap-5 items-start">
    <Card className={shell}><CardHeader className="border-b border-border/60 bg-muted/20 rounded-t-2xl"><CardTitle className="text-lg flex items-center gap-2"><Link2 className="h-5 w-5 text-primary" aria-hidden="true" />처음 연결하기</CardTitle></CardHeader><CardContent className="p-5 space-y-5 text-sm"><p className="text-muted-foreground leading-relaxed">시트와 앱의 학생 정보·잔여횟수를 동기화하고, 재등록과 홀딩 내역도 반영합니다. 양쪽에서 같은 값을 수정하면 충돌로 남겨 확인할 수 있습니다.</p><ol className="list-decimal pl-5 space-y-4 leading-relaxed marker:font-semibold marker:text-primary"><li>구글 시트의 <strong>확장 프로그램 → Apps Script</strong>를 엽니다.</li><li>새 스크립트 파일에 코드를 붙여넣고 저장한 뒤, 함수 목록에서 <strong>installTheBoxMenu</strong>를 선택해 실행하고 권한을 승인합니다.<a className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-border/70 px-3 py-2 font-medium text-primary hover:bg-muted/40" href="/integration/apps-script.gs" download="TheBox-Sync.gs"><Download className="h-4 w-4" aria-hidden="true" />연결 스크립트 다운로드</a></li><li>시트로 돌아와 새로고침한 뒤 <strong>더박스 연결 → 연결 설정</strong>을 실행합니다.</li><li>발급한 연결코드를 복사해 설정 창에 붙여넣습니다.</li><li>먼저 <strong>연결 확인 (읽기 전용)</strong>을 실행합니다. 검사를 통과하면 <strong>처음 동기화</strong> 후 <strong>자동 동기화 켜기</strong>를 선택합니다.</li></ol></CardContent></Card>
    <Card className={shell}><CardHeader className="border-b border-border/60 bg-primary/[0.03] rounded-t-2xl"><CardTitle className="text-lg flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />연결코드 관리</CardTitle></CardHeader><CardContent className="p-5 space-y-4 text-sm"><p className="text-muted-foreground leading-relaxed">연결코드는 Apps Script 속성에만 보관하세요. 시트 셀에 적거나 학생에게 공유하지 마세요.</p><Button className="rounded-xl" onClick={createKey} disabled={loading}><Plus className="h-4 w-4 mr-2" aria-hidden="true" />{sync?.configured?'연결코드 새로 발급':'연결코드 만들기'}</Button>{syncKey&&<div className="space-y-3 rounded-xl bg-muted/30 p-4"><Label htmlFor="sync-key">이번에 발급한 연결코드</Label><Input id="sync-key" className={field} type="password" autoComplete="off" readOnly value={syncKey} /><Button variant="outline" className="rounded-xl" onClick={()=>navigator.clipboard.writeText(syncKey)}><Copy className="h-4 w-4 mr-2" aria-hidden="true" />연결코드 복사</Button></div>}<p className="rounded-xl bg-amber-50 p-3.5 text-amber-800 leading-relaxed">새로 발급하면 기존 연결코드는 사용할 수 없습니다.</p></CardContent></Card>
   </div>
  </section>}
 </div>;
}
