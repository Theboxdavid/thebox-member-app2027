import {teacherWrites} from './assignments.js';
import {attendanceRows} from './attendance.js';
import {runningRosterJob,recordRosterBatch} from './roster-sync.js';
import {allProfiles,profile,studentData,sheetFields,sha256,hashPassword,randomToken} from './data.js';
export async function rotateSyncKey(DB) {
 const key=randomToken();
 await DB.prepare("INSERT INTO app_settings (key,value) VALUES ('sync_key_hash',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(await sha256(key)).run();
 return key;
}
export async function isSyncAuthorized(request,DB) {
 const token=request.headers.get('X-Thebox-Sync-Key');
 if(!token||!/^[a-f0-9]{64}$/.test(token))return false;
 const row=await DB.prepare("SELECT value FROM app_settings WHERE key='sync_key_hash'").first();
 return !!row && row.value===await sha256(token);
}
export async function allHolds(DB,includeTest=false,teacherId=null) {
 const r=await DB.prepare('SELECT h.id,h.member_id AS memberId,h.pass_id AS passId,h.class_date AS classDate,h.reason,h.requested_at AS requestedAt,h.cancelled_at AS cancelledAt,p.name,p.data_json,mp.data_json AS pass_json FROM member_holds h JOIN member_profiles p ON p.id=h.member_id LEFT JOIN member_passes mp ON mp.id=h.pass_id'+(teacherId?' WHERE EXISTS (SELECT 1 FROM member_teachers t WHERE t.member_id=h.member_id AND t.teacher_id=?)':'')+' ORDER BY h.class_date DESC,h.requested_at DESC');
 const result=await (teacherId?r.bind(teacherId):r).all();
 return result.results.filter(h=>includeTest||!JSON.parse(h.data_json).isTest).map(h=>{const {data_json,pass_json,...hold}=h;return {...hold,course:JSON.parse(pass_json||data_json).course,status:h.cancelledAt?'cancelled':'confirmed'};});
}
export async function syncState(DB) {
 const rows=await allProfiles(DB,false,true);
 const last=await DB.prepare("SELECT value FROM app_settings WHERE key='last_sheet_sync'").first();
 const memberIds=new Set(rows.map(r=>r.id));
 return {students:rows.map(row=>({id:row.id,revision:row.revision,data:sheetFields(studentData(row),row.phone),baseline:JSON.parse(row.baseline_json)})),holds:await allHolds(DB),attendance:(await attendanceRows(DB)).filter(a=>memberIds.has(a.memberId)),lastSync:last?.value||null};
}
function normalize(input) {
 if(!input||typeof input!=='object')throw new Error('학생 데이터 형식이 올바르지 않습니다.');
 const s=sheetFields(input,input.phone);
 if(typeof s.name!=='string'||!s.name.trim())throw new Error('이름이 필요합니다.');
 s.name=s.name.trim();
 s.phone=s.phone&&s.phone!=='-'?String(s.phone).replace(/\D/g,''):null;
 if(s.phone&&!/^010\d{8}$/.test(s.phone))throw new Error('전화번호 형식을 확인해주세요.');
 for(const key of ['paidCount','remainingCount','purchaseMonths']){
  if(s[key]===''||s[key]===null||s[key]===undefined)s[key]=null;
  else if(!Number.isInteger(s[key])||s[key]<0||(key==='purchaseMonths'&&(s[key]<1||s[key]>36)))throw new Error('횟수와 개월수는 올바른 정수로 입력해주세요.');
 }
 if(typeof s.passId!=='string'||!/^[a-zA-Z0-9-]{6,100}$/.test(s.passId))throw new Error('수강권번호가 올바르지 않습니다.');
 for(const key of ['course','className','classDays','classTime','status','teachers']){
  if(s[key]!==null&&s[key]!==undefined&&typeof s[key]!=='string')throw new Error('반·요일·상태 형식이 올바르지 않습니다.');
  s[key]=s[key]?.trim()||null;
 }
 return s;
}
export async function applySync(DB,input) {
 if(!Array.isArray(input?.students)||input.students.length>200)return {status:400,error:'한 번에 200명 이하의 학생 데이터를 보내주세요.'};
 const rosterJob=await runningRosterJob(DB);
 const ids=new Map(),phones=new Map(),logins=new Map();
 for(const row of input.students){
  ids.set(row.id,(ids.get(row.id)||0)+1);
  const phone=String(row.data?.phone||'').replace(/\D/g,'');
  if(phone){phones.set(phone,(phones.get(phone)||0)+1);logins.set(phone.slice(3,7),(logins.get(phone.slice(3,7))||0)+1);}
 }
 const results=[];
 for(const item of input.students){
  try {
   if(typeof item.id!=='string'||!/^[A-Za-z0-9-]{6,100}$/.test(item.id)||ids.get(item.id)>1)throw new Error('회원번호가 중복되었거나 올바르지 않습니다.');
   const existingRow=await profile(DB,item.id);const incoming={...item.data};
   if(existingRow&&!Object.hasOwn(incoming,'teachers'))incoming.teachers=studentData(existingRow).teachers||null;
   const s=normalize(incoming);
   if(s.phone&&(phones.get(s.phone)>1||logins.get(s.phone.slice(3,7))>1))throw new Error('전화번호 또는 아이디(가운데 4자리)가 중복됩니다.');
   const row=existingRow;const now=new Date().toISOString();
   if(row&&studentData(row).isTest)throw new Error('테스트 계정은 시트로 수정할 수 없습니다.');
   if(row&&(item.baseRevision!==row.revision||s.passId!==studentData(row).passId))throw new Error('앱에서 먼저 변경된 학생입니다. 새로 동기화해주세요.');
   if(!row&&item.baseRevision!==null)throw new Error('새 학생의 기준 버전을 확인해주세요.');
   let salt=row?.salt||null,hash=row?.password_hash||null;
   const loginId=s.phone?s.phone.slice(3,7):null;
   if(s.phone!==(row?.phone||null)){
    if(s.phone){salt=randomToken().slice(0,32);hash=await hashPassword(loginId,s.phone.slice(7),salt);}
    else {salt=null;hash=null;}
   }
   const data={...(row?studentData(row):{}),id:item.id,...Object.fromEntries(Object.entries(s).filter(([key])=>key!=='phone'))};
   const target=JSON.stringify(sheetFields(data,s.phone));
   // Keep the source snapshot as the merge baseline until the sheet confirms a write.
   // Otherwise a deferred app-to-sheet update would be mistaken for a fresh sheet edit.
   const observed=Object.hasOwn(item,'sheetData')?normalize(item.sheetData):null;
   const baseline=observed?JSON.stringify(sheetFields(observed,observed.phone)):target;
   const payload=JSON.stringify(data);
   if(row && JSON.stringify(sheetFields(studentData(row),row.phone))===target && row.baseline_json===baseline){results.push({id:item.id,status:'unchanged',revision:row.revision});continue;}
   if(!row){
    const op='sheet:'+crypto.randomUUID();
    await DB.batch([
     DB.prepare('INSERT INTO member_profiles (id,name,phone,login_id,salt,password_hash,data_json,baseline_json,updated_at,last_operation) VALUES (?,?,?,?,?,?,?,?,?,?)').bind(item.id,s.name,s.phone,loginId,salt,hash,payload,baseline,now,op),
     DB.prepare('INSERT INTO member_passes (id,member_id,data_json,created_at,operation_key) VALUES (?,?,?,?,?)').bind(s.passId,item.id,payload,now,'sheet-create:'+s.passId),
     ...teacherWrites(DB,item.id,data.teachers,op),
    ]);
    results.push({id:item.id,status:'created',revision:0});
   }else{
    const op='sheet:'+crypto.randomUUID();
    const response=await DB.batch([
     DB.prepare('UPDATE member_profiles SET name=?,phone=?,login_id=?,salt=?,password_hash=?,data_json=?,baseline_json=?,revision=revision+1,last_operation=?,updated_at=? WHERE id=? AND revision=?').bind(s.name,s.phone,loginId,salt,hash,payload,baseline,op,now,item.id,row.revision),
     DB.prepare('DELETE FROM member_sessions WHERE member_id=? AND ? AND EXISTS (SELECT 1 FROM member_profiles WHERE id=? AND last_operation=?)').bind(item.id,s.phone!==row.phone||s.status==='inactive'?1:0,item.id,op),
     ...teacherWrites(DB,item.id,data.teachers,op),
    ]);
    if(!response[0].meta.changes)throw new Error('동시에 수정되었습니다. 새로 동기화해주세요.');
    results.push({id:item.id,status:'updated',revision:row.revision+1});
   }
  }catch(error){results.push({id:item.id,status:'conflict',error:String(error.message).includes('UNIQUE')?'회원번호·전화번호·아이디가 다른 학생과 중복됩니다.':error.message});}
 }
 const value=new Date().toISOString();await DB.prepare("INSERT INTO app_settings (key,value) VALUES ('last_sheet_sync',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(value).run();
 await recordRosterBatch(DB,rosterJob,input.students,results);
 return {status:200,results,lastSync:value};
}
