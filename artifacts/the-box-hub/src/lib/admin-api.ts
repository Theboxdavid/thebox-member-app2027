const KEY="thebox-admin-session-v1";
let token:string|null=null;
export function saveAdminSession(value:string|null){token=value;try{if(value)sessionStorage.setItem(KEY,value);else sessionStorage.removeItem(KEY);}catch{}}
export async function adminFetch(path:string,init:RequestInit={}){
 if(!token)try{token=sessionStorage.getItem(KEY);}catch{}
 const headers=new Headers(init.headers);if(token)headers.set('X-Thebox-Admin-Session',token);
 return fetch(path,{...init,headers,credentials:'same-origin',cache:'no-store'});
}
export async function adminRequest(path:string,init:RequestInit={}){
 const response=await adminFetch(path,init);const body=await response.json();
 if(!response.ok){if(response.status===401)saveAdminSession(null);throw new Error(body.error||'요청을 처리하지 못했습니다.');}
 return body;
}
