import React,{useState} from 'react';
import {CloudUpload,AlertCircle,X} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {DEFAULT_TOPIC} from '@/data/defaults';
import {loadTopic,loadNotices,loadGallery} from '@/lib/storage';
import {SharedContent,writeSharedContent,uploadSharedPhoto} from '@/lib/content-api';
const KEY='thebox-shared-content-imported-v1';
export default function LegacyContentImport({shared,onRefresh}:{shared:SharedContent;onRefresh:()=>Promise<void>}){
 const [legacy]=useState(()=>{try{if(localStorage.getItem(KEY))return null;const topic=loadTopic(),notices=loadNotices(),gallery=loadGallery();const changed=JSON.stringify(topic)!==JSON.stringify(DEFAULT_TOPIC);return changed||notices.length||gallery.length?{topic:changed?topic:null,notices,gallery}:null;}catch{return null;}});
 const [hidden,setHidden]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 if(!legacy||hidden)return null;
 const dismiss=()=>{try{localStorage.setItem(KEY,'1');}catch{}setHidden(true);};
 async function migrate(){setBusy(true);setError('');try{
  if(legacy!.topic&&shared.topicRevision===null)await writeSharedContent('topic',legacy!.topic,null);
  if(legacy!.notices.length&&shared.noticesRevision===null)await writeSharedContent('notices',legacy!.notices,null);
  for(const photo of [...legacy!.gallery].reverse())await uploadSharedPhoto(photo);
  await onRefresh();dismiss();
 }catch(e){setError(e instanceof Error?e.message:'가져오지 못했습니다. 다시 시도해주세요.');await onRefresh().catch(()=>{});}finally{setBusy(false);}}
 return <section className="mb-6 rounded-2xl border border-primary/20 bg-primary/5 p-5 space-y-3" aria-label="이전 브라우저 자료 가져오기"><div className="flex items-start justify-between gap-4"><div><h2 className="font-bold flex items-center gap-2"><CloudUpload className="h-5 w-5 text-primary" aria-hidden="true" />이 기기에 저장된 자료가 있어요</h2><p className="mt-2 text-sm text-muted-foreground">수업 주제 {legacy.topic?'있음':'없음'} · 공지 {legacy.notices.length}개 · 사진 {legacy.gallery.length}장</p></div><Button variant="ghost" size="icon" disabled={busy} onClick={dismiss} aria-label="가져오기 안내 닫기"><X className="h-4 w-4" /></Button></div><p className="text-sm leading-relaxed text-muted-foreground">가져오면 다른 기기와 회원도 볼 수 있습니다. 이미 공유 저장된 주제·공지는 유지하고 사진은 추가합니다. 기존 브라우저 자료는 보관됩니다.</p>{error&&<p role="alert" className="text-sm text-red-700 flex gap-2"><AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />{error}</p>}<Button className="rounded-xl" disabled={busy} onClick={migrate}>{busy?'자료 가져오는 중…':'공유 저장으로 가져오기'}</Button></section>;
}
