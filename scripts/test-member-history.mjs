import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
import {localD1} from './local-d1.mjs';
const DB=localD1(),owner='history-test-owner';
async function req(path,{body,admin,student,syncKey,asOwner=false}={}){
 const headers={};if(body!==undefined)headers['Content-Type']='application/json';if(admin)headers['X-Thebox-Admin-Session']=admin;if(student)headers['X-Thebox-Session']=student;if(syncKey)headers['X-Thebox-Sync-Key']=syncKey;if(asOwner)headers['oai-authenticated-user-id']=owner;
 const r=await worker.fetch(new Request('https://test.example'+path,{method:body===undefined?'GET':'POST',headers,...(body===undefined?{}:{body:JSON.stringify(body)})}),{DB,OWNER_ONLY_SETUP:'1',ADMIN_LOGIN_ID:'3891',ADMIN_PASSWORD:'5816'});return {status:r.status,body:await r.json()};
}
const admin=(await req('/api/admin/login',{body:{loginId:'3891',password:'5816'},asOwner:true})).body.sessionToken;
const {pbkdf2Sync}=await import('node:crypto');
const fixtures=[{id:'TEST-HISTORY',name:'테스트 학생',isTest:true,login:'3891',password:'8426'},{id:'SAMPLE-MEMBER',name:'샘플 회원',login:null}];
for(const f of fixtures){const salt='0123456789abcdef0123456789abcdef',hash=f.login?pbkdf2Sync(f.login+':'+f.password,Buffer.from(salt,'hex'),100000,32,'sha256').toString('hex'):null;const value={id:f.id,name:f.name,course:'더박스 아카데미',className:'샘플반',classDays:'월,수',classTime:'20:00',paidCount:24,remainingCount:12,purchaseMonths:3,passId:'pass-'+f.id,...(f.isTest?{isTest:true}:{})};const data=JSON.stringify(value);const baseline=JSON.stringify({...value,phone:null,teachers:null,status:null});DB.sqlite.prepare('INSERT INTO member_profiles (id,name,login_id,salt,password_hash,data_json,baseline_json,updated_at) VALUES (?,?,?,?,?,?,?,?)').run(f.id,f.name,f.login,f.login?salt:null,hash,data,baseline,new Date().toISOString());DB.sqlite.prepare('INSERT INTO member_passes (id,member_id,data_json,created_at,operation_key) VALUES (?,?,?,?,?)').run(value.passId,f.id,data,new Date().toISOString(),'fixture:'+f.id);}
const login=await req('/api/student/login',{body:{loginId:'3891',password:'8426'}}),student=login.body.sessionToken,self=login.body.student;
// Discard only fixture seed events in this isolated in-memory test database.
DB.sqlite.exec('DELETE FROM member_balance_audit');
assert.equal((await req('/api/admin/balance-history',{student})).status,401);
let selected=(await req('/api/admin/students?includeTest=1',{admin,asOwner:true})).body.students.find(s=>s.id===self.id);
assert.equal((await req(`/api/admin/students/${self.id}/balance`,{admin,asOwner:true,body:{revision:selected.revision,remainingCount:11}})).status,200);
let history=(await req(`/api/admin/students/${self.id}/balance-history`,{admin,asOwner:true})).body;assert.equal(history.entries.length,1);assert.equal(history.entries[0].source,'admin_balance');assert.equal(history.entries[0].beforeRemaining,12);assert.equal(history.entries[0].afterRemaining,11);
assert.equal((await req(`/api/admin/students/${self.id}/balance`,{admin,asOwner:true,body:{revision:selected.revision,remainingCount:10}})).status,409);
selected=(await req('/api/admin/students?includeTest=1',{admin,asOwner:true})).body.students.find(s=>s.id===self.id);
await req(`/api/admin/students/${self.id}/balance`,{admin,asOwner:true,body:{revision:selected.revision,remainingCount:11}});assert.equal((await req(`/api/admin/students/${self.id}/balance-history`,{admin,asOwner:true})).body.entries.length,1);
selected=(await req('/api/admin/students?includeTest=1',{admin,asOwner:true})).body.students.find(s=>s.id===self.id);
const renew={operationKey:'history-renew-operation',revision:selected.revision,previousPassId:selected.passId,course:'더박스 아카데미',purchaseMonths:3,paidCount:24,remainingCount:24};
assert.equal((await req(`/api/admin/students/${self.id}/renew`,{admin,asOwner:true,body:renew})).status,201);assert.equal((await req(`/api/admin/students/${self.id}/renew`,{admin,asOwner:true,body:renew})).status,200);
history=(await req(`/api/admin/students/${self.id}/balance-history`,{admin,asOwner:true})).body;assert.equal(history.entries.length,2);assert.equal(history.entries[0].source,'admin_renew');assert.equal(history.entries[0].beforeRemaining,11);assert.equal(history.entries[0].afterRemaining,24);assert.equal((await req('/api/admin/balance-history',{admin,asOwner:true})).body.entries.length,0);
const syncKey=JSON.parse((await req('/api/admin/sync/key',{admin,asOwner:true,body:{}})).body.connectionCode).syncKey;
let state=(await req('/api/sync/state',{syncKey})).body;let entry=state.students.find(s=>s.data.remainingCount>0);
let change={id:entry.id,baseRevision:entry.revision,data:{...entry.data,remainingCount:entry.data.remainingCount-1}};
assert.equal((await req('/api/sync/apply',{syncKey,body:{students:[change]}})).body.results[0].status,'updated');
let sheetHistory=(await req(`/api/admin/students/${entry.id}/balance-history`,{admin,asOwner:true})).body;assert.equal(sheetHistory.entries.length,1);assert.equal(sheetHistory.entries[0].source,'sheet');
state=(await req('/api/sync/state',{syncKey})).body;entry=state.students.find(s=>s.id===entry.id);assert.equal((await req('/api/sync/apply',{syncKey,body:{students:[{id:entry.id,baseRevision:entry.revision,data:entry.data}]}})).body.results[0].status,'unchanged');assert.equal((await req(`/api/admin/students/${entry.id}/balance-history`,{admin,asOwner:true})).body.entries.length,1);
assert.equal((await req('/api/admin/balance-history?q='+encodeURIComponent(entry.data.name),{admin,asOwner:true})).body.entries.length,1);assert.equal((await req('/api/admin/balance-history?q='+encodeURIComponent("' OR 1=1--"),{admin,asOwner:true})).body.entries.length,0);
assert.equal((await req('/api/admin/balance-history?before=-1',{admin,asOwner:true})).status,400);
for(let i=0;i<33;i++){const row=DB.sqlite.prepare('SELECT data_json FROM member_profiles WHERE id=?').get(entry.id),value=JSON.parse(row.data_json);value.remainingCount=i%2;DB.sqlite.prepare("UPDATE member_profiles SET data_json=?,last_operation='admin-balance:test' WHERE id=?").run(JSON.stringify(value),entry.id);}
const page=(await req(`/api/admin/students/${entry.id}/balance-history`,{admin,asOwner:true})).body;assert.equal(page.entries.length,30);assert(page.nextCursor);const older=(await req(`/api/admin/students/${entry.id}/balance-history?before=${page.nextCursor}`,{admin,asOwner:true})).body;assert(older.entries.length>0);assert(!older.entries.some(e=>page.entries.some(p=>p.id===e.id)));
const month=new Date(Date.now()+9*3600000).toISOString().slice(0,7),date=n=>month+'-'+String(n).padStart(2,'0');
const current=(await req('/api/student/me',{student})).body.student;
DB.sqlite.prepare('INSERT INTO member_attendance (id,member_id,class_date,pass_id,status,recorded_by,updated_at) VALUES (?,?,?,?,?,?,?)').run('own-present',self.id,date(1),self.passId,'present','admin',new Date().toISOString());
DB.sqlite.prepare('INSERT INTO member_attendance (id,member_id,class_date,pass_id,status,recorded_by,updated_at) VALUES (?,?,?,?,?,?,?)').run('own-absent',self.id,date(2),current.passId,'absent','admin',new Date().toISOString());
DB.sqlite.prepare('INSERT INTO member_attendance (id,member_id,class_date,pass_id,status,recorded_by,updated_at) VALUES (?,?,?,?,?,?,?)').run('other-present',entry.id,date(3),entry.data.passId,'present','admin',new Date().toISOString());
DB.sqlite.prepare('INSERT INTO member_holds (id,member_id,pass_id,class_date,requested_at,cancelled_at) VALUES (?,?,?,?,?,?)').run('own-hold',self.id,current.passId,date(2),new Date().toISOString(),null);
DB.sqlite.prepare('INSERT INTO member_holds (id,member_id,pass_id,class_date,requested_at,cancelled_at) VALUES (?,?,?,?,?,?)').run('cancelled-hold',self.id,current.passId,date(4),new Date().toISOString(),new Date().toISOString());
assert.equal((await req('/api/student/attendance?month='+month)).status,401);
const attendance=await req('/api/student/attendance?month='+month+'&memberId='+entry.id,{student});assert.equal(attendance.status,200);assert.deepEqual(attendance.body.counts,{present:1,absent:0,hold:1});assert.equal(attendance.body.records.length,2);assert.equal(attendance.body.records.find(r=>r.classDate===date(1)).isCurrentPass,false);assert(!attendance.body.records.some(r=>r.classDate===date(3)));assert.equal((await req('/api/student/attendance?month=2026-13',{student})).status,400);
assert.equal((await req('/api/student/me',{student})).body.student.remainingCount,24);assert.equal((await req(`/api/admin/students/${self.id}/balance-history`,{admin,asOwner:true})).body.entries.length,2);
DB.sqlite.close();console.log('Passed: immutable balance events for admin/sheet/renewals, no duplicate/no-op events, audit filtering/pagination, own monthly attendance only, hold precedence, cancelled holds and unchanged balances.');
