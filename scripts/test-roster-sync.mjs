import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {localD1} from './local-d1.mjs';
const require=createRequire(import.meta.url),viteRequire=createRequire(require.resolve('vite/package.json',{paths:['./artifacts/the-box-hub']}));
const source=viteRequire('esbuild').buildSync({stdin:{contents:"export {applySync} from './worker/sync.js'; export {runManualSync,manualSyncStatus} from './worker/manual-sync.js'; export {applyReviewedRosterRepair} from './worker/roster-sync.js';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'}).outputFiles[0].text;
const {applySync,runManualSync,manualSyncStatus,applyReviewedRosterRepair}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const originalFetch=globalThis.fetch,version='2026-11-28.2';
const data=id=>({name:id,phone:null,course:'더박스 아카데미',className:'샘플반',classDays:'월,수',classTime:'20:00',paidCount:24,remainingCount:17,purchaseMonths:3,passId:'pass-'+id,status:'active',teachers:'지연 선생님'});
async function put(DB,id){const result=await applySync(DB,{students:[{id,baseRevision:null,data:data(id),sheetData:data(id)}]});assert.equal(result.results[0].status,'created');}
const row=(DB,id)=>DB.sqlite.prepare('SELECT * FROM member_profiles WHERE id=?').get(id);
const student=(DB,id)=>{const r=row(DB,id);return {id,baseRevision:r.revision,data:JSON.parse(r.data_json),sheetData:JSON.parse(r.data_json)};};
const inactive=(DB,id)=>JSON.parse(row(DB,id).data_json).status==='inactive';
async function database(){const DB=localD1();await DB.prepare('INSERT INTO app_settings (key,value) VALUES (?,?)').bind('manual_sync_config',JSON.stringify({url:'https://script.google.com/macros/s/AKfycb-roster-test-deployment/exec',token:'a'.repeat(64),version})).run();return DB;}
const result=(checked,state='completed')=>new Response(JSON.stringify({state,version,checked,changed:0,conflicts:state==='conflicts'?1:0,errors:[]}));
const databases=[];
try{
 // Successful snapshot, acknowledgment deduplication, concurrent edits and new
 // app records. Archive only unchanged members missing from the full sheet.
 const DB=await database();databases.push(DB);
 for(const id of ['keep-member','removed-member','concurrent-member','test-member'])await put(DB,id);
 DB.sqlite.prepare("UPDATE member_profiles SET data_json=json_set(data_json,'$.isTest',1) WHERE id='test-member'").run();
 DB.sqlite.prepare('INSERT INTO member_sessions (token_hash,member_id,expires_at) VALUES (?,?,?)').run('session-removed','removed-member',Date.now()+100000);
 DB.sqlite.prepare('INSERT INTO member_holds (id,member_id,pass_id,class_date,requested_at) VALUES (?,?,?,?,?)').run('hold-removed','removed-member','pass-removed-member','2099-01-01',new Date().toISOString());
 const financial=JSON.parse(row(DB,'removed-member').data_json),passBefore=DB.sqlite.prepare('SELECT * FROM member_passes WHERE member_id=?').all('removed-member');
 const auditBefore=DB.sqlite.prepare("SELECT count(*) n FROM member_balance_audit WHERE member_id='removed-member'").get().n;
 globalThis.fetch=async()=>{
  assert((await manualSyncStatus(DB)).lastRun.state==='running');
  assert(!JSON.stringify((await manualSyncStatus(DB)).lastRun).includes('baseline'));
  await applySync(DB,{students:[student(DB,'keep-member')]});
  await put(DB,'new-sheet-member');
  await applySync(DB,{students:[student(DB,'keep-member'),student(DB,'new-sheet-member')]});
  DB.sqlite.prepare("UPDATE member_profiles SET revision=revision+1 WHERE id='concurrent-member'").run();
  // Added after capture, but never uploaded: do not infer a source deletion.
  // Temporarily turn off receipt capture to model an administrator's creation.
  const saved=DB.sqlite.prepare("SELECT value FROM app_settings WHERE key='manual_sync_job'").get();
  DB.sqlite.prepare("UPDATE app_settings SET value=json_set(value,'$.state','paused') WHERE key='manual_sync_job'").run();await put(DB,'app-added-member');
  DB.sqlite.prepare("UPDATE app_settings SET value=? WHERE key='manual_sync_job'").run(saved.value);
  return result(2);
 };
 let run=(await runManualSync(DB)).run;assert.equal(run.archived,1);assert.equal(run.archiveSkipped,1);assert.equal(run.rosterReconciled,true);
 assert(inactive(DB,'removed-member'));for(const id of ['keep-member','new-sheet-member','concurrent-member','test-member','app-added-member'])assert(!inactive(DB,id));
 assert.equal(DB.sqlite.prepare("SELECT count(*) n FROM member_sessions WHERE member_id='removed-member'").get().n,0);
 assert.equal(DB.sqlite.prepare("SELECT count(*) n FROM member_holds WHERE member_id='removed-member'").get().n,1);
 assert.deepEqual(DB.sqlite.prepare('SELECT * FROM member_passes WHERE member_id=?').all('removed-member'),passBefore);
 const archived=JSON.parse(row(DB,'removed-member').data_json);for(const k of ['paidCount','remainingCount','purchaseMonths','passId'])assert.equal(archived[k],financial[k]);
 assert.equal(DB.sqlite.prepare("SELECT count(*) n FROM member_balance_audit WHERE member_id='removed-member'").get().n,auditBefore);
 assert.equal(JSON.parse(row(DB,'removed-member').baseline_json).status,'inactive');
 assert(!JSON.stringify(await manualSyncStatus(DB)).includes('receipt'));
 // A returning sheet row reactivates the same profile/pass, without duplicates.
 const returning=student(DB,'removed-member');returning.data.status=null;returning.sheetData.status=null;
 assert.equal((await applySync(DB,{students:[returning]})).results[0].status,'updated');assert(!inactive(DB,'removed-member'));
 // Partial, empty, conflicting, invalid or timed-out snapshots never archive.
 for(const scenario of ['missing-receipt','partial','empty','conflict','failed-batch','invalid-count','timeout']){
  const db=await database();databases.push(db);await put(db,'source-member');await put(db,'absent-member');
  globalThis.fetch=async()=>{
   if(scenario==='timeout'){const e=new Error('timeout');e.name='AbortError';throw e;}
   if(!['missing-receipt','empty'].includes(scenario))await applySync(db,{students:[student(db,'source-member')]});
   if(scenario==='failed-batch'){const bad=student(db,'source-member');bad.baseRevision=-1;await applySync(db,{students:[bad]});}
   return result(scenario==='empty'?0:['partial','invalid-count'].includes(scenario)?2:1,scenario==='conflict'?'conflicts':'completed');
  };
  run=(await runManualSync(db)).run;assert(!inactive(db,'absent-member'),scenario);assert(!run.rosterReconciled,scenario);
 }
 // Multiple batches plus repeated acknowledgments form one snapshot.
 const many=await database();databases.push(many);await put(many,'old-missing-member');
 globalThis.fetch=async()=>{
  const records=Array.from({length:105},(_,i)=>{const id='batch-member-'+i;return {id,baseRevision:null,data:data(id),sheetData:data(id)};});
  await applySync(many,{students:records.slice(0,100)});await applySync(many,{students:records.slice(100)});
  await applySync(many,{students:records.slice(0,4).map(s=>student(many,s.id))});return result(105);
 };
 run=(await runManualSync(many)).run;assert.equal(run.archived,1);assert.equal(run.rosterReconciled,true);
 // Reviewed one-off repair is revision guarded and cannot repeat after a later
 // reactivation, including when initialization runs in a fresh Worker isolate.
 const repair=await database();databases.push(repair);await put(repair,'reviewed-absent');await put(repair,'reviewed-present');
 const manifest={key:'synthetic-review',baseline:[{id:'reviewed-absent',revision:0}],present:['reviewed-present']};
 await applyReviewedRosterRepair(repair,manifest);assert(inactive(repair,'reviewed-absent'));
 const revived=student(repair,'reviewed-absent');revived.data.status='active';revived.sheetData.status='active';await applySync(repair,{students:[revived]});
 await applyReviewedRosterRepair(repair,manifest);assert(!inactive(repair,'reviewed-absent'));
 console.log('Passed: full-roster removal, multi-batch receipts/ack deduplication, partial/error/empty/conflicting snapshots, revision guards, new records, test accounts, session revocation, preserved passes/holds/balances/audit, returning members and one-time reviewed repair.');
}finally{globalThis.fetch=originalFetch;for(const DB of databases)DB.sqlite.close();}
