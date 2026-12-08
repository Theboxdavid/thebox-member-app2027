import originalMembers from './seed-members.json';
import {seedTeachers} from './assignments.js';
import testMember from './test-member.json';
import rosterRepair from './reviewed-roster.json';
import {applyReviewedRosterRepair} from './roster-sync.js';
export const ownerId = 'local-preview-owner';
const SELECT_FIELDS=['name','phone','course','className','classDays','classTime','paidCount','remainingCount','purchaseMonths','passId','status','teachers'];
export function sheetFields(student,phone) {
 const value={...student,phone:phone || null};
 return Object.fromEntries(SELECT_FIELDS.map(k=>[k,value[k]??null]));
}
const initialization = new WeakMap();
export async function ensureSeed(DB) {
 let pending=initialization.get(DB);
 if(!pending){pending=seedDatabase(DB).then(()=>seedTeachers(DB)).then(()=>applyReviewedRosterRepair(DB,rosterRepair)).catch(error=>{initialization.delete(DB);throw error;});initialization.set(DB,pending);}
 await pending;
}
async function seedDatabase(DB) {
 const ready=await DB.prepare("SELECT value FROM app_settings WHERE key = 'members_seed_v1'").first();
 if(ready)return;
 const records=[...originalMembers,...(testMember?[{...testMember,phone:null}]:[])];
 const now=new Date().toISOString();
 const statements=[];
 for(const r of records){
  const s=r.student,baseline=sheetFields(s,r.phone);
  statements.push(
   DB.prepare('INSERT OR IGNORE INTO member_profiles (id,name,phone,login_id,salt,password_hash,data_json,baseline_json,updated_at) VALUES (?,?,?,?,?,?,?,?,?)').bind(s.id,s.name,r.phone||null,r.loginId,r.salt,r.hash,JSON.stringify(s),JSON.stringify(baseline),now),
   DB.prepare('INSERT OR IGNORE INTO member_passes (id,member_id,data_json,created_at,operation_key) VALUES (?,?,?,?,?)').bind(s.passId,s.id,JSON.stringify(s),now,'seed:'+s.id),
  );
 }
 for(let i=0;i<statements.length;i+=40)await DB.batch(statements.slice(i,i+40));
 await DB.prepare("INSERT OR IGNORE INTO app_settings (key,value) VALUES ('members_seed_v1',?)").bind(now).run();
}
export async function profile(DB,id) { return DB.prepare('SELECT * FROM member_profiles WHERE id = ?').bind(id).first(); }
export function studentData(row) { return row ? JSON.parse(row.data_json) : null; }
export async function allProfiles(DB,includeTest=false,includeInactive=false) {
 const r=await DB.prepare('SELECT * FROM member_profiles ORDER BY name').all();
 return r.results.filter(row=>{const s=studentData(row);return (includeTest||!s.isTest)&&(includeInactive||s.status!=='inactive');});
}
export async function summaryProfile(DB,row) {
 const s=studentData(row);
 return {...s,phone:row.phone,revision:row.revision,updatedAt:row.updated_at};
}
export async function sha256(text) {
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),x=>x.toString(16).padStart(2,'0')).join('');
}
export async function hashPassword(loginId,password,salt) {
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(loginId+':'+password),'PBKDF2',false,['deriveBits']);
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:Uint8Array.from(salt.match(/../g),x=>parseInt(x,16)),iterations:100000,hash:'SHA-256'},key,256);
 return Array.from(new Uint8Array(bits),x=>x.toString(16).padStart(2,'0')).join('');
}
export function randomToken(){ return Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join(''); }
export async function passHistory(DB,id) {
 const r=await DB.prepare('SELECT id,data_json,created_at FROM member_passes WHERE member_id=? ORDER BY created_at DESC').bind(id).all();
 const current=studentData(await profile(DB,id));
 return r.results.map(p=>({...(p.id===current?.passId?current:JSON.parse(p.data_json)),createdAt:p.created_at}));
}
export async function changeBalance(DB,id,input) {
 const row=await profile(DB,id);if(!row)return {status:404,error:'학생을 찾을 수 없습니다.'};
 if(!Number.isInteger(input.remainingCount)||input.remainingCount<0)return {status:400,error:'잔여횟수는 0 이상의 정수로 입력해주세요.'};
 if(input.revision!==row.revision)return {status:409,error:'다른 곳에서 수정된 정보입니다. 새로고침 후 다시 확인해주세요.'};
 const s=studentData(row);s.remainingCount=input.remainingCount;
 const result=await DB.prepare('UPDATE member_profiles SET data_json=?,revision=revision+1,last_operation=?,updated_at=? WHERE id=? AND revision=?').bind(JSON.stringify(s),'admin-balance:'+crypto.randomUUID(),new Date().toISOString(),id,row.revision).run();
 return result.meta.changes?{status:200}:{status:409,error:'수정 충돌이 발생했습니다. 다시 불러와 주세요.'};
}
export async function renewPass(DB,id,input) {
 if(typeof input.operationKey!=='string'||!/^[a-zA-Z0-9-]{10,80}$/.test(input.operationKey))return {status:400,error:'재등록 요청번호가 올바르지 않습니다.'};
 const duplicate=await DB.prepare('SELECT id,member_id FROM member_passes WHERE operation_key=?').bind(input.operationKey).first();
 if(duplicate)return duplicate.member_id===id?{status:200,passId:duplicate.id,duplicate:true}:{status:409,error:'이미 사용된 요청번호입니다.'};
 const row=await profile(DB,id);if(!row)return {status:404,error:'학생을 찾을 수 없습니다.'};
 const old=studentData(row);
 if(input.previousPassId!==old.passId||input.revision!==row.revision)return {status:409,error:'수강권이 이미 변경되었습니다. 새로 불러와 확인해주세요.'};
 if(!Number.isInteger(input.paidCount)||input.paidCount<1||!Number.isInteger(input.purchaseMonths)||input.purchaseMonths<1||input.purchaseMonths>36)return {status:400,error:'결제 횟수와 개월수를 확인해주세요.'};
 if(input.remainingCount!==undefined&&(!Number.isInteger(input.remainingCount)||input.remainingCount<0))return {status:400,error:'잔여횟수를 확인해주세요.'};
 if(!['더박스 아카데미','더박스 원어민 스터디'].includes(input.course))return {status:400,error:'수강 유형을 선택해주세요.'};
 const next={...old,passId:crypto.randomUUID(),paidCount:input.paidCount,remainingCount:input.remainingCount??input.paidCount,purchaseMonths:input.purchaseMonths,course:input.course};
 const now=new Date().toISOString(),op='admin-renew:'+crypto.randomUUID();
 const results=await DB.batch([
  DB.prepare('UPDATE member_profiles SET data_json=?,revision=revision+1,last_operation=?,updated_at=? WHERE id=? AND revision=?').bind(JSON.stringify(next),op,now,id,row.revision),
  DB.prepare('UPDATE member_passes SET data_json=? WHERE id=? AND EXISTS (SELECT 1 FROM member_profiles WHERE id=? AND last_operation=?)').bind(JSON.stringify(old),old.passId,id,op),
  DB.prepare('INSERT INTO member_passes (id,member_id,data_json,created_at,operation_key) SELECT ?,?,?,?,? WHERE EXISTS (SELECT 1 FROM member_profiles WHERE id=? AND last_operation=?)').bind(next.passId,id,JSON.stringify(next),now,input.operationKey,id,op),
 ]);
 if(results[0].meta.changes)return {status:201,passId:next.passId};
 const repeated=await DB.prepare('SELECT id,member_id FROM member_passes WHERE operation_key=?').bind(input.operationKey).first();
 return repeated?.member_id===id?{status:200,passId:repeated.id,duplicate:true}:{status:409,error:'다른 수정이 먼저 반영되었습니다. 다시 확인해주세요.'};
}

