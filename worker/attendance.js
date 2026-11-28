import {profile,studentData,allProfiles} from './data.js';
import {holdSummary,seoulDate} from './holds.js';
export function validDate(date){const parsed=new Date(date+'T00:00:00Z');return typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&!Number.isNaN(parsed.getTime())&&parsed.toISOString().slice(0,10)===date;}
export async function canSee(DB,id,teacherId){return !teacherId||!!await DB.prepare('SELECT member_id FROM member_teachers WHERE member_id=? AND teacher_id=?').bind(id,teacherId).first();}
export async function attendanceRows(DB,teacherId=null){
 const result=await DB.prepare('SELECT a.id,a.member_id AS memberId,a.class_date AS classDate,a.pass_id AS passId,a.status,a.recorded_by AS recordedBy,a.updated_at AS updatedAt,a.revision FROM member_attendance a'+(teacherId?' JOIN member_teachers t ON t.member_id=a.member_id WHERE t.teacher_id=?':'')+' ORDER BY a.class_date DESC');
 return (await (teacherId?result.bind(teacherId):result).all()).results;
}
export function paidAttendance(paidCount,remainingCount){
 const valid=Number.isInteger(paidCount)&&paidCount>0&&Number.isInteger(remainingCount)&&remainingCount>=0&&remainingCount<=paidCount;
 const used=valid?paidCount-remainingCount:null;
 return {used,rate:valid?Math.round(used/paidCount*100):null};
}
export async function attendanceRoster(DB,teacherId,date){
 if(!validDate(date))return {status:400,error:'올바른 수업 날짜를 선택해주세요.'};
 const profiles=teacherId?(await DB.prepare('SELECT p.* FROM member_profiles p JOIN member_teachers t ON t.member_id=p.id WHERE t.teacher_id=? ORDER BY p.name').bind(teacherId).all()).results:await allProfiles(DB);
 const rows=await attendanceRows(DB,teacherId);const holdRows=(await DB.prepare('SELECT member_id AS memberId,class_date AS classDate FROM member_holds WHERE cancelled_at IS NULL').all()).results;
 const held=new Set(holdRows.map(h=>h.memberId+':'+h.classDate));
 const students=[];
 for(const row of profiles){
  const s=studentData(row);if(s.isTest||s.status==='inactive')continue;
  const records=rows.filter(a=>a.memberId===s.id&&!held.has(a.memberId+':'+a.classDate));
  const present=records.filter(a=>a.status==='present').length,absent=records.filter(a=>a.status==='absent').length;
  const paid=paidAttendance(s.paidCount,s.remainingCount);
  const selected=rows.find(a=>a.memberId===s.id&&a.classDate===date);
  students.push({id:s.id,name:s.name,course:s.course,className:s.className,classDays:s.classDays,classTime:s.classTime,teachers:s.teachers||null,paidCount:s.paidCount,remainingCount:s.remainingCount,attendance:{present,absent,recorded:present+absent,used:paid.used,rate:paid.rate},dateStatus:held.has(s.id+':'+date)?'hold':selected?.status||'unmarked',attendanceRevision:selected?.revision??null,holding:await holdSummary(DB,s)});
 }
 return {status:200,students,date,today:seoulDate()};
}
export async function markAttendance(DB,id,teacherId,input,now=new Date()){
 if(!await canSee(DB,id,teacherId))return {status:404,error:'담당 학생을 찾을 수 없습니다.'};
 const row=await profile(DB,id);if(!row)return {status:404,error:'학생을 찾을 수 없습니다.'};
 if(studentData(row).status==='inactive')return {status:409,error:'비활성 회원은 출석을 기록할 수 없습니다.'};
 const scope=teacherId?' AND EXISTS (SELECT 1 FROM member_teachers WHERE member_id=? AND teacher_id=?)':'';
 const scopeArgs=teacherId?[id,teacherId]:[];
 if(!validDate(input?.classDate)||input.classDate>seoulDate(now))return {status:400,error:'출석은 오늘 또는 지난 수업 날짜에만 기록할 수 있습니다.'};
 if(!['present','absent','clear'].includes(input.status))return {status:400,error:'출석 상태를 확인해주세요.'};
 const existing=await DB.prepare('SELECT id,revision FROM member_attendance WHERE member_id=? AND class_date=?').bind(id,input.classDate).first();
 if((existing?.revision??null)!==(input.revision??null))return {status:409,error:'다른 선생님이 먼저 수정했습니다. 새로 불러와 주세요.'};
 if(input.status==='clear'){
  if(!existing)return {status:200};
  const result=await DB.prepare('DELETE FROM member_attendance WHERE id=? AND revision=?'+scope).bind(existing.id,existing.revision,...scopeArgs).run();return result.meta.changes?{status:200}:{status:409,error:'출석 기록이 변경되었습니다. 새로 불러와 주세요.'};
 }
 if(await DB.prepare('SELECT id FROM member_holds WHERE member_id=? AND class_date=? AND cancelled_at IS NULL').bind(id,input.classDate).first())return {status:409,error:'홀딩이 확정된 수업입니다. 출석·결석으로 중복 기록할 수 없습니다.'};
 const actor=teacherId||'admin',s=studentData(row);
 if(existing){const result=await DB.prepare('UPDATE member_attendance SET status=?,recorded_by=?,updated_at=?,revision=revision+1 WHERE id=? AND revision=?'+scope).bind(input.status,actor,now.toISOString(),existing.id,existing.revision,...scopeArgs).run();return result.meta.changes?{status:200}:{status:409,error:'동시에 변경되었습니다. 다시 확인해주세요.'};}
 const result=await DB.prepare('INSERT OR IGNORE INTO member_attendance (id,member_id,class_date,pass_id,status,recorded_by,updated_at) SELECT ?,?,?,?,?,?,? WHERE 1'+scope).bind(crypto.randomUUID(),id,input.classDate,s.passId,input.status,actor,now.toISOString(),...scopeArgs).run();
 return result.meta.changes?{status:201}:{status:409,error:'이미 출석 기록이 생겼습니다. 새로 불러와 주세요.'};
}
export async function attendanceHistory(DB,id,teacherId){
 if(!await canSee(DB,id,teacherId))return {status:404,error:'담당 학생을 찾을 수 없습니다.'};
 const row=await profile(DB,id);if(!row)return {status:404,error:'학생을 찾을 수 없습니다.'};
 const records=(await DB.prepare('SELECT class_date AS classDate,status,updated_at AS updatedAt,revision FROM member_attendance WHERE member_id=? ORDER BY class_date DESC').bind(id).all()).results;
 return {status:200,name:row.name,records,holding:await holdSummary(DB,studentData(row))};
}
