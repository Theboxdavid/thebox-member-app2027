import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {pdfTextLines,parseTopicPdf,type PdfTextItem} from './topic-import';
export {checkTopicPdf,MAX_TOPIC_PDF_SIZE} from './topic-import';
export async function readTopicPdf(file:File){
 const pdfjs=await import('pdfjs-dist');pdfjs.GlobalWorkerOptions.workerSrc=workerUrl;
 const task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),useWorkerFetch:false,disableFontFace:true});
 try{
  const doc=await task.promise;if(doc.numPages>100)throw new Error('100페이지 이하의 수업 자료를 올려주세요.');
  const lines:string[]=[];
  for(let i=1;i<=doc.numPages;i++){const page=await doc.getPage(i),text=await page.getTextContent();lines.push(...pdfTextLines(text.items.filter(item=>'str' in item) as PdfTextItem[]));page.cleanup();}
  return parseTopicPdf(lines,file.name);
 }finally{await task.destroy();}
}
