import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
import {localD1} from './local-d1.mjs';

const DB=localD1(),owner='snapshot-test-owner';
let admin=null,key=null;
async function req(path,body){
 const headers={'oai-authenticated-user-id':owner,'Content-Type':'application/json'};
 if(admin)headers['X-Thebox-Admin-Session']=admin;
 if(key)headers['X-Thebox-Sync-Key']=key;
 const response=await worker.fetch(new Request('https://test.example'+path,{method:body===undefined?'GET':'POST',headers,...(body===undefined?{}:{body:JSON.stringify(body)})}),{DB,OWNER_ONLY_SETUP:'1',ADMIN_LOGIN_ID:'3891',ADMIN_PASSWORD:'5816'});
 return {status:response.status,body:await response.json()};
}
try{
 admin=(await req('/api/admin/login',{loginId:'3891',password:'5816'})).body.sessionToken;
 key=JSON.parse((await req('/api/admin/sync/key',{})).body.connectionCode).syncKey;
 const id='SNAPSHOT-TEST-MEMBER',data={name:'동기화 샘플',phone:null,course:'더박스 아카데미',className:'샘플반',classDays:'월,수',classTime:'20:00',paidCount:24,remainingCount:12,purchaseMonths:3,passId:'snapshot-test-pass',status:'active',teachers:null};
 let result=await req('/api/sync/apply',{students:[{id,baseRevision:null,data,sheetData:data}]});
 assert.equal(result.body.results[0].status,'created');
 const read=async()=>(await req('/api/sync/state')).body.students.find(s=>s.id===id);
 let current=await read();
 assert.equal((await req(`/api/admin/students/${id}/balance`,{revision:current.revision,remainingCount:11})).status,200);
 current=await read();assert.equal(current.data.remainingCount,11);assert.equal(current.baseline.remainingCount,12);
 const revision=current.revision;
 for(let i=0;i<2;i++){
  // The cell still contains 12: the previous run could not write the operator's 11.
  result=await req('/api/sync/apply',{students:[{id,baseRevision:current.revision,data:current.data,sheetData:{...current.data,remainingCount:12}}]});
  assert.equal(result.body.results[0].status,'unchanged');current=await read();
  assert.equal(current.data.remainingCount,11);assert.equal(current.baseline.remainingCount,12);assert.equal(current.revision,revision);
 }
 const auditCount=()=>DB.sqlite.prepare('SELECT count(*) AS n FROM member_balance_audit WHERE member_id=?').get(id).n;
 const before= auditCount();
 // The next run sees 11 in the sheet and acknowledges that it was written.
 result=await req('/api/sync/apply',{students:[{id,baseRevision:current.revision,data:current.data,sheetData:current.data}]});
 assert.equal(result.body.results[0].status,'updated');current=await read();
 assert.equal(current.data.remainingCount,11);assert.equal(current.baseline.remainingCount,11);assert.equal(auditCount(),before);
 // Older installed scripts remain compatible until the replacement is installed.
 result=await req('/api/sync/apply',{students:[{id,baseRevision:current.revision,data:{...current.data,remainingCount:10}}]});
 assert.equal(result.body.results[0].status,'updated');current=await read();assert.equal(current.data.remainingCount,10);assert.equal(current.baseline.remainingCount,10);
 result=await req('/api/sync/apply',{students:[{id,baseRevision:current.revision,data:current.data,sheetData:{...current.data,purchaseMonths:-1}}]});
 assert.equal(result.body.results[0].status,'conflict');assert.equal((await read()).data.remainingCount,10);
 console.log('Passed: deferred app edits retain the original sheet baseline, repeated retries do not change revisions or balances, acknowledgments add no credit audit, legacy scripts remain compatible, invalid snapshots are rejected.');
}finally{DB.sqlite.close();}
