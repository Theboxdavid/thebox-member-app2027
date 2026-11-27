export async function balanceHistory(DB,params,memberId=null){
 const raw=params.get('before'),before=raw===null?null:Number(raw),q=(params.get('q')||'').trim();
 if(before!==null&&(!Number.isSafeInteger(before)||before<1)||q.length>80)return {status:400,error:'이력 조회 조건을 확인해주세요.'};
 const where=[],args=[];
 if(memberId){if(!await DB.prepare('SELECT id FROM member_profiles WHERE id=?').bind(memberId).first())return {status:404,error:'학생을 찾을 수 없습니다.'};where.push('a.member_id=?');args.push(memberId);}
 else if(params.get('includeTest')!=='1')where.push("COALESCE(json_extract(p.data_json,'$.isTest'),0)=0");
 if(before!==null){where.push('a.id<?');args.push(before);}
 if(q){where.push("p.name LIKE ? ESCAPE '\\'");args.push('%'+q.replace(/[\\%_]/g,'\\$&')+'%');}
 const result=await DB.prepare('SELECT a.id,a.member_id AS memberId,p.name,a.before_pass_id AS beforePassId,a.after_pass_id AS afterPassId,a.before_paid AS beforePaid,a.after_paid AS afterPaid,a.before_remaining AS beforeRemaining,a.after_remaining AS afterRemaining,a.source,a.changed_at AS changedAt FROM member_balance_audit a JOIN member_profiles p ON p.id=a.member_id'+(where.length?' WHERE '+where.join(' AND '):'')+' ORDER BY a.id DESC LIMIT 31').bind(...args).all();
 const entries=result.results.slice(0,30);return {status:200,entries,nextCursor:result.results.length>30?entries.at(-1).id:null};
}
