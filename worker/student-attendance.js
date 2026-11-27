import {seoulDate} from './holds.js';
export async function studentAttendance(DB,student,month){
 if(typeof month!=='string'||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month))return {status:400,error:'조회할 월을 확인해주세요.'};
 const start=month+'-01',end=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),0)).toISOString().slice(0,10);
 const [attendance,holds]=await Promise.all([
  DB.prepare('SELECT class_date AS classDate,status,pass_id AS passId FROM member_attendance WHERE member_id=? AND class_date>=? AND class_date<=?').bind(student.id,start,end).all(),
  DB.prepare('SELECT class_date AS classDate,pass_id AS passId FROM member_holds WHERE member_id=? AND class_date>=? AND class_date<=? AND cancelled_at IS NULL ORDER BY requested_at').bind(student.id,start,end).all(),
 ]);
 const byDate=new Map(attendance.results.map(r=>[r.classDate,r]));for(const hold of holds.results)byDate.set(hold.classDate,{...hold,status:'hold'});
 const records=[...byDate.values()].sort((a,b)=>b.classDate.localeCompare(a.classDate)).map(r=>({...r,isCurrentPass:r.passId===student.passId}));
 return {status:200,month,today:seoulDate(),records,counts:{present:records.filter(r=>r.status==='present').length,absent:records.filter(r=>r.status==='absent').length,hold:records.filter(r=>r.status==='hold').length}};
}
