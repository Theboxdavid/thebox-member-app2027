import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,readdirSync,mkdirSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
if(existsSync(new URL('./setup-local.mjs',import.meta.url)))await import('./setup-local.mjs');
function run(args){const r=spawnSync(process.execPath,args,{stdio:'inherit',env:{...process.env,PORT:'3000',BASE_PATH:'/'}});if(r.status!==0)process.exit(r.status||1);}
run(['node_modules/typescript/bin/tsc','-p','artifacts/the-box-hub/tsconfig.json','--noEmit']);
run(['artifacts/the-box-hub/node_modules/vite/bin/vite.js','build','--config','artifacts/the-box-hub/vite.config.ts']);
const directory='artifacts/the-box-hub/dist/public',assets={};
const types={html:'text/html; charset=utf-8',js:'text/javascript',mjs:'text/javascript',css:'text/css',svg:'image/svg+xml',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',pdf:'application/pdf',wasm:'application/wasm',gs:'text/plain; charset=utf-8'};
function scan(path=''){for(const entry of readdirSync(directory+path,{withFileTypes:true})){const name=path+'/'+entry.name;if(entry.isDirectory())scan(name);else assets[name]={type:types[entry.name.split('.').pop()]||'application/octet-stream',content:readFileSync(directory+name).toString('base64')};}}
scan();writeFileSync('worker/public-assets.json',JSON.stringify(assets));mkdirSync('dist/server',{recursive:true});
const require=createRequire(import.meta.url),viteRequire=createRequire(require.resolve('vite/package.json',{paths:['./artifacts/the-box-hub']}));
viteRequire('esbuild').buildSync({entryPoints:['worker/index.js'],outfile:'dist/server/index.js',bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true});
