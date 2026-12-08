const MAX_PDF_SIZE=10*1024*1024;
const documentData=row=>({id:row.id,name:row.file_name,size:row.byte_size,url:'/api/topic-documents/'+row.id,uploadedAt:row.uploaded_at});
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
const encodedName=name=>encodeURIComponent(name).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase());

export async function uploadTopicDocument(DB,bucket,request){
 if(!bucket)return {status:503,error:'자료 저장소를 준비 중입니다. 잠시 후 다시 시도해주세요.'};
 if(Number(request.headers.get('Content-Length')||0)>MAX_PDF_SIZE+65536)return {status:413,error:'PDF는 10MB 이하로 올려주세요.'};
 let form;try{form=await request.formData();}catch{return {status:400,error:'PDF 업로드 형식을 확인해주세요.'};}
 const file=form.get('pdf');
 if(!file||typeof file.arrayBuffer!=='function'||typeof file.name!=='string'||!file.name.toLowerCase().endsWith('.pdf')||file.name.length>200||file.size===0)return {status:400,error:'PDF 파일을 선택해주세요.'};
 if(file.size>MAX_PDF_SIZE)return {status:413,error:'PDF는 10MB 이하로 올려주세요.'};
 const bytes=new Uint8Array(await file.arrayBuffer());
 const start=new TextDecoder('latin1').decode(bytes.subarray(0,8)),end=new TextDecoder('latin1').decode(bytes.subarray(Math.max(0,bytes.length-2048)));
 if(!start.startsWith('%PDF-')||!end.includes('%%EOF'))return {status:400,error:'올바른 PDF 파일인지 확인해주세요.'};
 const hash=await digest(bytes),existing=await DB.prepare('SELECT * FROM topic_documents WHERE content_hash=?').bind(hash).first();
 if(existing)return {status:200,document:documentData(existing)};
 const id=crypto.randomUUID(),objectKey='topic-documents/'+id+'.pdf',name=file.name.replace(/[\u0000-\u001f\u007f]/g,' ').trim(),now=new Date().toISOString();
 await bucket.put(objectKey,bytes,{httpMetadata:{contentType:'application/pdf'}});
 try{
  const result=await DB.prepare('INSERT OR IGNORE INTO topic_documents (id,file_name,byte_size,content_hash,object_key,uploaded_at) VALUES (?,?,?,?,?,?)').bind(id,name,bytes.length,hash,objectKey,now).run();
  if(!result.meta.changes){
   await bucket.delete(objectKey);
   const duplicate=await DB.prepare('SELECT * FROM topic_documents WHERE content_hash=?').bind(hash).first();
   return duplicate?{status:200,document:documentData(duplicate)}:{status:409,error:'자료가 변경되었습니다. 다시 올려주세요.'};
  }
 }catch(error){try{await bucket.delete(objectKey);}catch{}throw error;}
 return {status:201,document:documentData({id,file_name:name,byte_size:bytes.length,uploaded_at:now})};
}

export async function topicDocumentResponse(DB,bucket,id,head=false){
 const row=await DB.prepare('SELECT * FROM topic_documents WHERE id=?').bind(id).first();
 if(!row)return new Response('Not found',{status:404});
 if(!bucket)return new Response('자료 저장소에 연결할 수 없습니다.',{status:503});
 const object=await bucket.get(row.object_key);if(!object)return new Response('Not found',{status:404});
 return new Response(head?null:object.body,{headers:{'Content-Type':'application/pdf','Content-Length':String(row.byte_size),'Content-Disposition':"inline; filename*=UTF-8''"+encodedName(row.file_name),'Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff',...(object.httpEtag?{ETag:object.httpEtag}:{})}});
}
