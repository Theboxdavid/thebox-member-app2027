import React,{useRef,useState,useEffect} from 'react';
import {UploadCloud,FileText,RefreshCw,CheckCircle2,ExternalLink} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {checkTopicPdf,readTopicPdf} from '@/lib/topic-pdf';
import {uploadTopicPdf,type TopicDocument} from '@/lib/content-api';
import {parseTopicPdf} from '@/lib/topic-import';

type Parsed=ReturnType<typeof parseTopicPdf>;
interface Props{index:number;url:string;disabled:boolean;onBusy:(busy:boolean)=>void;onUploaded:(document:TopicDocument,parsed:Parsed|null)=>void;}
export default function TopicPdfUpload({index,url,disabled,onBusy,onUploaded}:Props){
 const input=useRef<HTMLInputElement>(null),active=useRef(false),controller=useRef<AbortController|null>(null),alive=useRef(true),depth=useRef(0);
 const [drag,setDrag]=useState(false),[phase,setPhase]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[name,setName]=useState('');
 useEffect(()=>{alive.current=true;return ()=>{alive.current=false;controller.current?.abort();};},[]);
 async function receive(files:File[]){
  if(disabled||active.current)return;
  setError('');setNotice('');setDrag(false);depth.current=0;
  if(files.length!==1){setError('이 수업에 사용할 PDF 한 개를 올려주세요.');return;}
  const file=files[0];try{checkTopicPdf(file);}catch(e){setError(e instanceof Error?e.message:'파일을 확인해주세요.');return;}
  active.current=true;controller.current=new AbortController();onBusy(true);setPhase('PDF 내용 읽는 중…');
  try{
   let parsed:Parsed|null=parseTopicPdf([],file.name),readFailed=false;
   try{parsed=await readTopicPdf(file);}catch{readFailed=true;}
   if(!alive.current)return;
   setPhase('자료 올리는 중…');const document=await uploadTopicPdf(file,controller.current.signal);
   if(!alive.current)return;
   onUploaded(document,parsed);setName(document.name);
   const parts=[];if(parsed?.words.length)parts.push('필수 단어 '+parsed.words.length+'개');if(parsed?.phrases.length)parts.push('핵심 표현 '+parsed.phrases.length+'개');
   setNotice(parts.length?parts.join(' · ')+'를 가져왔습니다. 내용을 확인하고 변경사항을 저장해주세요.':readFailed||!parsed?.hasText?'PDF는 첨부했습니다. 글자를 읽지 못해 단어와 표현은 직접 입력해주세요.':'PDF는 첨부했습니다. 단어·표현 항목을 찾지 못해 직접 입력해주세요.');
  }catch(e){if(alive.current)setError(e instanceof Error?e.message:'PDF를 올리지 못했습니다. 다시 시도해주세요.');}
  finally{active.current=false;if(alive.current){setPhase('');onBusy(false);}}
 }
 const locked=disabled||!!phase;
 return <div className="space-y-3" data-testid={`topic-pdf-upload-${index}`}>
  <div className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${drag?'border-primary bg-primary/10':'border-border bg-muted/20'} ${locked?'opacity-60':''}`}
   onDragEnter={e=>{e.preventDefault();if(!locked){depth.current++;setDrag(true);}}}
   onDragOver={e=>{e.preventDefault();if(!locked)e.dataTransfer.dropEffect='copy';}}
   onDragLeave={e=>{e.preventDefault();depth.current=Math.max(0,depth.current-1);if(!depth.current)setDrag(false);}}
   onDrop={e=>{e.preventDefault();void receive(Array.from(e.dataTransfer.files));}} data-testid={`topic-pdf-drop-${index}`}>
   {phase?<RefreshCw className="mx-auto mb-3 h-8 w-8 animate-spin text-primary" aria-hidden="true" />:<UploadCloud className="mx-auto mb-3 h-8 w-8 text-primary" aria-hidden="true" />}
   <p className="font-semibold">{phase||'수업 PDF를 여기에 끌어다 놓으세요'}</p>
   <p className="mt-1 text-sm text-muted-foreground">PDF 한 개 · 최대 10MB · 파일 선택도 가능합니다.</p>
   <Button type="button" variant="outline" className="mt-4" disabled={locked} onClick={()=>input.current?.click()}>PDF 파일 선택</Button>
   <input ref={input} id={`topic-pdf-input-${index}`} type="file" accept="application/pdf,.pdf" className="sr-only" tabIndex={-1} disabled={locked} aria-label={`수업 ${index+1} PDF 파일`} onChange={e=>{const files=Array.from(e.currentTarget.files||[]);e.currentTarget.value='';if(files.length)void receive(files);}} />
  </div>
  {phase&&<p className="text-sm text-primary" role="status">{phase}</p>}
  {error&&<p className="rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p>}
  {notice&&<p className="flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800" role="status"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{notice}</p>}
  {url&&<a href={url} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-2 text-sm font-medium text-primary underline"><FileText className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="truncate">{name||'현재 첨부된 PDF 열기'}</span><ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /></a>}
 </div>;
}
