import React,{useEffect,useRef,useState} from 'react';
import {History,RefreshCw,AlertCircle,Search} from 'lucide-react';
import {adminRequest} from '@/lib/admin-api';
import {Card,CardContent,CardHeader,CardTitle} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
interface Entry{id:number;memberId:string;name:string;beforePassId:string|null;afterPassId:string|null;beforePaid:number|null;afterPaid:number|null;beforeRemaining:number|null;afterRemaining:number|null;source:string;changedAt:string;}
const labels:Record<string,string>={sheet:'구글 시트',admin_balance:'운영자 수정',admin_renew:'재등록',initial:'최초 등록',other:'기타 변경'};
const number=(value:number|null)=>value===null?'—':value+'회';
export default function BalanceHistory({memberId,includeTest=false}:{memberId?:string;includeTest?:boolean}){
 const [entries,setEntries]=useState<Entry[]>([]),[cursor,setCursor]=useState<number|null>(null),[query,setQuery]=useState(''),[busy,setBusy]=useState(true),[error,setError]=useState('');
 const sequence=useRef(0);
 async function load(before:number|null=null,version=sequence.current){setBusy(true);setError('');try{
  const params=new URLSearchParams();if(before)params.set('before',String(before));if(query&&!memberId)params.set('q',query);if(includeTest)params.set('includeTest','1');
  const r=await adminRequest((memberId?`/api/admin/students/${memberId}/balance-history`:'/api/admin/balance-history')+'?'+params);
  if(version!==sequence.current)return;setEntries(old=>before?[...old,...r.entries]:r.entries);setCursor(r.nextCursor);
 }catch(e){if(version===sequence.current)setError(e instanceof Error?e.message:'이력을 불러오지 못했습니다.');}finally{if(version===sequence.current)setBusy(false);}}
 useEffect(()=>{const version=++sequence.current;setBusy(true);setEntries([]);setCursor(null);const timer=setTimeout(()=>{void load(null,version);},query?250:0);return()=>{clearTimeout(timer);++sequence.current;};},[memberId,includeTest,query]);
 return <Card className="rounded-2xl border-border/70 shadow-sm overflow-hidden" data-testid="balance-history"><CardHeader className="border-b border-border/60 bg-muted/20"><div className="flex flex-wrap items-center justify-between gap-3"><CardTitle className="text-lg flex items-center gap-2"><History className="h-5 w-5 text-primary" aria-hidden="true" />횟수 변경 이력</CardTitle><Button variant="outline" className="rounded-xl" disabled={busy} onClick={()=>load()}><RefreshCw className="h-4 w-4" aria-hidden="true" />새로고침</Button></div><p className="text-sm text-muted-foreground pt-1">이 기능 적용 이후의 변경부터 기록됩니다. 모든 시각은 한국 시간입니다.</p></CardHeader><CardContent className="p-4 md:p-5 space-y-4">
  {!memberId&&<div className="relative max-w-md"><Search className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" aria-hidden="true" /><Input className="h-11 rounded-xl pl-9" aria-label="횟수 변경 학생 검색" placeholder="학생 이름으로 이력 검색" value={query} onChange={e=>setQuery(e.target.value)} /></div>}
  {error&&<p role="alert" className="flex gap-2 text-sm text-red-700 rounded-xl bg-red-50 p-3"><AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />{error}</p>}
  {busy&&!entries.length&&<p role="status" className="py-6 text-center text-sm text-muted-foreground">변경 이력을 불러오는 중…</p>}
  {!busy&&!entries.length&&!error&&<p className="py-8 text-center text-sm text-muted-foreground">아직 기록된 횟수 변경이 없습니다.</p>}
  <ul className="space-y-3">{entries.map(e=><li key={e.id} className="rounded-xl border border-border/60 p-4 space-y-3" data-testid="balance-history-entry"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap items-center gap-2"><strong>{e.name}</strong><span className={`rounded-full px-2.5 py-1 text-sm ${e.source==='sheet'?'bg-amber-50 text-amber-800':e.source==='admin_renew'?'bg-emerald-50 text-emerald-800':'bg-primary/5 text-primary'}`}>{labels[e.source]||labels.other}</span></div><time className="text-sm text-muted-foreground" dateTime={e.changedAt}>{new Date(e.changedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})}</time></div><div className="flex flex-wrap items-baseline gap-3"><span className="text-sm text-muted-foreground">남은 수업</span><span className="font-bold text-lg tabular-nums">{number(e.beforeRemaining)} → {number(e.afterRemaining)}</span></div>{e.beforePaid!==e.afterPaid&&<p className="text-sm text-muted-foreground">결제 횟수 {number(e.beforePaid)} → {number(e.afterPaid)}</p>}{e.beforePassId&&e.beforePassId!==e.afterPassId&&<p className="text-sm text-emerald-800">새 수강권으로 변경되었습니다.</p>}</li>)}</ul>
  {cursor&&<Button variant="outline" className="rounded-xl w-full" disabled={busy} onClick={()=>load(cursor)}>{busy?'불러오는 중…':'이전 변경 더 보기'}</Button>}
 </CardContent></Card>;
}
