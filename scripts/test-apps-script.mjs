import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
class Sheet{
 constructor(rows=[]){this.rows=rows;}
 getLastRow(){return this.rows.length;}getLastColumn(){return Math.max(0,...this.rows.map(r=>r.length));}
 getRange(r,c,n=1,m=1){const sheet=this;return {
  getValues(){return Array.from({length:n},(_,i)=>Array.from({length:m},(_,j)=>sheet.rows[r-1+i]?.[c-1+j]??''));},
  getDisplayValues(){return this.getValues().map(row=>row.map(x=>String(x)));},
  setValue(value){return this.setValues([[value]]);},
  setValues(values){for(let i=0;i<values.length;i++){sheet.rows[r-1+i]??=[];for(let j=0;j<values[i].length;j++)sheet.rows[r-1+i][c-1+j]=values[i][j];}return this;},
 };}
 appendRow(row){this.rows.push(row);}clearContents(){this.rows=[];}setFrozenRows(){}
}
const columns=['이름','전화번호','수강반','반명','수업요일','수업시간','결제횟수','잔여횟수','개월','상태'];
const sheet=new Sheet([columns,['샘플학생','010-1234-5678','더박스 아카데미','샘플반','월,수','20:00',24,12,3,'active']]);
const sheets={'학생정보':sheet};
const data={name:'샘플학생',phone:'01012345678',course:'더박스 아카데미',className:'샘플반',classDays:'월,수',classTime:'20:00',paidCount:24,remainingCount:12,purchaseMonths:3,status:'active',passId:'initial-test-pass'};
let state={students:[{id:'TB-TEST-STUDENT',revision:0,data:{...data},baseline:{...data}}],holds:[]};let nextId=0;
const properties={THEBOX_URL:'https://test.example',THEBOX_SYNC_KEY:'x'};
const menu={addItem(){return this;},addSeparator(){return this;},addToUi(){return this;}};
let externalAuthorized=true;
let promptText='',promptButton='ok';
const alerts=[];let triggers=[{getHandlerFunction:()=> 'existingSheetAutomation'}];
const existingOnOpen=()=>{};
const context={console,JSON,Date,String,Number,Math,isFinite,Error,onOpen:existingOnOpen,
 ScriptApp:{AuthMode:{FULL:'FULL'},requireScopes:(mode,scopes)=>{assert.equal(mode,'FULL');assert(scopes.includes('https://www.googleapis.com/auth/script.external_request'));if(!externalAuthorized)throw new Error('AUTHORIZATION_REQUIRED');},getProjectTriggers:()=>[...triggers],deleteTrigger:t=>{triggers=triggers.filter(x=>x!==t);},newTrigger:name=>({forSpreadsheet(){return this;},onOpen(){return this;},create(){triggers.push({getHandlerFunction:()=>name});}})},
 SpreadsheetApp:{getActiveSpreadsheet:()=>ss,openById:()=>ss,getUi:()=>({createMenu:()=>menu,alert:(...args)=>alerts.push(args),prompt:()=>({getSelectedButton:()=>promptButton,getResponseText:()=>promptText}),Button:{OK:'ok'},ButtonSet:{OK:'ok',OK_CANCEL:'ok_cancel'}})},
 LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>properties[k],setProperty:(k,v)=>{properties[k]=v;}})},
 Utilities:{getUuid:()=>String(++nextId).padStart(12,'0')},
 UrlFetchApp:{fetch(url,options){let result;
  if(url.endsWith('/state'))result=structuredClone(state);
  else{
   const rows=JSON.parse(options.payload).students;result={results:[]};
   for(const row of rows){let s=state.students.find(s=>s.id===row.id);if(s){assert.equal(row.baseRevision,s.revision);s.data=structuredClone(row.data);s.baseline=structuredClone(row.sheetData||row.data);s.revision++;}else{s={id:row.id,revision:0,data:structuredClone(row.data),baseline:structuredClone(row.data)};state.students.push(s);}result.results.push({id:row.id,status:'updated',revision:s.revision});}
  }
  return {getContentText:()=>JSON.stringify(result),getResponseCode:()=>200};
 }},
};
const ss={getSheetByName:n=>sheets[n],insertSheet:n=>(sheets[n]=new Sheet()),getId:()=> 'test-sheet'};
vm.createContext(context);vm.runInContext(readFileSync(new URL('../artifacts/the-box-hub/public/integration/apps-script.gs',import.meta.url),'utf8'),context);
const sync=()=>context.syncTheBox();
const beforeInstall=JSON.stringify({rows:sheet.rows,state});
context.installTheBoxMenu();context.installTheBoxMenu();
assert.equal(context.onOpen,existingOnOpen);assert.equal(properties.THEBOX_SPREADSHEET_ID,'test-sheet');assert.equal(triggers.filter(t=>t.getHandlerFunction()==='onTheBoxOpen').length,1);assert(triggers.some(t=>t.getHandlerFunction()==='existingSheetAutomation'));assert.equal(JSON.stringify({rows:sheet.rows,state}),beforeInstall);
context.checkTheBoxConnection();assert.equal(JSON.stringify({rows:sheet.rows,state}),beforeInstall);assert(alerts.at(-1)[0].includes('연결 확인 완료'));
context.authorizeTheBoxConnection();assert.equal(JSON.stringify({rows:sheet.rows,state}),beforeInstall);
externalAuthorized=false;const alertsBefore=alerts.length,oldTriggers=[...triggers];
assert.throws(()=>context.checkTheBoxConnection(),/AUTHORIZATION_REQUIRED/);assert.throws(()=>context.authorizeTheBoxConnection(),/AUTHORIZATION_REQUIRED/);assert.throws(()=>context.enableTheBoxSync(),/AUTHORIZATION_REQUIRED/);assert.equal(alerts.length,alertsBefore);assert.deepEqual(triggers,oldTriggers);assert.equal(JSON.stringify({rows:sheet.rows,state}),beforeInstall);
externalAuthorized=true;const normalFetch=context.UrlFetchApp.fetch;context.UrlFetchApp.fetch=()=>{throw new Error('CONNECTION_FAILED');};assert.throws(()=>context.checkTheBoxConnection(),/CONNECTION_FAILED/);assert.equal(alerts.at(-1)[0],'연결 확인 실패');context.UrlFetchApp.fetch=normalFetch;

