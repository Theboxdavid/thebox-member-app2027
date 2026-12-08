export type BilingualPair=[string,string];
export const MAX_TOPIC_PDF_SIZE=10*1024*1024;
export function checkTopicPdf(file:{name:string;size:number}){
 if(!/\.pdf$/i.test(file.name))throw new Error('PDF 파일을 선택해주세요.');
 if(!file.size)throw new Error('빈 파일은 올릴 수 없습니다.');
 if(file.size>MAX_TOPIC_PDF_SIZE)throw new Error('PDF는 10MB 이하로 올려주세요.');
}
export interface PdfTextItem{str:string;transform:number[];height?:number;width?:number;}
export function pdfTextLines(items:PdfTextItem[]):string[]{
 const lines:{y:number;items:{x:number;str:string;width?:number;font:number}[]}[]=[];
 for(const item of items){if(!item.str.trim())continue;const x=item.transform[4]||0,y=item.transform[5]||0;let line=lines.find(l=>Math.abs(l.y-y)<2.5);if(!line){line={y,items:[]};lines.push(line);}line.items.push({x,str:item.str,width:item.width,font:Math.abs(item.transform[3])||item.height||8});}
 return lines.sort((a,b)=>b.y-a.y).map(line=>{
  const items=line.items.sort((a,b)=>a.x-b.x);let text='';
  items.forEach((item,index)=>{const previous=items[index-1],gap=previous&&previous.width!==undefined?item.x-previous.x-previous.width:Infinity;const separate=previous&&gap>Math.max(.6,Math.min(previous.font,item.font)*.16)&&!(/\s$/.test(text)||/^\s/.test(item.str));text+=(separate?' ':'')+item.str;});
  return text.replace(/\s+/g,' ').replace(/\s+([.,!?;:])/g,'$1').trim();
 });
}
const compact=(text:string)=>text.replace(/\s+/g,' ').trim();
// Designed headings are often returned as "W O R D S Y O U ..." by PDF.js.
const heading=(...labels:string[])=>new RegExp('^\\s*(?:'+labels.map(label=>label.replace(/\s/g,'').split('').map(c=>c.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('\\s*')).join('|')+')(?=\\s|[:：]|$)\\s*[:：]?\\s*','i');
function section(lines:string[],start:RegExp,end:RegExp):string{
 const index=lines.findIndex(l=>start.test(l));if(index<0)return '';
 const first=lines[index].replace(start,'').trim(),rest=[];
 if(first)rest.push(first);
 for(let i=index+1;i<lines.length&&!end.test(lines[i]);i++)rest.push(lines[i]);
 return compact(rest.join(' '));
}
function extractPairs(text:string):BilingualPair[]{
 const matches=[...text.matchAll(/([A-Za-z][A-Za-z0-9 \t'’"“”.,!?():;\/&+\-]*?)\s+[-–—]\s+/g)],pairs:BilingualPair[]=[];
 for(let i=0;i<matches.length;i++){
  const match=matches[i],english=compact(match[1]),meaning=compact(text.slice((match.index||0)+match[0].length,i+1<matches.length?matches[i+1].index:text.length)).replace(/[•·]+$/,'').trim();
  if(english&&meaning&&!pairs.some(p=>p[0].toLowerCase()===english.toLowerCase()))pairs.push([english,meaning]);
 }
 return pairs.slice(0,100);
}
export function parseTopicPdf(lines:string[],fileName:string){
 const words=extractPairs(section(lines,heading('WORDS YOU MIGHT NEED','필수 단어'),heading('TRY THESE PHRASES','KEY PHRASES','핵심 표현','AFTER TALK','THEBOX ENGLISH')));
 const phrases=extractPairs(section(lines,heading('TRY THESE PHRASES','KEY PHRASES','핵심 표현'),heading('AFTER TALK','THEBOX ENGLISH')));
 const titleLine=lines.findIndex(l=>heading('THEBOX TOPIC').test(l));
 const subtitle=titleLine>=0?compact(lines.slice(titleLine+1).find(l=>l.trim()&&!heading('BACKGROUND','EASY ENTRY').test(l))||''):'';
 const title=fileName.replace(/\.pdf$/i,'').replace(/^\s*\d+\s*[.)_\-]\s*/,'').replace(/_\s*/g,': ').trim().slice(0,200);
 return {title:title||subtitle,subtitle:subtitle.slice(0,3000),words,phrases,hasText:lines.some(l=>/[A-Za-z가-힣]/.test(l))};
}
export function titleWithSchedule(current:string,title:string){
 const prefix=current.split(' · ')[0];return /^[월화수목금토일·,\s/]+요일$/.test(prefix)?prefix+' · '+title:title;
}
export const pairsToText=(pairs:BilingualPair[])=>pairs.map(p=>p.join(' | ')).join('\n');
export function textToPairs(text:string,label:string):BilingualPair[]{
 const lines=text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
 if(lines.length>100)throw new Error(label+'은 100개 이하로 입력해주세요.');
 return lines.map((line,index)=>{const split=line.indexOf('|');if(split<1||!line.slice(split+1).trim())throw new Error(label+' '+(index+1)+'번째 줄을 영어 | 뜻 형식으로 입력해주세요.');return [line.slice(0,split).trim(),line.slice(split+1).trim()];});
}
