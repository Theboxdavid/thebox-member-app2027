import initialAssignments from './teacher-seed.json';
export const teacherNames={seoyoung:'서영',jiyeon:'지연'};
export function teacherIdsFromText(value){return Object.keys(teacherNames).filter(id=>String(value||'').includes(teacherNames[id]));}
export function teacherWrites(DB,id,text,op){
 const ids=teacherIdsFromText(text);
 return [DB.prepare('DELETE FROM member_teachers WHERE member_id=? AND EXISTS (SELECT 1 FROM member_profiles WHERE id=? AND last_operation=?)').bind(id,id,op),...ids.map(teacher=>DB.prepare('INSERT OR IGNORE INTO member_teachers (member_id,teacher_id) SELECT ?,? WHERE EXISTS (SELECT 1 FROM member_profiles WHERE id=? AND last_operation=?)').bind(id,teacher,id,op))];
}
export async function seedTeachers(DB){
 if(await DB.prepare("SELECT key FROM app_settings WHERE key='teachers_seed_v1'").first())return;
 const result=await DB.prepare('SELECT id,data_json,baseline_json FROM member_profiles').all();const statements=[];
 for(const row of result.results){
  const student=JSON.parse(row.data_json),baseline=JSON.parse(row.baseline_json);
  if(!Object.hasOwn(student,'teachers')){
   student.teachers=initialAssignments[row.id]||null;baseline.teachers=student.teachers;
   statements.push(DB.prepare('UPDATE member_profiles SET data_json=?,baseline_json=?,revision=revision+1 WHERE id=? AND json_type(data_json,\'$.teachers\') IS NULL').bind(JSON.stringify(student),JSON.stringify(baseline),row.id));
  }
  for(const id of teacherIdsFromText(student.teachers))statements.push(DB.prepare('INSERT OR IGNORE INTO member_teachers (member_id,teacher_id) VALUES (?,?)').bind(row.id,id));
 }
 for(let i=0;i<statements.length;i+=40)await DB.batch(statements.slice(i,i+40));
 await DB.prepare("INSERT OR IGNORE INTO app_settings (key,value) VALUES ('teachers_seed_v1',?)").bind(new Date().toISOString()).run();
}
export async function assignTeachers(DB,id,input){
 if(!Array.isArray(input.teacherIds)||input.teacherIds.some(x=>!Object.hasOwn(teacherNames,x)))return {status:400,error:'담당 선생님을 확인해주세요.'};
 const row=await DB.prepare('SELECT * FROM member_profiles WHERE id=?').bind(id).first();if(!row)return {status:404,error:'학생을 찾을 수 없습니다.'};
 if(row.revision!==input.revision)return {status:409,error:'학생 정보가 변경되었습니다. 새로 불러와 주세요.'};
 const s=JSON.parse(row.data_json);const unmanaged=String(s.teachers||'').split(/[,;/]/).map(x=>x.trim()).filter(x=>x&&!teacherIdsFromText(x).length);
 s.teachers=[...new Set(input.teacherIds)].map(x=>teacherNames[x]).concat(unmanaged).join(',')||null;
 const op=crypto.randomUUID();const results=await DB.batch([DB.prepare('UPDATE member_profiles SET data_json=?,revision=revision+1,last_operation=?,updated_at=? WHERE id=? AND revision=?').bind(JSON.stringify(s),op,new Date().toISOString(),id,row.revision),...teacherWrites(DB,id,s.teachers,op)]);
 return results[0].meta.changes?{status:200}:{status:409,error:'동시에 변경되었습니다. 다시 확인해주세요.'};
}
