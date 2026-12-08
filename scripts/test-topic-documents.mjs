import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import worker from '../dist/server/index.js';
import {localD1} from './local-d1.mjs';
import {localR2} from './local-r2.mjs';
const directory=mkdtempSync(tmpdir()+'/thebox-topic-pdf-'),DB=localD1(directory+'/db.sqlite'),BUCKET=localR2(directory+'/files'),owner='topic-document-owner';
let admin;
const pdf=new TextEncoder().encode('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');
async function req(path,{method='GET',form,body,token=admin,asOwner=true,origin,bucket=BUCKET,db=DB}={}){
 const headers={};if(asOwner)headers['oai-authenticated-user-id']=owner;if(token)headers['X-Thebox-Admin-Session']=token;if(body!==undefined)headers['Content-Type']='application/json';if(origin)headers.Origin=origin;
 const response=await worker.fetch(new Request('https://test.example'+path,{method,headers,...(form?{body:form}:body!==undefined?{body:JSON.stringify(body)}:{})}),{DB:db,BUCKET:bucket,OWNER_ONLY_SETUP:'1',ADMIN_LOGIN_ID:'3891',ADMIN_PASSWORD:'5816'});
 return {status:response.status,headers:response.headers,body:method==='HEAD'?null:(response.headers.get('Content-Type')||'').includes('application/json')?await response.json():new Uint8Array(await response.arrayBuffer())};
}
const form=(bytes=pdf,name='수업 자료.pdf')=>{const data=new FormData();data.set('pdf',new Blob([bytes],{type:'application/pdf'}),name);return data;};
try{
 assert.equal((await req('/api/admin/topic-documents',{method:'POST',form:form(),token:null,asOwner:false})).status,401);
 admin=(await req('/api/admin/login',{method:'POST',body:{loginId:'3891',password:'5816'}})).body.sessionToken;assert(admin);
 assert.equal((await req('/api/admin/topic-documents',{method:'POST',form:form(),asOwner:false})).status,401);
 assert.equal((await req('/api/admin/topic-documents',{method:'POST',form:form(),origin:'https://foreign.example'})).status,403);
 assert.equal((await req('/api/admin/topic-documents',{method:'POST',form:form(),bucket:null})).status,503);
 assert.equal((await req('/api/admin/topic-documents',{method:'POST',form:form(new TextEncoder().encode('<html>not pdf</html>'))})).status,400);
 assert.equal((await req('/api/admin/topic-documents',{method:'POST',form:form(pdf,'notes.txt')})).status,400);
 assert.equal((await req('/api/admin/topic-documents',{method:'POST',form:form(new Uint8Array(10*1024*1024+1))})).status,413);
 let result=await req('/api/admin/topic-documents',{method:'POST',form:form()});assert.equal(result.status,201);const document=result.body.document;assert.equal(document.name,'수업 자료.pdf');assert(document.url.startsWith('/api/topic-documents/'));assert.equal(document.size,pdf.length);assert(!JSON.stringify(document).includes('object_key'));
 result=await req('/api/admin/topic-documents',{method:'POST',form:form(pdf,'다른 이름.pdf')});assert.equal(result.status,200);assert.equal(result.body.document.id,document.id);assert.equal(DB.sqlite.prepare('SELECT COUNT(*) n FROM topic_documents').get().n,1);
 result=await req(document.url,{asOwner:false,token:null});assert.equal(result.status,200);assert.equal(result.headers.get('Content-Type'),'application/pdf');assert(result.headers.get('Content-Disposition').includes("filename*=UTF-8''"));assert.deepEqual(result.body,pdf);assert.equal((await req(document.url,{method:'HEAD',asOwner:false,token:null})).status,200);
 assert.equal((await req('/api/topic-documents/00000000-0000-0000-0000-000000000000')).status,404);
 const initial=(await req('/api/content')).body;const topic=structuredClone(initial.topic);topic.sessions[0].pdf=document.url;
 assert.equal((await req('/api/admin/content/topic',{method:'PUT',body:{revision:null,value:topic}})).status,200);
 const otherDB=localD1(directory+'/db.sqlite'),otherBucket=localR2(directory+'/files');
 assert.equal((await req('/api/content',{db:otherDB,bucket:otherBucket,asOwner:false,token:null})).body.topic.sessions[0].pdf,document.url);assert.deepEqual((await req(document.url,{db:otherDB,bucket:otherBucket,asOwner:false,token:null})).body,pdf);otherDB.sqlite.close();
 // Failed metadata insertion removes the just-uploaded R2 object instead of leaving a broken attachment.
 const memoryBucket=localR2(),brokenDB={prepare(sql){if(sql.startsWith('INSERT OR IGNORE INTO topic_documents'))throw new Error('simulated metadata failure');return DB.prepare(sql);},batch:DB.batch};
 const {createRequire}=await import('node:module'),require=createRequire(import.meta.url),viteRequire=createRequire(require.resolve('vite/package.json',{paths:['./artifacts/the-box-hub']}));
 const source=viteRequire('esbuild').buildSync({stdin:{contents:"export {uploadTopicDocument} from './worker/topic-documents.js';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm'}).outputFiles[0].text;
 const {uploadTopicDocument}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
 const different=new TextEncoder().encode('%PDF-1.7\nother\n%%EOF');await assert.rejects(()=>uploadTopicDocument(brokenDB,memoryBucket,new Request('https://test.example',{method:'POST',body:form(different)})),/simulated metadata/);assert.equal(memoryBucket.memory.size,0);
 console.log('Passed: owner-only PDF uploads, content/size validation, idempotent storage, Korean filenames, anonymous GET/HEAD, persisted links across devices/restarts, cleanup on metadata failure and existing content revision protection.');
}finally{DB.sqlite.close();rmSync(directory,{recursive:true,force:true});}
