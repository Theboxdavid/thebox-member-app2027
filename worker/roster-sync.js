// Full-roster reconciliation is separate from per-batch upserts. A partial or
// failed upload must never remove students that happened to be in another batch.
export const rosterJobKey='manual_sync_job';
export async function activeRoster(DB){
 const rows=await DB.prepare("SELECT id,revision FROM member_profiles WHERE coalesce(json_extract(data_json,'$.isTest'),0)=0 AND coalesce(json_extract(data_json,'$.status'),'active')!='inactive'").all();
 return rows.results;
}
export async function runningRosterJob(DB){
 const row=await DB.prepare("SELECT value FROM app_settings WHERE key=? AND json_extract(value,'$.state')='running' AND json_extract(value,'$.startedAt')>?").bind(rosterJobKey,new Date(Date.now()-120000).toISOString()).first();
 return row?JSON.parse(row.value).id:null;
}
export async function recordRosterBatch(DB,jobId,students,results){
 if(!jobId)return;
 const ids=[...new Set(results.filter(r=>r.status!=='conflict').map(r=>r.id))];
 const failed=results.length!==students.length||results.some(r=>r.status==='conflict');
 // Merge the receipt in SQL so acknowledgments and concurrent callbacks cannot
 // lose IDs. Bind the job ID captured before applying the batch.
 await DB.prepare(`UPDATE app_settings SET value=json_set(value,
  '$.receipt.ids',json((SELECT json_group_array(value) FROM (
   SELECT value FROM json_each(app_settings.value,'$.receipt.ids')
   UNION SELECT value FROM json_each(?)))),
  '$.receipt.failed',max(coalesce(json_extract(value,'$.receipt.failed'),0),?))
  WHERE key=? AND json_extract(value,'$.id')=? AND json_extract(value,'$.state')='running'`)
  .bind(JSON.stringify(ids),failed?1:0,rosterJobKey,jobId).run();
}
export async function archiveMissingRoster(DB,baseline,seen,operation){
 const present=new Set(seen),missing=baseline.filter(row=>!present.has(row.id));
 let archived=0,skipped=0;
 for(const row of missing){
  const op=operation+':'+row.id;
  const result=await DB.batch([
   DB.prepare(`UPDATE member_profiles SET data_json=json_set(data_json,'$.status','inactive'),
    baseline_json=json_set(baseline_json,'$.status','inactive'),revision=revision+1,last_operation=?,updated_at=?
    WHERE id=? AND revision=? AND coalesce(json_extract(data_json,'$.isTest'),0)=0
    AND coalesce(json_extract(data_json,'$.status'),'active')!='inactive'`)
    .bind(op,new Date().toISOString(),row.id,row.revision),
   DB.prepare('DELETE FROM member_sessions WHERE member_id=? AND EXISTS (SELECT 1 FROM member_profiles WHERE id=? AND last_operation=?)').bind(row.id,row.id,op),
  ]);
  if(result[0].meta.changes)archived++;else skipped++;
 }
 return {archived,archiveSkipped:skipped};
}
export async function finishRosterSync(DB,job,result){
 const row=await DB.prepare('SELECT value FROM app_settings WHERE key=?').bind(rosterJobKey).first();
 const stored=row?JSON.parse(row.value):null,receipt=stored?.receipt;
 const seen=Array.isArray(receipt?.ids)?[...new Set(receipt.ids)]:[];
 if(stored?.id!==job.id||stored.state!=='running'||receipt?.failed||!result.checked||seen.length!==result.checked){
  return {archived:0,archiveSkipped:0,rosterReconciled:false,message:'전체 명단 확인이 완료되지 않아 명단 제외 처리는 건너뛰었습니다.'};
 }
 const outcome=await archiveMissingRoster(DB,stored.baseline||[],seen,'sheet-roster:'+job.id);
 return {...outcome,rosterReconciled:true,...(outcome.archiveSkipped?{message:'동기화 중 변경된 학생은 제외하지 않았습니다. 다시 동기화해주세요.'}:{})};
}
// Reviewed deployment-time maintenance, outside schema migrations. The private
// manifest contains only stable IDs/revisions, never credentials or balances.
export async function applyReviewedRosterRepair(DB,manifest){
 if(!manifest?.key||!Array.isArray(manifest.baseline)||!Array.isArray(manifest.present)||!manifest.present.length)return;
 const key='reviewed_roster:'+manifest.key;
 if(await DB.prepare('SELECT key FROM app_settings WHERE key=?').bind(key).first())return;
 const result=await archiveMissingRoster(DB,manifest.baseline,manifest.present,'reviewed-roster:'+manifest.key);
 await DB.prepare('INSERT OR IGNORE INTO app_settings (key,value) VALUES (?,?)').bind(key,JSON.stringify({...result,completedAt:new Date().toISOString()})).run();
}
