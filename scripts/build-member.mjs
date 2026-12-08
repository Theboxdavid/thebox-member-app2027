import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,readdirSync,mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import './setup-local.mjs';
function run(command,args){const r=spawnSync(command,args,{stdio:'inherit',env:{...process.env,PORT:'3000',BASE_PATH:'/'}});if(r.status!==0)process.exit(r.status||1);}
run(process.execPath,['node_modules/typescript/bin/tsc','-p','artifacts/the-box-hub/tsconfig.json','--noEmit']);
run(process.execPath,['artifacts/the-box-hub/node_modules/vite/bin/vite.js','build','--config','artifacts/the-box-hub/vite.config.ts']);
const publicRoot='artifacts/the-box-hub/dist/public',assets={};
const types={html:'text/html; charset=utf-8',js:'text/javascript',mjs:'text/javascript',pdf:'application/pdf',wasm:'application/wasm',css:'text/css',svg:'image/svg+xml',jpg:'image/jpeg',png:'image/png',gs:'text/plain; charset=utf-8'};
function scan(path=''){for(const item of readdirSync(publicRoot+path,{withFileTypes:true})){const name=path+'/'+item.name;if(item.isDirectory())scan(name);else assets[name]={type:types[item.name.split('.').pop()]||'application/octet-stream',content:readFileSync(publicRoot+name).toString('base64')};}}
scan();writeFileSync('worker/public-assets.json',JSON.stringify(assets));
mkdirSync('dist/server',{recursive:true});
const require=createRequire(import.meta.url);
const viteRequire=createRequire(require.resolve('vite/package.json',{paths:['./artifacts/the-box-hub']}));
viteRequire('esbuild').buildSync({entryPoints:['worker/index.js'],outfile:'dist/server/index.js',bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true});
