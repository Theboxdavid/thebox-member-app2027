import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
import {localD1} from './local-d1.mjs';
const DB=localD1(),originalFetch=globalThis.fetch,owner='manual-sync-owner',version='2026-11-28.2';
let admin=null,key=null,fetchCalls=[];
async function req(path,body,{asOwner=true,authenticated=true,origin}={}){
 const headers={'Content-Type':'application/json'};if(asOwner)headers['oai-authenticated-user-id']=owner;if(authenticated&&admin)headers['X-Thebox-Admin-Session']=admin;if(authenticated&&key)headers['X-Thebox-Sync-Key']=key;if(origin)headers.Origin=origin;
 const response=await worker.fetch(new Request('https://test.example'+path,{method:body===undefined?'GET':'POST',headers,...(body===undefined?{}:{body:JSON.stringify(body)})}),{DB,OWNER_ONLY_SETUP:'1',ADMIN_LOGIN_ID:'3891',ADMIN_PASSWORD:'5816'});
 return {status:response.status,body:await response.json()};
}
const response=value=>new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}});
const completed={state:'completed',version,checked:59,changed:1,conflicts:0,errors:[]};
const mock=fn=>{fetchCalls=[];globalThis.fetch=async(url,init)=>{fetchCalls.push({url:String(url),init});if(!['follow','manual'].includes(init.redirect))throw new TypeError('Invalid redirect value: edge fetch only supports follow or manual');return fn(String(url),init);};};
try{
 assert.equal((await req('/api/admin/sync/run',{}, {asOwner:false,authenticated:false})).status,401);
 admin=(await req('/api/admin/login',{loginId:'3891',password:'5816'})).body.sessionToken;
 assert.equal((await req('/api/admin/sync/run',{})).status,409);
 key=JSON.parse((await req('/api/admin/sync/key',{})).body.connectionCode).syncKey;
 const token='a'.repeat(64),url='https://script.google.com/macros/s/AKfycb-example-deployment-id/exec';
 const config={url,token,version};mock(()=>{throw new Error('Unexpected network access');});
 assert.equal((await req('/api/sync/web-app',config,{authenticated:false})).status,401);
 for(const target of ['http://127.0.0.1/exec','https://script.google.com.evil.test/macros/s/AKfycb-example-deployment-id/exec',url+'?token=x',url.replace('/exec','/dev')])assert.equal((await req('/api/sync/web-app',{...config,url:target})).status,400);
 assert.equal(fetchCalls.length,0);
 assert.equal((await req('/api/sync/web-app',config)).status,200);
 let status=(await req('/api/admin/sync')).body;assert.equal(status.manual.connected,true);assert(!JSON.stringify(status).includes(token));
 assert.equal((await req('/api/admin/sync/run',{}, {asOwner:false})).status,401);
 assert.equal((await req('/api/admin/sync/run',{}, {origin:'https://foreign.example'})).status,403);
 const records=()=>JSON.stringify(DB.sqlite.prepare('SELECT id,data_json,baseline_json FROM member_profiles ORDER BY id').all());const before=records();
 mock((target,init)=>{assert.equal(target,url);const body=JSON.parse(init.body);assert.equal(body.action,'thebox.sync');assert.equal(body.token,token);assert(body.requestId);assert(!target.includes(token));return response(completed);});
 let result=await req('/api/admin/sync/run',{});assert.equal(result.status,200);assert.equal(result.body.run.state,'completed');assert.equal(result.body.run.changed,1);assert.equal(records(),before);
 status=(await req('/api/admin/sync')).body;assert.equal(status.manual.lastRun.state,'completed');assert(!JSON.stringify(status).includes(token));
 mock(()=>response({...completed,state:'conflicts',conflicts:2,errors:['Check source row '+token]}));result=await req('/api/admin/sync/run',{});assert.equal(result.status,200);assert.equal(result.body.run.state,'conflicts');assert(!JSON.stringify(result.body).includes(token));
 mock((target,init)=>target===url?new Response(null,{status:302,headers:{Location:'https://script.googleusercontent.com/macros/echo?one_time=example'}}):(assert.equal(init.method,'GET'),assert.equal(init.body,undefined),assert.equal(init.redirect,'manual'),response(completed)));
 assert.equal((await req('/api/admin/sync/run',{})).status,200);assert.equal(fetchCalls.length,2);
 // A second redirect must stop here; never follow it or send the trigger secret again.
 for(const redirectStatus of [301,302,303,307,308]){mock(target=>target===url?new Response(null,{status:302,headers:{Location:'https://script.googleusercontent.com/macros/echo?one_time=example'}}):new Response(null,{status:redirectStatus,headers:{Location:'https://evil.example/collect'}}));result=await req('/api/admin/sync/run',{});assert.equal(result.status,502);assert.equal(result.body.run.state,'failed');assert.equal(fetchCalls.length,2);assert.equal(fetchCalls[1].init.body,undefined);assert.equal(fetchCalls[1].init.headers,undefined);}
 mock(()=>new Response(null,{status:302,headers:{Location:'https://evil.example/collect'}}));assert.equal((await req('/api/admin/sync/run',{})).status,502);assert.equal(fetchCalls.length,1);
 mock(()=>new Response('<html>Sign in</html>'));result=await req('/api/admin/sync/run',{});assert.equal(result.status,502);assert.equal(result.body.run.state,'failed');
 mock(()=>response({...completed,conflicts:1}));assert.equal((await req('/api/admin/sync/run',{})).status,502);
 mock(()=>response({state:'busy',version}));assert.equal((await req('/api/admin/sync/run',{})).status,409);
 mock(()=>{const error=new Error('aborted');error.name='AbortError';throw error;});result=await req('/api/admin/sync/run',{});assert.equal(result.status,502);assert.equal(result.body.run.state,'timeout');
 let release;mock(()=>new Promise(resolve=>{release=()=>resolve(response(completed));}));const pending=req('/api/admin/sync/run',{});while(!release)await new Promise(r=>setTimeout(r,1));assert.equal((await req('/api/admin/sync/run',{})).status,409);release();assert.equal((await pending).status,200);
 assert.equal(records(),before);
 await req('/api/admin/sync/key',{});assert.equal((await req('/api/admin/sync')).body.manual.connected,false);
 console.log('Passed: owner-only manual sync, authenticated registration, edge-compatible fetch redirects, rejected secondary redirects, restricted Google URLs/redirects, secret redaction, completed/partial/busy/error/timeout results, concurrent-run lock, key rotation and unchanged student data.');
}finally{globalThis.fetch=originalFetch;DB.sqlite.close();}
