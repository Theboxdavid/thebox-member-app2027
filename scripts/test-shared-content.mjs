import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import worker from '../dist/server/index.js';
import {localD1} from './local-d1.mjs';
import {localR2} from './local-r2.mjs';
const directory=mkdtempSync(tmpdir()+'/thebox-content-'),DB=localD1(directory+'/db.sqlite'),BUCKET=localR2(directory+'/media'),owner='content-test-owner';
async function req(path,{method='GET',body,form,admin,asOwner=false,origin,bucket=BUCKET,db=DB}={}){
 const headers={};if(body!==undefined)headers['Content-Type']='application/json';if(admin)headers['X-Thebox-Admin-Session']=admin;if(asOwner)headers['oai-authenticated-user-id']=owner;if(origin)headers.Origin=origin;
 const r=await worker.fetch(new Request('https://test.example'+path,{method,headers,...(form?{body:form}:body!==undefined?{body:JSON.stringify(body)}:{})}),{DB:db,BUCKET:bucket,OWNER_ONLY_SETUP:'1',ADMIN_LOGIN_ID:'3891',ADMIN_PASSWORD:'5816'});
 return {status:r.status,body:(r.headers.get('Content-Type')||'').includes('application/json')?await r.json():new Uint8Array(await r.arrayBuffer()),headers:r.headers};
}
try{
 const first=await req('/api/content');assert.equal(first.status,200);assert.equal(first.body.topicRevision,null);assert.equal(first.body.noticesRevision,null);assert.deepEqual(first.body.gallery,[]);
 assert.equal((await req('/api/admin/content/topic',{method:'PUT',body:{revision:null,value:first.body.topic}})).status,401);
 const admin=(await req('/api/admin/login',{method:'POST',body:{loginId:'3891',password:'5816'},asOwner:true})).body.sessionToken;
 const topic=structuredClone(first.body.topic);topic.sessions[0].title='Shared lesson from device A';
 assert.equal((await req('/api/admin/content/topic',{method:'PUT',body:{revision:null,value:topic},admin,asOwner:true,origin:'https://foreign.example'})).status,403);
 let r=await req('/api/admin/content/topic',{method:'PUT',body:{revision:null,value:topic},admin,asOwner:true});assert.equal(r.status,200);assert.equal(r.body.revision,0);
 assert.equal((await req('/api/admin/content/topic',{method:'PUT',body:{revision:null,value:first.body.topic},admin,asOwner:true})).status,409);
 const bad=structuredClone(topic);bad.sessions[0].pdf='javascript:alert(1)';assert.equal((await req('/api/admin/content/topic',{method:'PUT',body:{revision:0,value:bad},admin,asOwner:true})).status,400);
 const simultaneous=await Promise.all(['B','C'].map(x=>req('/api/admin/content/topic',{method:'PUT',body:{revision:0,value:{...topic,event:{...topic.event,title:x}}},admin,asOwner:true})));assert.deepEqual(simultaneous.map(r=>r.status).sort(),[200,409]);
 const notice={id:'notice-test-1',title:'Shared notice',content:'Visible from another device',pinned:true,createdAt:new Date().toISOString()};
 assert.equal((await req('/api/admin/content/notices',{method:'PUT',body:{revision:null,value:[notice]},admin,asOwner:true})).status,200);
 const png=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jB1kAAAAASUVORK5CYII=','base64'));
 function upload(bytes=png,key='legacy-photo-key'){const form=new FormData();form.set('photo',new Blob([bytes],{type:'image/png'}),'image.png');form.set('caption','Shared photo');form.set('clientKey',key);return form;}
 assert.equal((await req('/api/admin/gallery',{method:'POST',form:upload(),admin,asOwner:true,bucket:null})).status,503);
 assert.equal((await req('/api/admin/gallery',{method:'POST',form:upload(new TextEncoder().encode('<svg onload="alert(1)"/>')),admin,asOwner:true})).status,400);
 assert.equal((await req('/api/admin/gallery',{method:'POST',form:upload()})).status,401);
 r=await req('/api/admin/gallery',{method:'POST',form:upload(),admin,asOwner:true});assert.equal(r.status,201);const photo=r.body.photo;assert(photo.src.startsWith('/api/media/'));assert(!photo.src.includes('base64'));
 const repeat=await req('/api/admin/gallery',{method:'POST',form:upload(),admin,asOwner:true});assert.equal(repeat.status,200);assert.equal(repeat.body.photo.id,photo.id);
 const content=await req('/api/content');assert.equal(content.body.topic.sessions[0].title,topic.sessions[0].title);assert.equal(content.body.notices[0].title,notice.title);assert.equal(content.body.gallery.length,1);
 const otherDB=localD1(directory+'/db.sqlite'),otherBucket=localR2(directory+'/media');const cold=await req('/api/content',{db:otherDB,bucket:otherBucket});assert.equal(cold.body.gallery[0].id,photo.id);const image=await req(photo.src,{db:otherDB,bucket:otherBucket});assert.equal(image.status,200);assert.equal(image.headers.get('Content-Type'),'image/png');assert.deepEqual(image.body,png);
 assert.equal((await req('/api/admin/gallery/'+photo.id,{method:'DELETE'})).status,401);
 assert.equal((await req('/api/admin/gallery/'+photo.id,{method:'DELETE',admin,asOwner:true,origin:'https://foreign.example'})).status,403);
 assert.equal((await req('/api/admin/gallery/'+photo.id,{method:'DELETE',admin,asOwner:true})).status,200);assert.equal((await req(photo.src)).status,404);assert.equal((await req('/api/content')).body.gallery.length,0);
 const current=(await req('/api/content')).body.noticesRevision;assert.equal((await req('/api/admin/content/notices',{method:'PUT',body:{revision:current,value:[]},admin,asOwner:true})).status,200);assert.deepEqual((await req('/api/content')).body.notices,[]);otherDB.sqlite.close();
 console.log('Passed: shared content across clients/restarts, owner-only writes, revision conflicts, safe links, persistent photo uploads, idempotent imports, rejected image types, deletion and CSRF checks.');
}finally{DB.sqlite.close();rmSync(directory,{recursive:true,force:true});}
