import {mkdirSync,writeFileSync,readFileSync,existsSync,unlinkSync} from 'node:fs';
import {resolve} from 'node:path';
export function localR2(directory=null){
 const memory=new Map();if(directory)mkdirSync(directory,{recursive:true});
 const path=key=>resolve(directory,Buffer.from(key).toString('hex'));
 return {
  async put(key,value,options={}){const bytes=new Uint8Array(value);if(directory)writeFileSync(path(key),bytes);else memory.set(key,bytes);return {key};},
  async get(key){const bytes=directory?(existsSync(path(key))?new Uint8Array(readFileSync(path(key))):null):memory.get(key);return bytes?{body:bytes,httpEtag:'"local-photo"'}:null;},
  async delete(key){if(directory){if(existsSync(path(key)))unlinkSync(path(key));}else memory.delete(key);},
  memory,
 };
}
