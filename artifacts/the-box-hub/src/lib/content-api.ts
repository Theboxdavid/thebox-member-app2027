import {WeeklyTopic,Notice} from '@/types';
import {GalleryPhoto} from './storage';
import {adminRequest} from './admin-api';
export interface SharedContent {topic:WeeklyTopic;topicRevision:number|null;notices:Notice[];noticesRevision:number|null;gallery:GalleryPhoto[];}
export async function readSharedContent(signal?:AbortSignal):Promise<SharedContent>{
 const response=await fetch('/api/content',{credentials:'same-origin',cache:'no-store',signal});const body=await response.json();if(!response.ok)throw new Error(body.error||'공유 내용을 불러오지 못했습니다.');return body;
}
export function writeSharedContent(key:'topic'|'notices',value:WeeklyTopic|Notice[],revision:number|null){return adminRequest('/api/admin/content/'+key,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({value,revision})});}
export interface TopicDocument{id:string;name:string;size:number;url:string;uploadedAt:string;}
export async function uploadTopicPdf(file:File,signal?:AbortSignal):Promise<TopicDocument>{
 const form=new FormData();form.set('pdf',file);
 const result=await adminRequest('/api/admin/topic-documents',{method:'POST',body:form,signal});return result.document;
}
export async function uploadSharedPhoto(photo:GalleryPhoto){
 if(!/^data:image\/(jpeg|png|webp);base64,/.test(photo.src))throw new Error('이 사진의 원본 파일을 다시 선택해주세요.');
 const blob=await (await fetch(photo.src)).blob();const form=new FormData();form.set('photo',blob,'photo');form.set('caption',photo.caption);form.set('clientKey',photo.id);
 return adminRequest('/api/admin/gallery',{method:'POST',body:form});
}
export function removeSharedPhoto(id:string){return adminRequest('/api/admin/gallery/'+id,{method:'DELETE'});}
