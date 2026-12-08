import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const require=createRequire(import.meta.url),viteRequire=createRequire(require.resolve('vite/package.json',{paths:['./artifacts/the-box-hub']}));
const output=viteRequire('esbuild').buildSync({entryPoints:['artifacts/the-box-hub/src/lib/topic-import.ts'],write:false,bundle:true,format:'esm'}).outputFiles[0].text;
const parser=await import('data:text/javascript;base64,'+Buffer.from(output).toString('base64'));
const fixture=['THEBOX TOPIC','Having People Over','BACKGROUND','WORDS YOU MIGHT NEED','have someone over - 집에 초대하다 tidy up - 치우다 a housewarming - 집들이','show someone around - 집을 구경시켜 주다 bring something along - 뭔가 사 가다 make yourself at home - 편하게 있으세요','TRY THESE PHRASES',"Come over sometime, but give me a day's notice. - 언제 한번 오세요. 하루 전에만 말해 주시고요.",'Sorry about the mess. - 좀 어질러져 있어요.',"I've got an early start, so let's wrap up soon. - 제가 내일 일찍 나가서, 슬슬 정리할게요.",'AFTER TALK'];
const parsed=parser.parseTopicPdf(fixture,'47. 집에 초대한다는 것.pdf');assert.equal(parsed.words.length,6);assert.equal(parsed.phrases.length,3);assert.equal(parsed.title,'집에 초대한다는 것');assert.equal(parsed.words[1][0],'tidy up');assert.equal(parsed.words[1][1],'치우다');assert.equal(parsed.subtitle,'Having People Over');assert.equal(parser.titleWithSchedule('화·토요일 · 이전 수업','새 수업'),'화·토요일 · 새 수업');assert.equal(parser.titleWithSchedule('기존 수업','새 수업'),'새 수업');assert.deepEqual(parser.parseTopicPdf([],'scanned.pdf').words,[]);
assert.deepEqual(parser.textToPairs(parser.pairsToText(parsed.words),'단어'),parsed.words);assert.throws(()=>parser.textToPairs('incomplete','단어'),/영어 \| 뜻/);
const spaced=fixture.map(l=>/^[A-Z ]+$/.test(l)?l.replace(/\s/g,'').split('').join(' '):l);assert.equal(parser.parseTopicPdf(spaced,'lesson.pdf').words.length,6);assert.equal(parser.parseTopicPdf(spaced,'lesson.pdf').phrases.length,3);
const sorted=parser.pdfTextLines([{str:'right',transform:[1,0,0,10,100,20]},{str:'next line',transform:[1,0,0,10,10,10]},{str:'left',transform:[1,0,0,10,10,20]}]);assert.deepEqual(sorted,['left right','next line']);
assert.deepEqual(parser.pdfTextLines([{str:'2',width:5,transform:[1,0,0,8,10,20]},{str:'차',width:8,transform:[1,0,0,8,15,20]},{str:'회식',width:16,transform:[1,0,0,8,26,20]}]),['2차 회식']);
if(process.argv.length>2){
 const appRequire=createRequire(new URL('../artifacts/the-box-hub/package.json',import.meta.url)),pdfjs=await import(appRequire.resolve('pdfjs-dist/legacy/build/pdf.mjs'));
 for(const file of process.argv.slice(2)){
  const task=pdfjs.getDocument({data:new Uint8Array(readFileSync(file)),useWorkerFetch:false,disableFontFace:true});
  try{const doc=await task.promise,lines=[];for(let i=1;i<=doc.numPages;i++){const page=await doc.getPage(i),text=await page.getTextContent();lines.push(...parser.pdfTextLines(text.items.filter(x=>'str' in x)));}const result=parser.parseTopicPdf(lines,file.split('/').pop());assert.equal(result.words.length,6,file+' vocabulary');assert.equal(result.phrases.length,3,file+' phrases');console.log(JSON.stringify({file:file.split('/').pop(),title:result.title,subtitle:result.subtitle,words:result.words.length,phrases:result.phrases.length}));}finally{await task.destroy();}
 }
}
console.log('Passed: bilingual section extraction, multiple pairs on a line, PDF reading order, scheduled titles, editable pairs, scan fallback and real supplied PDFs when provided.');
