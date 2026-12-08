import assets from './public-assets.json';
import {sharedState,writeContent,addPhoto,deletePhoto,photoResponse} from './content.js';
import {uploadTopicDocument,topicDocumentResponse} from './topic-documents.js';
import {balanceHistory} from './balance-history.js';
import {manualSyncStatus,registerManualSync,runManualSync,clearManualSync} from './manual-sync.js';
import {studentAttendance} from './student-attendance.js';
import {holdSummary,registerHold,cancelHold} from './holds.js';
import {ownerId,ensureSeed,profile,studentData,allProfiles,summaryProfile,passHistory,changeBalance,renewPass,sha256,hashPassword,randomToken} from './data.js';
import {allHolds,syncState,applySync,rotateSyncKey,isSyncAuthorized} from './sync.js';
import teacherAccounts from './teacher-accounts.json';
import {assignTeachers} from './assignments.js';
import {attendanceRoster,attendanceHistory,markAttendance,attendanceRows} from './attendance.js';
import {seoulDate} from './holds.js';
const attempts=new Map();
const cookieName='thebox_member';
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
function requestSessionToken(request,admin=false){return request.headers.get(admin==='teacher'?'X-Thebox-Teacher-Session':admin?'X-Thebox-Admin-Session':'X-Thebox-Session')||(!admin?(request.headers.get('Cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1):null);}
function sessionCookie(request,token,maxAge=604800){return `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${new URL(request.url).protocol==='https:'?'; Secure':''}`;}
async function sessionId(request,DB,admin=false){
 const token=requestSessionToken(request,admin);if(!token||!/^[a-f0-9]{64}$/.test(token))return null;
 const row=await DB.prepare('SELECT member_id AS memberId FROM member_sessions WHERE token_hash=? AND expires_at>?').bind(await sha256(token),Date.now()).first();return row?.memberId||null;
}
async function newSession(DB,memberId){const token=randomToken();await DB.prepare('INSERT INTO member_sessions (token_hash,member_id,expires_at) VALUES (?,?,?)').bind(await sha256(token),memberId,Date.now()+604800000).run();return token;}
async function isOwner(request,DB,env,allowBind=false){
 const subject=request.headers.get('oai-authenticated-user-id');if(!subject)return false;
 const bound=await DB.prepare("SELECT value FROM app_settings WHERE key='app_owner_subject'").first();
 if(bound)return bound.value===subject;
 // Bootstrap only under the verified owner-only Sites access policy. Service callers have no subject.
 if(allowBind&&env.OWNER_ONLY_SETUP==='1'){
  await DB.prepare("INSERT OR IGNORE INTO app_settings (key,value) VALUES ('app_owner_subject',?)").bind(subject).run();
  return (await DB.prepare("SELECT value FROM app_settings WHERE key='app_owner_subject'").first())?.value===subject;
 }
 return subject===ownerId;
}
async function readInput(request,max=20000){if(!(request.headers.get('Content-Type')||'').includes('application/json'))throw new Error('요청 형식을 확인해주세요.');const text=await request.text();if(text.length>max)throw new Error('요청이 너무 큽니다.');return JSON.parse(text);}
function checkAttempts(request){
 const ip=request.headers.get('CF-Connecting-IP')||'local';const now=Date.now();
 for(const [key,e] of attempts)if(e.until<=now)attempts.delete(key);
 const entry=attempts.get(ip)||{count:0,until:now+900000};if(entry.count>=15)return false;entry.count++;attempts.set(ip,entry);return true;
}
const router = {
 async fetch(request,env={}){
  const url=new URL(request.url);const path=url.pathname;const DB=env.DB;
  if(path.startsWith('/api/')){
   if(!DB)return json({error:'학생 정보 저장소를 준비 중입니다. 잠시 후 다시 시도해주세요.'},503);
   if(['POST','PUT','PATCH','DELETE'].includes(request.method)){
    const origin=request.headers.get('Origin');if(origin&&origin!==url.origin)return json({error:'허용되지 않은 요청입니다.'},403);
   }
   try{
    await ensureSeed(DB);
    if(path==='/api/content'&&request.method==='GET')return json(await sharedState(DB));
    const topicDocument=path.match(/^\/api\/topic-documents\/([a-f0-9-]{36})$/);
    if(topicDocument&&['GET','HEAD'].includes(request.method))return await topicDocumentResponse(DB,env.BUCKET,topicDocument[1],request.method==='HEAD');
    const media=path.match(/^\/api\/media\/([a-f0-9-]{36})$/);
    if(media&&['GET','HEAD'].includes(request.method))return await photoResponse(DB,env.BUCKET,media[1],request.method==='HEAD');
    if(path.startsWith('/api/sync/')){
     if(!await isSyncAuthorized(request,DB))return json({error:'동기화 연결키를 확인해주세요.'},401);
     if(path==='/api/sync/web-app'&&request.method==='POST'){const r=await registerManualSync(DB,await readInput(request,4096));return json(r,r.status);}
     if(path==='/api/sync/state'&&request.method==='GET')return json(await syncState(DB));
     if(path==='/api/sync/apply'&&request.method==='POST'){const r=await applySync(DB,await readInput(request,200000));return json(r,r.status);}
     return json({error:'요청한 정보를 찾을 수 없습니다.'},404);
    }
    if(path==='/api/login'&&request.method==='POST'){
     const input=await readInput(request,512);
     if(typeof input.loginId!=='string'||typeof input.password!=='string'||!/^\d{4}$/.test(input.loginId)||!/^\d{4}$/.test(input.password))return json({error:'아이디와 비밀번호를 각각 숫자 4자리로 입력해주세요.'},400);
     const admin=!!env.ADMIN_LOGIN_ID&&!!env.ADMIN_PASSWORD&&input.loginId===env.ADMIN_LOGIN_ID&&input.password===env.ADMIN_PASSWORD;
     const teacher=teacherAccounts.some(t=>t.loginId===input.loginId);
     const dispatch=role=>{const target=new URL('/api/'+role+'/login',url);return router.fetch(new Request(target,{method:'POST',headers:request.headers,body:JSON.stringify(input)}),env);};
     let role=admin?'admin':teacher?'teacher':'student';
     let response=await dispatch(role);
     if(role==='teacher'&&response.status===401){role='student';response=await dispatch(role);}
     const body=await response.json();
     return new Response(JSON.stringify(response.ok?{...body,role}:body),{status:response.status,headers:response.headers});
    }
    if(path==='/api/teacher/login'&&request.method==='POST'){
     if(!checkAttempts(request))return json({error:'시도가 많습니다. 잠시 후 다시 시도해주세요.'},429);
     const input=await readInput(request,512);const teacher=teacherAccounts.find(t=>t.loginId===input.loginId);
     if(!teacher||typeof input.password!=='string'||!/^\d{4}$/.test(input.password)||teacher.hash!==await hashPassword(input.loginId,input.password,teacher.salt))return json({error:'선생님 아이디 또는 비밀번호를 확인해주세요.'},401);
     attempts.delete(request.headers.get('CF-Connecting-IP')||'local');
     return json({teacher:{id:teacher.id,name:teacher.name},sessionToken:await newSession(DB,'__teacher:'+teacher.id)});
    }
    if(path.startsWith('/api/teacher/')){
     const identity=await sessionId(request,DB,'teacher');
     const teacher=identity?.startsWith('__teacher:')?teacherAccounts.find(t=>'__teacher:'+t.id===identity):null;
     if(!teacher)return json({error:'선생님 로그인 후 이용해주세요.'},401);
     if(path==='/api/teacher/me'&&request.method==='GET')return json({teacher:{id:teacher.id,name:teacher.name}});
     if(path==='/api/teacher/logout'&&request.method==='POST'){await DB.prepare('DELETE FROM member_sessions WHERE token_hash=?').bind(await sha256(requestSessionToken(request,'teacher'))).run();return json({ok:true});}
     if(path==='/api/teacher/attendance'&&request.method==='GET'){const r=await attendanceRoster(DB,teacher.id,url.searchParams.get('date')||seoulDate());return json(r,r.status);}
     if(path==='/api/teacher/holds'&&request.method==='GET')return json({holds:await allHolds(DB,false,teacher.id)});
     const selected=path.match(/^\/api\/teacher\/students\/([A-Za-z0-9-]+)\/attendance$/);
     if(selected){
      const r=request.method==='GET'?await attendanceHistory(DB,selected[1],teacher.id):request.method==='POST'?await markAttendance(DB,selected[1],teacher.id,await readInput(request,2048)):{status:405,error:'지원하지 않는 요청입니다.'};
      return json(r,r.status);
     }
     return json({error:'요청한 정보를 찾을 수 없습니다.'},404);
    }
    if(path==='/api/admin/login'&&request.method==='POST'){
     if(!checkAttempts(request))return json({error:'시도가 많습니다. 잠시 후 다시 시도해주세요.'},429);
     const input=await readInput(request,512);
     if(!env.ADMIN_LOGIN_ID||!env.ADMIN_PASSWORD||input.loginId!==env.ADMIN_LOGIN_ID||input.password!==env.ADMIN_PASSWORD)return json({error:'관리자 아이디 또는 비밀번호를 확인해주세요.'},401);
     if(!await isOwner(request,DB,env,true))return json({error:'앱을 만든 운영자 ChatGPT 계정으로 인증한 뒤 다시 로그인해주세요.',ownerSignInRequired:true},403);
     attempts.delete(request.headers.get('CF-Connecting-IP')||'local');return json({sessionToken:await newSession(DB,'__admin')});
    }
    if(path.startsWith('/api/admin/')){
     if(!await isOwner(request,DB,env)||await sessionId(request,DB,true)!=='__admin')return json({error:'관리자 로그인 후 이용해주세요.'},401);
     if(path==='/api/admin/topic-documents'&&request.method==='POST'){const r=await uploadTopicDocument(DB,env.BUCKET,request);return json(r,r.status);}
     const content=path.match(/^\/api\/admin\/content\/(topic|notices)$/);
     if(content&&request.method==='PUT'){const r=await writeContent(DB,content[1],await readInput(request,1048576));return json(r,r.status);}
     if(path==='/api/admin/gallery'&&request.method==='POST'){const r=await addPhoto(DB,env.BUCKET,request);return json(r,r.status);}
     const photo=path.match(/^\/api\/admin\/gallery\/([a-f0-9-]{36})$/);
     if(photo&&request.method==='DELETE'){const r=await deletePhoto(DB,env.BUCKET,photo[1]);return json(r,r.status);}
     if(path==='/api/admin/balance-history'&&request.method==='GET'){const r=await balanceHistory(DB,url.searchParams);return json(r,r.status);}
     const audit=path.match(/^\/api\/admin\/students\/([A-Za-z0-9-]+)\/balance-history$/);
     if(audit&&request.method==='GET'){const r=await balanceHistory(DB,url.searchParams,audit[1]);return json(r,r.status);}
     if(path==='/api/admin/attendance'&&request.method==='GET'){const r=await attendanceRoster(DB,null,url.searchParams.get('date')||seoulDate());return json(r,r.status);}
     const attendance=path.match(/^\/api\/admin\/students\/([A-Za-z0-9-]+)\/attendance$/);
     if(attendance){const r=request.method==='GET'?await attendanceHistory(DB,attendance[1],null):request.method==='POST'?await markAttendance(DB,attendance[1],null,await readInput(request,2048)):{status:405,error:'지원하지 않는 요청입니다.'};return json(r,r.status);}
     if(path==='/api/admin/me'&&request.method==='GET')return json({ok:true});
     if(path==='/api/admin/logout'&&request.method==='POST'){await DB.prepare('DELETE FROM member_sessions WHERE token_hash=?').bind(await sha256(requestSessionToken(request,true))).run();return json({ok:true});}
     if(path==='/api/admin/students'&&request.method==='GET'){
      const rows=await allProfiles(DB,url.searchParams.get('includeTest')==='1',url.searchParams.get('includeInactive')==='1');
      const students=[];for(const row of rows)students.push({...await summaryProfile(DB,row),holding:await holdSummary(DB,studentData(row))});
      return json({students});
     }
     if(path==='/api/admin/holds'&&request.method==='GET')return json({holds:await allHolds(DB,url.searchParams.get('includeTest')==='1')});
     if(path==='/api/admin/sync/run'&&request.method==='POST'){const r=await runManualSync(DB);return json(r,r.status);}
     if(path==='/api/admin/sync'&&request.method==='GET'){
      const last=await DB.prepare("SELECT value FROM app_settings WHERE key='last_sheet_sync'").first();const enabled=await DB.prepare("SELECT key FROM app_settings WHERE key='sync_key_hash'").first();return json({lastSync:last?.value||null,configured:!!enabled,manual:await manualSyncStatus(DB)});
     }
     if(path==='/api/admin/sync/key'&&request.method==='POST'){const key=await rotateSyncKey(DB);await clearManualSync(DB);return json({connectionCode:JSON.stringify({url:url.origin,syncKey:key,serviceKey:env.SITES_SYNC_SERVICE_ACCESS||''})});}
     const match=path.match(/^\/api\/admin\/students\/([A-Za-z0-9-]+)\/(history|balance|renew|teachers)$/);
     if(match){
      const [,id,action]=match;
      if(action==='history'&&request.method==='GET')return json({passes:await passHistory(DB,id)});
      if(request.method==='POST'){
       const input=await readInput(request);const r=action==='balance'?await changeBalance(DB,id,input):action==='renew'?await renewPass(DB,id,input):action==='teachers'?await assignTeachers(DB,id,input):{status:405,error:'지원하지 않는 요청입니다.'};
       return json(r,r.status);
      }
     }
     return json({error:'요청한 정보를 찾을 수 없습니다.'},404);
    }
    if(path==='/api/student/login'&&request.method==='POST'){
     if(!checkAttempts(request))return json({error:'시도가 많습니다. 잠시 후 다시 시도해주세요.'},429);
     const input=await readInput(request,512);
     if(!/^\d{4}$/.test(input?.loginId||'')||!/^\d{4}$/.test(input?.password||''))return json({error:'아이디와 비밀번호를 각각 숫자 4자리로 입력해주세요.'},400);
     const result=await DB.prepare('SELECT * FROM member_profiles WHERE login_id=?').bind(input.loginId).all();
     const matches=[];
     for(const row of result.results)if(row.salt&&row.password_hash===await hashPassword(input.loginId,input.password,row.salt)&&studentData(row).status!=='inactive')matches.push(row);
     if(matches.length!==1)return json({error:'아이디 또는 비밀번호가 일치하지 않습니다.'},401);
     attempts.delete(request.headers.get('CF-Connecting-IP')||'local');
     const student=studentData(matches[0]);const token=await newSession(DB,student.id);
     const response=json({student,holding:await holdSummary(DB,student),sessionToken:token});response.headers.set('Set-Cookie',sessionCookie(request,token));return response;
    }
    if(path.startsWith('/api/student/')){
     const id=await sessionId(request,DB);const student=studentData(id?await profile(DB,id):null);
     if(!student||student.status==='inactive')return json({error:'로그인 후 이용해주세요.'},401);
     if(path==='/api/student/attendance'&&request.method==='GET'){const r=await studentAttendance(DB,student,url.searchParams.get('month')||seoulDate().slice(0,7));return json(r,r.status);}
     if(path==='/api/student/me'&&request.method==='GET')return json({student,holding:await holdSummary(DB,student)});
     if(path==='/api/student/logout'&&request.method==='POST'){
      await DB.prepare('DELETE FROM member_sessions WHERE token_hash=?').bind(await sha256(requestSessionToken(request))).run();const r=json({ok:true});r.headers.set('Set-Cookie',sessionCookie(request,'',0));return r;
     }
     if(path==='/api/student/holds'&&request.method==='POST'){
      const result=await registerHold(DB,student,await readInput(request,2048));return result.error?json(result,result.status):json({student,holding:await holdSummary(DB,student)},201);
     }
     const cancel=path.match(/^\/api\/student\/holds\/([A-Za-z0-9-]+)\/cancel$/);
     if(cancel&&request.method==='POST'){
      const r=await cancelHold(DB,student,cancel[1]);return r.error?json(r,r.status):json({student,holding:await holdSummary(DB,student)});
     }
    }
    return json({error:'요청한 정보를 찾을 수 없습니다.'},404);
   }catch(error){
    if(error instanceof SyntaxError||String(error.message).includes('요청'))return json({error:'요청 내용을 확인해주세요.'},400);
    return json({error:'저장 중 문제가 발생했습니다. 잠시 후 다시 시도해주세요.'},500);
   }
  }
  if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});
  const asset=assets[path==='/'?'/index.html':path];if(!asset)return new Response('Not found',{status:404});
  return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(asset.content),c=>c.charCodeAt(0)),{headers:{'Content-Type':asset.type,'Cache-Control':path==='/'||path==='/index.html'?'no-cache':'public, max-age=86400','X-Content-Type-Options':'nosniff'}});
 }
};

export default router;

