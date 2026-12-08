import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {resolve} from 'node:path';
const app=resolve('artifacts/the-box-hub'),require=createRequire(app+'/package.json'),React=require('react'),Renderer=require('react-test-renderer'),{act}=Renderer;
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const directory=mkdtempSync(app+'/.topic-test-'),pdfMock=directory+'/pdf.ts',apiMock=directory+'/api.ts';
writeFileSync(pdfMock,`export {checkTopicPdf} from ${JSON.stringify(app+'/src/lib/topic-import.ts')}; export const readTopicPdf=(file)=>globalThis.__topicTest.read(file);`);
writeFileSync(apiMock,'export const uploadTopicPdf=(file,signal)=>globalThis.__topicTest.upload(file,signal);');
const esbuild=createRequire(require.resolve('vite/package.json'))('esbuild');
const bundle=esbuild.buildSync({entryPoints:[app+'/src/views/TopicAdmin.tsx'],bundle:true,write:false,format:'cjs',platform:'node',jsx:'automatic',tsconfig:app+'/tsconfig.json',external:['react','react-dom'],alias:{'@/lib/topic-pdf':pdfMock,'@/lib/content-api':apiMock}}).outputFiles[0].text;
writeFileSync(directory+'/view.cjs',bundle);const TopicAdmin=require(directory+'/view.cjs').default;
const session={title:'화·토요일 · 이전 수업',desc:'이전 설명',pdf:'/old.pdf',words:[['old','이전 단어']],phrases:[['old phrase','이전 표현']]};
const initial={sessions:[session],event:{title:'기존 이벤트',desc:'유지',date:'2026-12-11'}};
const parsed={title:'새 수업',subtitle:'New Topic',hasText:true,words:[['new','새 단어']],phrases:[['New phrase.','새 표현']]};
const file={name:'42. 새 수업.pdf',size:100};let view;
const element=(testid)=>view.root.findByProps({'data-testid':testid});
const button=text=>view.root.findAllByType('button').find(b=>b.children.join('').includes(text));
const drop=(index,files)=>element('topic-pdf-drop-'+index).props.onDrop({preventDefault(){},dataTransfer:{files}});
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
try{
 let readCalls=0,uploads=0,saved=[],release;
 globalThis.__topicTest={read:()=>{readCalls++;return new Promise(r=>{release=r;});},upload:async()=>{uploads++;return {id:'pdf-1',name:file.name,size:100,url:'/api/topic-documents/example',uploadedAt:''};}};
 await act(async()=>{view=Renderer.create(React.createElement(TopicAdmin,{topic:initial,revision:null,setTopic:async value=>{saved.push(value);return 0;}}));});
 await act(async()=>{drop(0,[file]);await tick();});assert.equal(button('변경사항 저장').props.disabled,true);assert.equal(readCalls,1);assert.equal(uploads,0);
 await act(async()=>{drop(0,[file]);await button('변경사항 저장').props.onClick();});assert.equal(readCalls,1);assert.equal(saved.length,0);
 await act(async()=>{release(parsed);await tick();});assert.equal(uploads,1);assert.equal(saved.length,0);assert.equal(button('변경사항 저장').props.disabled,false);
 assert.equal(view.root.findByProps({id:'topic-words-0'}).props.value,'new | 새 단어');
 await act(async()=>{view.root.findByProps({id:'topic-words-0'}).props.onChange({target:{value:'invalid draft'}});await tick();});
 await act(async()=>{await button('변경사항 저장').props.onClick();});assert.equal(saved.length,0);assert(view.root.findAllByProps({role:'alert'}).length>0);
 await act(async()=>{view.root.findByProps({id:'topic-words-0'}).props.onChange({target:{value:'custom | 직접 고친 단어'}});});
 await act(async()=>{await button('변경사항 저장').props.onClick();});assert.equal(saved.length,1);assert.equal(saved[0].sessions[0].title,'화·토요일 · 새 수업');assert.deepEqual(saved[0].sessions[0].words,[['custom','직접 고친 단어']]);assert.deepEqual(saved[0].event,initial.event);await act(async()=>view.unmount());
 // File-picker failure keeps the old attachment; scan fallback clears stale vocabulary.
 let mode='failure';globalThis.__topicTest={read:async()=>{if(mode==='scan')throw new Error('No text');return parsed;},upload:async()=>{uploads++;if(mode==='failure')throw new Error('업로드 테스트 실패');return {id:'scan',name:file.name,size:100,url:'/scan.pdf',uploadedAt:''};}};
 await act(async()=>{view=Renderer.create(React.createElement(TopicAdmin,{topic:initial,revision:null,setTopic:async value=>{saved.push(value);return 0;}}));});
 let before=uploads;await act(async()=>{drop(0,[{name:'notes.txt',size:10}]);drop(0,[{name:'large.pdf',size:10*1024*1024+1}]);drop(0,[file,file]);});assert.equal(uploads,before);
 await act(async()=>{view.root.findByProps({id:'topic-pdf-input-0'}).props.onChange({currentTarget:{files:[file],value:'file'}});await tick();});assert(view.root.findAllByType('a').some(a=>a.props.href==='/old.pdf'));assert.equal(view.root.findByProps({id:'topic-words-0'}).props.value,'old | 이전 단어');assert.equal(uploads,before+1);
 mode='scan';await act(async()=>{drop(0,[file]);await tick();});assert.equal(view.root.findByProps({id:'topic-words-0'}).props.value,'');assert(view.root.findAllByType('a').some(a=>a.props.href==='/scan.pdf'));await act(async()=>view.unmount());
 // Concurrent uploads to different lesson cards must preserve both results.
 const releases={};globalThis.__topicTest={read:f=>new Promise(r=>{releases[f.name]=r;}),upload:async f=>({id:f.name,name:f.name,size:100,url:'/uploaded/'+f.name,uploadedAt:''})};saved=[];
 const two={...initial,sessions:[session,{...session,title:'수요일 · 이전 수업'}]};
 await act(async()=>{view=Renderer.create(React.createElement(TopicAdmin,{topic:two,revision:null,setTopic:async value=>{saved.push(value);return 0;}}));});
 await act(async()=>{drop(0,[{name:'first.pdf',size:100}]);drop(1,[{name:'second.pdf',size:100}]);await tick();});
 await act(async()=>{releases['second.pdf']({...parsed,title:'두 번째'});await tick();});assert.equal(button('변경사항 저장').props.disabled,true);
 await act(async()=>{releases['first.pdf']({...parsed,title:'첫 번째'});await tick();});assert.equal(button('변경사항 저장').props.disabled,false);
 await act(async()=>{await button('변경사항 저장').props.onClick();});assert.equal(saved[0].sessions[0].pdf,'/uploaded/first.pdf');assert.equal(saved[0].sessions[1].pdf,'/uploaded/second.pdf');assert.equal(saved[0].sessions[1].title,'수요일 · 두 번째');await act(async()=>view.unmount());view=null;
 console.log('Passed: drag/drop and file selection, upload/save progress, duplicate-click guards, editable extracted content, invalid drafts, failed upload preservation, scanned PDF fallback and concurrent lesson uploads.');
}finally{if(view)await act(async()=>view.unmount());delete globalThis.__topicTest;rmSync(directory,{recursive:true,force:true});}
