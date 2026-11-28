import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import worker from '../dist/server/index.js';
import {localD1} from './local-d1.mjs';
const DB=localD1(),owner='inactive-test-owner';let admin=null,key=null,student=null;
async function req(path,body,token=admin){const headers={'Content-Type':'application/json','oai-authenticated-user-id':owner};if(token)headers[token===admin?'X-Thebox-Admin-Session':'X-Thebox-Session']=token;if(key)headers['X-Thebox-Sync-Key']=key;const r=await worker.fetch(new Request('https://test.example'+path,{method:body===undefined?'GET':'POST',headers,...(body===undefined?{}:{body:JSON.stringify(body)})}),{DB,OWNER_ONLY_SETUP:'1',ADMIN_LOGIN_ID:'3891',ADMIN_PASSWORD:'5816'});return {status:r.status,body:await r.json()};}
try{
 admin=(await req('/api/admin/login',{loginId:'3891',password:'5816'})).body.sessionToken;
 key=JSON.parse((await req('/api/admin/sync/key',{})).body.connectionCode).syncKey;
 const id='INACTIVE-SAMPLE',passId='inactive-sample-pass',data={name:'보관 샘플',phone:'01060838426',course:'더박스 아카데미',className:'샘플반',classDays:'월,수',classTime:'20:00',teachers:'서영 선생님',paidCount:24,remainingCount:17,purchaseMonths:3,status:'active',passId};
 assert.equal((await req('/api/sync/apply',{students:[{id,baseRevision:null,data,sheetData:data}]})).body.results[0].status,'created');
 student=(await req('/api/student/login',{loginId:'6083',password:'8426'})).body.sessionToken;assert(student);
 const date=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
 assert.equal((await req(`/api/admin/students/${id}/attendance`,{classDate:date,status:'present',revision:null})).status,201);
 DB.sqlite.prepare('INSERT INTO member_holds (id,member_id,pass_id,class_date,requested_at) VALUES (?,?,?,?,?)').run('inactive-hold',id,passId,'2099-01-01',new Date().toISOString());
 const audit=()=>DB.sqlite.prepare('SELECT COUNT(*) n FROM member_balance_audit WHERE member_id=?').get(id).n;
 const count=audit(),initialPasses=(await req(`/api/admin/students/${id}/history`)).body.passes;
 const require=createRequire(import.meta.url),viteRequire=createRequire(require.resolve('vite/package.json',{paths:['./artifacts/the-box-hub']}));
 const source=viteRequire('esbuild').buildSync({stdin:{contents:"export {attendanceRoster,attendanceHistory,markAttendance} from './worker/attendance.js';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'}).outputFiles[0].text;
 const {attendanceRoster,attendanceHistory,markAttendance}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
 assert((await attendanceRoster(DB,'seoyoung',date)).students.some(s=>s.id===id));
 let current=(await req('/api/sync/state')).body.students.find(s=>s.id===id);
 let result=await req('/api/sync/apply',{students:[{id,baseRevision:current.revision,data:{...data,status:'inactive'},sheetData:{...data,status:'inactive'}}]});assert.equal(result.body.results[0].status,'updated');
 assert(!(await req('/api/admin/students')).body.students.some(s=>s.id===id));
 const archived=(await req('/api/admin/students?includeInactive=1')).body.students.find(s=>s.id===id);assert.equal(archived.status,'inactive');assert.equal(archived.remainingCount,17);
 assert(!(await req('/api/admin/attendance?date='+date)).body.students.some(s=>s.id===id));assert(!(await attendanceRoster(DB,'seoyoung',date)).students.some(s=>s.id===id));
 assert.equal((await markAttendance(DB,id,'seoyoung',{classDate:date,status:'absent',revision:0})).status,409);
 assert.equal((await attendanceHistory(DB,id,'seoyoung')).records.length,1);
 assert.equal((await req('/api/student/me',undefined,student)).status,401);assert.equal((await req('/api/student/login',{loginId:'6083',password:'8426'})).status,401);
 current=(await req('/api/sync/state')).body.students.find(s=>s.id===id);assert.equal(current.data.status,'inactive');assert.equal(current.baseline.status,'inactive');assert((await req('/api/sync/state')).body.holds.some(h=>h.memberId===id));
 assert.deepEqual((await req(`/api/admin/students/${id}/history`)).body.passes.map(p=>[p.passId,p.paidCount,p.remainingCount]),initialPasses.map(p=>[p.passId,p.paidCount,p.remainingCount]));assert.equal(audit(),count);
 result=await req('/api/sync/apply',{students:[{id,baseRevision:current.revision,data:{...data,status:'inactive'}}]});assert.equal(result.body.results[0].status,'unchanged');
 result=await req('/api/sync/apply',{students:[{id,baseRevision:current.revision,data,sheetData:data}]});assert.equal(result.body.results[0].status,'updated');
 assert((await req('/api/admin/students')).body.students.some(s=>s.id===id));assert((await attendanceRoster(DB,'seoyoung',date)).students.some(s=>s.id===id));assert.equal((await req('/api/student/login',{loginId:'6083',password:'8426'})).status,200);assert.equal(audit(),count);
 console.log('Passed: inactive members hidden from current lists and teacher/admin attendance, archived admin lookup, preserved passes/holds/attendance/credits, blocked login and existing sessions, sync restoration without duplicates or credit audit changes.');
}finally{DB.sqlite.close();}