sync();assert.equal(state.students.length,1);assert.equal(sheet.rows[1][10],'TB-TEST-STUDENT');assert.equal(sheet.rows[1][11],'initial-test-pass');
sheet.rows[1][7]=11;sync();assert.equal(state.students[0].data.remainingCount,11);
state.students[0].data.remainingCount=8;state.students[0].revision++;sync();assert.equal(sheet.rows[1][7],8);
state.students[0].data.remainingCount=7;state.students[0].revision++;sheet.rows[1][7]=6;sync();assert.equal(sheet.rows[1][7],6);assert.equal(state.students[0].data.remainingCount,7);assert(sheets['앱_동기화로그'].rows.at(-1)[1].includes('충돌 1건'));
// Resolve conflict, then check that a renewed app pass is pulled before sheet edits are pushed.
sheet.rows[1][7]=8;state.students[0].data={...state.students[0].data,passId:'renewed-test-pass',purchaseMonths:2,paidCount:16,remainingCount:16};state.students[0].revision++;sync();assert.equal(sheet.rows[1][7],16);assert.equal(sheet.rows[1][8],2);assert.equal(sheet.rows[1][11],'renewed-test-pass');
sheet.rows.push(['새학생','-','더박스 아카데미','신규반','화,목','20:00',8,8,1,'active']);sync();const id=sheet.rows[2][10];assert(id.startsWith('TB-'));assert.equal(state.students.length,2);sync();assert.equal(sheet.rows[2][10],id);assert.equal(state.students.length,2);
assert(sheets['앱_홀딩내역']);
// Display formatting must not create a false conflict after a confirmed schedule correction.
state.students[0].baseline.classTime='18:30:00';state.students[0].data.classTime='20:00:00';sheet.rows[1][5]='20:00';sync();assert(!sheets['앱_동기화로그'].rows.at(-1)[1].includes('충돌 1건'));assert.equal(sheet.rows[1][5],'20:00');
assert(context.tbEqual_('수요일 / 월요일','월,수','classDays'));assert(context.tbEqual_('9:00','09:00:00','classTime'));assert(!context.tbEqual_('20:00','20:00:30','classTime'));
// A user may finish entering a phone/credits while the HTTP request is in flight.
for(const col of [1,6,7,8])sheet.rows[1][col]='';
Object.assign(state.students[0].data,{phone:null,paidCount:null,remainingCount:null,purchaseMonths:null});
state.students[0].baseline=structuredClone(state.students[0].data);
let editedDuringUpload=false;context.UrlFetchApp.fetch=(url,options)=>{
 const response=normalFetch(url,options);
 if(url.endsWith('/apply')&&!editedDuringUpload){editedDuringUpload=true;sheet.rows[1][1]='010-9876-5432';sheet.rows[1][6]=24;sheet.rows[1][7]=23;sheet.rows[1][8]=3;}
 return response;
};
sync();assert.equal(sheet.rows[1][1],'010-9876-5432');assert.equal(sheet.rows[1][6],24);assert.equal(sheet.rows[1][7],23);assert.equal(sheet.rows[1][8],3);
assert.equal(state.students[0].data.phone,null);assert.equal(state.students[0].data.remainingCount,null);
assert(sheets['앱_동기화로그'].rows.at(-1)[1].includes('입력한 값을 보존'));
context.UrlFetchApp.fetch=normalFetch;sync();assert.equal(state.students[0].data.phone,'01098765432');assert.equal(state.students[0].data.remainingCount,23);assert.equal(state.students[0].data.purchaseMonths,3);
// If a row is moved after the snapshot, never write its fields to the replacement row.
state.students[0].data.remainingCount=22;state.students[0].revision++;
let movedDuringUpload=false;context.UrlFetchApp.fetch=(url,options)=>{
 const response=normalFetch(url,options);
 if(url.endsWith('/apply')&&!movedDuringUpload){movedDuringUpload=true;sheet.rows.splice(1,0,Array(sheet.getLastColumn()).fill(''));sheet.rows[1][0]='구역 제목';}
 return response;
};
sync();assert.equal(sheet.rows[1][0],'구역 제목');assert(sheet.rows[1].slice(1).every(x=>x===''));assert.equal(sheet.rows[2][7],23);assert(sheets['앱_동기화로그'].rows.at(-1)[1].includes('행 위치 또는 회원번호'));
context.UrlFetchApp.fetch=normalFetch;sheet.rows.splice(1,1);sync();assert.equal(sheet.rows[1][7],22);
// Read one displayed snapshot rather than independently reading raw and displayed grids.
const getRangeBefore=sheet.getRange.bind(sheet);let rawReads=0;sheet.getRange=(...args)=>{const range=getRangeBefore(...args);return {...range,getValues(){rawReads++;return range.getValues();},getDisplayValues(){return range.getDisplayValues();}};};
sync();assert.equal(rawReads,0);sheet.getRange=getRangeBefore;
// A published web app accepts a signed trigger, never anonymous calls.
context.ContentService={MimeType:{JSON:'json'},createTextOutput:content=>({setMimeType(){return this;},getContent:()=>content})};
properties.THEBOX_TRIGGER_TOKEN='a'.repeat(64);const originalSync=context.syncTheBox;let remoteRuns=0;
context.syncTheBox=()=>{remoteRuns++;return {state:'completed',checked:2,changed:1,conflicts:0,errors:[],version:context.TB_SYNC_VERSION};};
const post=body=>JSON.parse(context.doPost({postData:{contents:JSON.stringify(body)}}).getContent());
assert.equal(post({action:'thebox.sync',token:'wrong',requestId:'test-request-123'}).state,'failed');assert.equal(remoteRuns,0);
assert.equal(post({action:'thebox.sync',token:properties.THEBOX_TRIGGER_TOKEN,requestId:'test-request-123'}).state,'completed');assert.equal(remoteRuns,1);
context.syncTheBox=()=>({state:'busy',version:context.TB_SYNC_VERSION});assert.equal(post({action:'thebox.sync',token:properties.THEBOX_TRIGGER_TOKEN,requestId:'test-request-124'}).state,'busy');
context.syncTheBox=()=>{throw new Error('failed '+properties.THEBOX_TRIGGER_TOKEN);};assert(!JSON.stringify(post({action:'thebox.sync',token:properties.THEBOX_TRIGGER_TOKEN,requestId:'test-request-125'})).includes(properties.THEBOX_TRIGGER_TOKEN));context.syncTheBox=originalSync;
assert.equal(JSON.parse(context.doGet().getContent()).version,context.TB_SYNC_VERSION);
const originalApi=context.tbApi_;let registered=null;
// Editor execution may return no published URL or a /dev URL; use the explicit deployment URL instead.
context.ScriptApp.getService=()=>{throw new Error('Automatic URL lookup must not be required');};
context.tbApi_=(path,body)=>{registered={path,body};return {connected:true};};
promptText='  https://script.google.com/macros/s/AKfycb-example-deployment-id/exec  ';context.connectTheBoxWebSync();
assert.equal(registered.path,'/api/sync/web-app');assert.equal(registered.body.url,promptText.trim());assert.equal(registered.body.token,properties.THEBOX_TRIGGER_TOKEN);assert.equal(properties.THEBOX_SYNC_KEY,'x');
for(const value of ['', 'AKfycb-example-deployment-id','https://script.google.com/macros/s/AKfycb-example-deployment-id/dev','https://script.google.com.evil.example/macros/s/AKfycb-example-deployment-id/exec']){registered=null;promptText=value;assert.throws(()=>context.connectTheBoxWebSyncWithUrl(),/웹 앱 URL/);assert.equal(registered,null);}
promptButton='cancel';promptText='invalid';registered=null;context.connectTheBoxWebSyncWithUrl();assert.equal(registered,null);promptButton='ok';
// The URL-only fix can be appended to an already deployed v2 script without replacing doPost or its runtime version.
const source=readFileSync(new URL('../artifacts/the-box-hub/public/integration/apps-script.gs',import.meta.url),'utf8');
vm.runInContext(source.slice(source.indexOf('function connectTheBoxWebSyncWithUrl(){'),source.indexOf('function doPost(e){')),context);
promptText='https://script.google.com/macros/s/AKfycb-example-deployment-id/exec';context.connectTheBoxWebSyncWithUrl();assert.equal(registered.body.version,'2026-11-28.2');context.tbApi_=originalApi;
const beforeReview=JSON.stringify({rows:sheet.rows,state});
const review=context.tbReviewSheet_(sheet,structuredClone(state));assert.equal(review.count,2);assert.equal(JSON.stringify({rows:sheet.rows,state}),beforeReview);
const duplicateRows=structuredClone(sheet.rows);duplicateRows.push([...duplicateRows[1]]);const duplicate=new Sheet(duplicateRows);
assert.throws(()=>context.tbReviewSheet_(duplicate,structuredClone(state)),/중복 행/);
const duplicatePhones=structuredClone(sheet.rows);duplicatePhones.push([...duplicatePhones[1]]);duplicatePhones.at(-1)[10]='different-id';assert.throws(()=>context.tbReviewSheet_(new Sheet(duplicatePhones),structuredClone(state)),/중복 행/);
const beforeDuplicate=JSON.stringify(state),beforeId=nextId;sheets['학생정보']=duplicate;assert.throws(()=>sync(),/중복 행/);assert.equal(JSON.stringify(state),beforeDuplicate);assert.equal(nextId,beforeId);
console.log('Passed Apps Script simulation: initial ID matching, sheet-to-app edits, app-to-sheet edits, conflict preservation, renewal pull-before-push, stable new IDs, hold export, time/day formatting equivalence, missing consent requested outside error handling, failed checks reported as failures, existing onOpen/triggers preserved, read-only connection review and duplicate rows blocked before any data or ID changes, edits during uploads preserved and retried, moved rows protected, one consistent display snapshot, signed web-app triggers, explicit deployment URL registration, invalid/cancelled URL protection, append-only setup repair and rejected anonymous execution.');
