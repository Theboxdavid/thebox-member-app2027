import defaultTopic from '../artifacts/the-box-hub/src/data/default-topic.json';
const photoData=row=>({id:row.id,src:'/api/media/'+row.id,caption:row.caption,uploadedAt:row.uploaded_at});
export async function sharedState(DB){
 const [content,photos]=await Promise.all([DB.prepare('SELECT key,value,revision,updated_at FROM shared_content').all(),DB.prepare('SELECT id,caption,uploaded_at FROM gallery_photos ORDER BY uploaded_at DESC,id DESC').all()]);
 const byKey=Object.fromEntries(content.results.map(r=>[r.key,r]));
 return {topic:byKey.topic?JSON.parse(byKey.topic.value):defaultTopic,topicRevision:byKey.topic?.revision??null,notices:byKey.notices?JSON.parse(byKey.notices.value):[],noticesRevision:byKey.notices?.revision??null,gallery:photos.results.map(photoData)};
}
function string(value,max,label){if(typeof value!=='string'||value.length>max)throw new Error(label+'을 확인해주세요.');return value;}
function safeLink(value){string(value,2048,'링크');if(value&&!/^(https?:\/\/|\/(?!\/)|assets\/|#)/.test(value))throw new Error('링크는 https 주소 또는 앱 자료 경로를 사용해주세요.');return value;}
export function validateContent(key,value){
 if(key==='topic'){
  if(!value||!Array.isArray(value.sessions)||value.sessions.length<1||value.sessions.length>12||!value.event)throw new Error('수업 주제 형식을 확인해주세요.');
  const sessions=value.sessions.map(s=>{
   const pairs=(list,max,label)=>{if(!Array.isArray(list)||list.length>100)throw new Error(label+'을 확인해주세요.');return list.map(p=>{if(!Array.isArray(p)||p.length!==2)throw new Error(label+'을 확인해주세요.');return [string(p[0],max,label),string(p[1],max,label)];});};
   return {title:string(s.title,200,'주제 제목'),desc:string(s.desc,3000,'주제 설명'),pdf:safeLink(s.pdf),words:pairs(s.words,300,'단어'),phrases:pairs(s.phrases,600,'표현')};
  });
  const e=value.event,event={title:string(e.title,200,'이벤트 제목'),desc:string(e.desc,3000,'이벤트 설명'),date:string(e.date,10,'이벤트 날짜')};
  if(event.date&&(!/^\d{4}-\d{2}-\d{2}$/.test(event.date)||Number.isNaN(Date.parse(event.date))||new Date(event.date).toISOString().slice(0,10)!==event.date))throw new Error('이벤트 날짜를 확인해주세요.');
  if(e.imageUrl)event.imageUrl=safeLink(e.imageUrl);
  return {sessions,event};
 }
 if(key==='notices'){
  if(!Array.isArray(value)||value.length>200)throw new Error('공지 목록을 확인해주세요.');const ids=new Set();
  return value.map(n=>{if(typeof n.id!=='string'||!/^[A-Za-z0-9-]{1,100}$/.test(n.id)||ids.has(n.id))throw new Error('공지 번호를 확인해주세요.');ids.add(n.id);if(typeof n.pinned!=='boolean'||typeof n.createdAt!=='string'||!Number.isFinite(Date.parse(n.createdAt)))throw new Error('공지 형식을 확인해주세요.');return {id:n.id,title:string(n.title,200,'공지 제목'),content:string(n.content,12000,'공지 내용'),pinned:n.pinned,createdAt:new Date(n.createdAt).toISOString()};});
 }
 throw new Error('저장할 내용을 확인해주세요.');
}
export async function writeContent(DB,key,input){
 if(!input||!(input.revision===null||Number.isInteger(input.revision)&&input.revision>=0))return {status:400,error:'내용 버전을 확인해주세요.'};
 let value;try{value=validateContent(key,input.value);}catch(e){return {status:400,error:e.message};}
 const serialized=JSON.stringify(value),now=new Date().toISOString();
 const result=input.revision===null?await DB.prepare('INSERT OR IGNORE INTO shared_content (key,value,revision,updated_at) VALUES (?,?,0,?)').bind(key,serialized,now).run():await DB.prepare('UPDATE shared_content SET value=?,revision=revision+1,updated_at=? WHERE key=? AND revision=?').bind(serialized,now,key,input.revision).run();
 if(!result.meta.changes)return {status:409,error:'다른 곳에서 내용이 변경되었습니다. 최신 내용을 불러온 뒤 다시 저장해주세요.'};
 return {status:200,value,revision:input.revision===null?0:input.revision+1};
}
function imageType(bytes){if(bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';if(bytes.length>=8&&[137,80,78,71,13,10,26,10].every((x,i)=>bytes[i]===x))return 'image/png';if(bytes.length>=12&&String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP')return 'image/webp';return null;}
export async function addPhoto(DB,bucket,request){
 if(!bucket)return {status:503,error:'사진 저장소를 준비 중입니다. 잠시 후 다시 시도해주세요.'};
 if(Number(request.headers.get('Content-Length')||0)>3*1024*1024)return {status:413,error:'사진 크기를 줄여 다시 올려주세요.'};
 let form;try{form=await request.formData();}catch{return {status:400,error:'사진 업로드 형식을 확인해주세요.'};}
 const file=form.get('photo'),caption=form.get('caption')||'',clientKey=form.get('clientKey');
 if(!file||typeof file.arrayBuffer!=='function'||file.size>2*1024*1024||file.size===0||typeof caption!=='string'||caption.length>200||typeof clientKey!=='string'||!/^[A-Za-z0-9-]{1,100}$/.test(clientKey))return {status:400,error:'사진 파일과 설명을 확인해주세요. 사진은 2MB 이하로 올려주세요.'};
 const existing=await DB.prepare('SELECT * FROM gallery_photos WHERE client_key=?').bind(clientKey).first();if(existing)return {status:200,photo:photoData(existing)};
 const bytes=new Uint8Array(await file.arrayBuffer()),type=imageType(bytes);if(!type)return {status:400,error:'JPG, PNG 또는 WebP 사진을 올려주세요.'};
 const id=crypto.randomUUID(),key='gallery/'+id,now=new Date().toISOString();
 await bucket.put(key,bytes,{httpMetadata:{contentType:type}});
 try{
  const result=await DB.prepare('INSERT OR IGNORE INTO gallery_photos (id,client_key,object_key,content_type,caption,uploaded_at) VALUES (?,?,?,?,?,?)').bind(id,clientKey,key,type,caption,now).run();
  if(!result.meta.changes){await bucket.delete(key);const duplicate=await DB.prepare('SELECT * FROM gallery_photos WHERE client_key=?').bind(clientKey).first();return duplicate?{status:200,photo:photoData(duplicate)}:{status:409,error:'사진 목록이 변경되었습니다. 다시 올려주세요.'};}
 }catch(e){await bucket.delete(key).catch(()=>{});throw e;}
 return {status:201,photo:{id,src:'/api/media/'+id,caption,uploadedAt:now}};
}
export async function deletePhoto(DB,bucket,id){
 if(!bucket)return {status:503,error:'사진 저장소에 연결하지 못했습니다.'};
 const row=await DB.prepare('SELECT object_key FROM gallery_photos WHERE id=?').bind(id).first();if(!row)return {status:200,ok:true};
 await DB.prepare('DELETE FROM gallery_photos WHERE id=?').bind(id).run();await bucket.delete(row.object_key);return {status:200,ok:true};
}
export async function photoResponse(DB,bucket,id,head=false){
 const row=await DB.prepare('SELECT object_key,content_type FROM gallery_photos WHERE id=?').bind(id).first();if(!row)return new Response('Not found',{status:404});
 if(!bucket)return new Response('Unavailable',{status:503});
 const object=await bucket.get(row.object_key);if(!object)return new Response('Not found',{status:404});
 return new Response(head?null:object.body,{headers:{'Content-Type':row.content_type,'Cache-Control':'private, max-age=300','X-Content-Type-Options':'nosniff',...(object.httpEtag?{ETag:object.httpEtag}:{})}});
}
