import {activeRoster,finishRosterSync} from './roster-sync.js';
const CONFIG='manual_sync_config',JOB='manual_sync_job';
function publicRun(run){if(!run)return null;return Object.fromEntries(['id','state','startedAt','finishedAt','checked','changed','conflicts','errors','message','archived','archiveSkipped','rosterReconciled'].filter(key=>Object.hasOwn(run,key)).map(key=>[key,run[key]]));}
const scriptUrl=value=>typeof value==='string'&&/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{15,200}\/exec$/.test(value);
async function setting(DB,key){const row=await DB.prepare('SELECT value FROM app_settings WHERE key=?').bind(key).first();try{return row?JSON.parse(row.value):null;}catch{return null;}}
function cleanMessage(value){return String(value||'').replace(/[a-f0-9]{64}/gi,'[보호된 값]').slice(0,300);}
export async function manualSyncStatus(DB){
 const [config,lastRun]=await Promise.all([setting(DB,CONFIG),setting(DB,JOB)]);
 return {connected:!!config&&scriptUrl(config.url)&&/^[a-f0-9]{64}$/.test(config.token),version:config?.version||null,lastRun:publicRun(lastRun)};
}
export async function registerManualSync(DB,input){
 if(!scriptUrl(input?.url)||!/^\d{4}-\d{2}-\d{2}\.\d+$/.test(input?.version||'')||!/^[a-f0-9]{64}$/.test(input?.token||''))return {status:400,error:'게시된 Apps Script 웹앱 주소와 연결 정보를 확인해주세요.'};
 const config={url:input.url,token:input.token,version:input.version};
 await DB.prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(CONFIG,JSON.stringify(config)).run();
 return {status:200,connected:true,version:input.version};
}
export async function clearManualSync(DB){await DB.prepare('DELETE FROM app_settings WHERE key IN (?,?)').bind(CONFIG,JOB).run();}
export async function runManualSync(DB){
 const config=await setting(DB,CONFIG);
 if(!config||!scriptUrl(config.url)||!/^[a-f0-9]{64}$/.test(config.token||''))return {status:409,error:'구글 시트 연결 탭에서 사이트 동기화를 먼저 연결해주세요.'};
 const now=Date.now(),job={id:crypto.randomUUID(),state:'running',startedAt:new Date(now).toISOString(),finishedAt:null};
 const internal={...job,baseline:await activeRoster(DB),receipt:{ids:[],failed:0}};
 const lock=await DB.prepare("INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE json_extract(app_settings.value,'$.state')!='running' OR json_extract(app_settings.value,'$.startedAt')<?").bind(JOB,JSON.stringify(internal),new Date(now-120000).toISOString()).run();
 if(!lock.meta.changes)return {status:409,error:'동기화가 이미 진행 중입니다. 잠시 후 결과를 확인해주세요.'};
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),55000);
 let httpStatus=200;
 try{
  let response=await fetch(config.url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'thebox.sync',token:config.token,requestId:job.id}),redirect:'manual',signal:controller.signal});
  // Google ContentService returns its JSON through a one-time Google-owned URL.
  if([301,302,303].includes(response.status)){
   const target=new URL(response.headers.get('Location')||'',config.url);
   if(target.protocol!=='https:'||target.hostname!=='script.googleusercontent.com'||!target.pathname.startsWith('/macros/'))throw new Error('허용되지 않은 응답 주소입니다. Apps Script 웹앱 배포 설정을 확인해주세요.');
   response=await fetch(target.href,{method:'GET',redirect:'manual',signal:controller.signal});
   if(response.status>=300&&response.status<400)throw new Error('Google 응답 주소가 다시 이동했습니다. 웹앱 접근 권한과 배포 주소를 확인해주세요.');
  }
  if(!response.ok)throw new Error('Apps Script 호출이 거절됐습니다. 웹앱 실행 권한과 배포 버전을 확인해주세요.');
  let result;try{result=await response.json();}catch{throw new Error('Apps Script가 올바른 결과를 반환하지 않았습니다. 웹앱 접근 권한을 모든 사용자로 설정하고 새 버전을 배포해주세요.');}
  if(result?.version!==config.version||!['completed','conflicts','busy','failed'].includes(result.state))throw new Error('Apps Script 배포 버전이 다릅니다. 최신 코드로 새 버전을 배포하고 다시 연결해주세요.');
  if(result.state==='completed'||result.state==='conflicts'){
   if(!Number.isInteger(result.checked)||result.checked<0||result.checked>200||!Number.isInteger(result.changed)||result.changed<0||result.changed>result.checked||!Number.isInteger(result.conflicts)||result.conflicts<0||result.conflicts>5000||(result.state==='completed'&&result.conflicts!==0)||(result.state==='conflicts'&&result.conflicts===0))throw new Error('동기화 결과 형식을 확인할 수 없습니다.');
   Object.assign(job,{state:result.state,checked:result.checked,changed:result.changed,conflicts:result.conflicts,errors:Array.isArray(result.errors)?result.errors.slice(0,10).map(cleanMessage):[]});
   if(result.state==='completed')Object.assign(job,await finishRosterSync(DB,job,result));
  }else if(result.state==='busy'){job.state='busy';job.message='구글 시트에서 동기화가 이미 진행 중입니다. 잠시 후 다시 확인해주세요.';httpStatus=409;}
  else throw new Error(cleanMessage(result.message)||'시트 동기화를 완료하지 못했습니다. 동기화 로그를 확인해주세요.');
 }catch(error){job.state=error.name==='AbortError'?'timeout':'failed';job.message=job.state==='timeout'?'응답 대기 시간이 지났습니다. 시트 작업이 계속될 수 있으니 동기화 로그를 확인한 뒤 다시 시도해주세요.':cleanMessage(error.message);httpStatus=502;}
 finally{clearTimeout(timer);job.finishedAt=new Date().toISOString();await DB.prepare("UPDATE app_settings SET value=? WHERE key=? AND json_extract(value,'$.id')=?").bind(JSON.stringify(job),JOB,job.id).run();}
 return {status:httpStatus,run:job,...(httpStatus!==200?{error:job.message}:{})};
}
