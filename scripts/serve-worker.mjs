import {mkdirSync} from 'node:fs';
mkdirSync('.local',{recursive:true});
import http from 'node:http';
import worker from '../dist/server/index.js';
import {localD1} from './local-d1.mjs';
import {localR2} from './local-r2.mjs';
const BUCKET=localR2(process.env.THEBOX_PREVIEW_MEDIA||'./.local/thebox-preview-media');
const ownerId='local-preview-owner';
const DB=localD1(process.env.THEBOX_PREVIEW_DB || './.local/thebox-preview.sqlite');
http.createServer(async(req,res)=>{
 try{
 const parts=[];for await(const chunk of req)parts.push(chunk);
 const request=new Request(`http://${req.headers.host}${req.url}`,{method:req.method,headers:{...req.headers,'oai-authenticated-user-id':process.env.THEBOX_PREVIEW_OWNER_SUBJECT??ownerId},...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(parts)}:{})});
 const response=await worker.fetch(request,{DB,BUCKET,ADMIN_LOGIN_ID:process.env.ADMIN_LOGIN_ID,ADMIN_PASSWORD:process.env.ADMIN_PASSWORD,OWNER_ONLY_SETUP:process.env.THEBOX_PREVIEW_OWNER_SETUP||'0'});
 res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(500);res.end('Server error');}
}).listen(3000,'0.0.0.0',()=>console.log('Member preview ready on port 3000'));
