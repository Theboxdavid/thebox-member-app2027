/** 더박스 구글 시트 연결. 시트에 바인딩된 Apps Script에 붙여넣으세요. */
var TB_SYNC_VERSION='2026-11-28.2';
var TB_COLUMNS={name:'이름',phone:'전화번호',course:'수강반',className:'반명',classDays:'수업요일',classTime:'수업시간',paidCount:'결제횟수',remainingCount:'잔여횟수',purchaseMonths:'개월',status:'상태',teachers:'선생님',passId:'수강권번호'};
function onTheBoxOpen(){SpreadsheetApp.getUi().createMenu('더박스 연결').addItem('연결 설정','configureTheBox').addItem('외부 통신 권한 승인','authorizeTheBoxConnection').addItem('연결 확인 (읽기 전용)','checkTheBoxConnection').addItem('처음 동기화 / 지금 동기화','syncTheBox').addSeparator().addItem('자동 동기화 켜기','enableTheBoxSync').addItem('자동 동기화 끄기','disableTheBoxSync').addToUi();}
function installTheBoxMenu(){
 var ss=SpreadsheetApp.getActiveSpreadsheet();if(!ss)throw new Error('학생 명단 시트의 확장 프로그램에서 Apps Script를 열어주세요.');
 PropertiesService.getScriptProperties().setProperty('THEBOX_SPREADSHEET_ID',ss.getId());
 ScriptApp.getProjectTriggers().forEach(function(t){if(t.getHandlerFunction()==='onTheBoxOpen')ScriptApp.deleteTrigger(t);});
 ScriptApp.newTrigger('onTheBoxOpen').forSpreadsheet(ss).onOpen().create();onTheBoxOpen();
}
function tbSpreadsheet_(){var id=PropertiesService.getScriptProperties().getProperty('THEBOX_SPREADSHEET_ID');return id?SpreadsheetApp.openById(id):SpreadsheetApp.getActiveSpreadsheet();}
function configureTheBox(){
 var ui=SpreadsheetApp.getUi(),p=PropertiesService.getScriptProperties();
 var r=ui.prompt('더박스 연결 설정','앱 관리자 화면에서 만든 연결코드를 붙여넣으세요.',ui.ButtonSet.OK_CANCEL);
 if(r.getSelectedButton()!==ui.Button.OK)return;
 var c;try{c=JSON.parse(r.getResponseText().trim());}catch(e){ui.alert('올바른 연결코드를 붙여넣어주세요.');return;}
 if(!c.url||!/^https:\/\//.test(c.url)||!/^[a-f0-9]{64}$/.test(c.syncKey||'')){ui.alert('앱 주소와 연결키 형식을 확인해주세요.');return;}
 p.setProperties({THEBOX_SPREADSHEET_ID:SpreadsheetApp.getActiveSpreadsheet().getId(),THEBOX_URL:c.url.replace(/\/$/,''),THEBOX_SYNC_KEY:c.syncKey,THEBOX_SERVICE_KEY:c.serviceKey||''});
 ui.alert('설정을 저장했습니다. 처음 동기화를 실행하고 앱_동기화로그를 확인해주세요.');
}
function tbApi_(path,data){
 var p=PropertiesService.getScriptProperties(),url=p.getProperty('THEBOX_URL'),key=p.getProperty('THEBOX_SYNC_KEY');
 if(!url||!key)throw new Error('더박스 연결 → 연결 설정을 먼저 실행해주세요.');
 var headers={'X-Thebox-Sync-Key':key};var service=p.getProperty('THEBOX_SERVICE_KEY');if(service)headers['OAI-Sites-Authorization']='Bearer '+service;
 var options={method:data===undefined?'get':'post',headers:headers,muteHttpExceptions:true};
 if(data!==undefined){options.contentType='application/json';options.payload=JSON.stringify(data);}
 var r=UrlFetchApp.fetch(url+path,options),body;
 try{body=JSON.parse(r.getContentText());}catch(e){throw new Error('앱 연결에 실패했습니다. 비공개 앱의 서비스 접근키와 앱 주소를 확인해주세요.');}
 if(r.getResponseCode()>=400)throw new Error(body.error||'앱 요청 실패 ('+r.getResponseCode()+')');return body;
}
function tbPhone_(v){var s=String(v||'').trim();return !s||s==='-'?null:s.replace(/\D/g,'');}
function tbNumber_(v){if(v===null||v===undefined||String(v).trim()==='')return null;var n=Number(v);if(!isFinite(n)||Math.floor(n)!==n||n<0)throw new Error('횟수와 개월수는 정수로 입력해주세요.');return n;}
function tbEqual_(a,b,field){
 function normalize(v){
  if(v===undefined||v===null)return null;
  if(typeof v!=='string')return v;
  if(field==='classTime'){var m=v.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);if(m)return ('0'+m[1]).slice(-2)+':'+m[2]+':'+(m[3]||'00');}
  if(field==='classDays'){var order=['월','화','수','목','금','토','일'],parts=v.replace(/요일/g,'').split(/[,/·\s]+/).filter(Boolean);if(parts.length&&parts.every(function(x){return order.indexOf(x)>=0;}))return parts.filter(function(x,i){return parts.indexOf(x)===i;}).sort(function(x,y){return order.indexOf(x)-order.indexOf(y);}).join(',');}
  return v;
 }
 return JSON.stringify(normalize(a))===JSON.stringify(normalize(b));
}
// Parse every field from the same displayed snapshot; do not mix two read times.
function tbFieldValue_(field,value){
 if(field==='phone')return tbPhone_(value);
 if(['paidCount','remainingCount','purchaseMonths'].indexOf(field)>=0)return tbNumber_(value);
 return String(value===null||value===undefined?'':value).trim()||null;
}
function tbSameRow_(a,b){return JSON.stringify(a)===JSON.stringify(b);}
function tbAssertRowUnchanged_(sheet,row,original,width){
 if(!tbSameRow_(sheet.getRange(row,1,1,width).getDisplayValues()[0],original))throw new Error('입력 중인 행입니다. 입력값을 보존하고 다음 동기화에서 다시 확인합니다.');
}
function tbSheetValue_(value){return typeof value==='string'&&value!=='-'&&/^[=+@-]/.test(value)?"'"+value:value;}
function tbLog_(ss,message){var s=ss.getSheetByName('앱_동기화로그')||ss.insertSheet('앱_동기화로그');if(!s.getLastRow())s.appendRow(['시간','내용']);s.appendRow([new Date(),message]);}
// Read-only connection and duplicate review, before any IDs or student values are written.
function tbReviewSheet_(sheet,state){
 if(!sheet)throw new Error('학생정보 탭을 찾을 수 없습니다.');
 var headers=sheet.getRange(1,1,1,sheet.getLastColumn()).getDisplayValues()[0].map(function(v){return String(v).trim();}),column={},seenHeaders={};
 headers.forEach(function(h,i){if(h&&seenHeaders[h])throw new Error(h+' 열 제목이 중복되었습니다.');if(h)seenHeaders[h]=true;column[h]=i;});
 ['이름','전화번호','결제횟수','잔여횟수','개월'].forEach(function(h){if(column[h]===undefined)throw new Error(h+' 열이 필요합니다.');});
 var byId={},byPhone={},byName={};
 state.students.forEach(function(s){byId[s.id]=s;if(s.data.phone)byPhone[s.data.phone]=(byPhone[s.data.phone]||[]).concat([s]);byName[s.data.name]=(byName[s.data.name]||[]).concat([s]);});
 var rows=sheet.getLastRow()>1?sheet.getRange(2,1,sheet.getLastRow()-1,headers.length).getDisplayValues():[],idRows={},phoneRows={},count=0;
 rows.forEach(function(row,offset){
  var name=String(row[column['이름']]||'').trim();if(!name)return;count++;
  var phone=tbPhone_(row[column['전화번호']]),id=column['회원번호']===undefined?'':String(row[column['회원번호']]||'').trim();
  if(!id){var pm=phone?byPhone[phone]||[]:[],nm=byName[name]||[];if(pm.length===1)id=pm[0].id;else if(nm.length===1&&(!phone||!nm[0].data.phone||phone===nm[0].data.phone))id=nm[0].id;}
  if(id)idRows[id]=(idRows[id]||[]).concat([offset+2]);if(phone)phoneRows[phone]=(phoneRows[phone]||[]).concat([offset+2]);
 });
 var duplicates=[];
 [idRows,phoneRows].forEach(function(map){Object.keys(map).forEach(function(k){if(map[k].length>1){var label=map[k].join(', ')+'행';if(duplicates.indexOf(label)<0)duplicates.push(label);}});});
 if(duplicates.length)throw new Error('같은 학생 또는 전화번호로 연결되는 중복 행이 있습니다: '+duplicates.join(' / ')+'. 중복을 정리한 뒤 다시 연결 확인을 실행해주세요. 학생 데이터는 전송하지 않았습니다.');
 return {count:count,appCount:state.students.length};
}
function authorizeTheBoxConnection(){
 ScriptApp.requireScopes(ScriptApp.AuthMode.FULL,['https://www.googleapis.com/auth/script.external_request']);
 checkTheBoxConnection();
}
function checkTheBoxConnection(){
 // Keep permission requests outside error handling so Google can display its consent screen.
 ScriptApp.requireScopes(ScriptApp.AuthMode.FULL,['https://www.googleapis.com/auth/script.external_request']);
 var ui=SpreadsheetApp.getUi();
 try{var ss=tbSpreadsheet_(),state=tbApi_('/api/sync/state'),review=tbReviewSheet_(ss.getSheetByName('학생정보'),state);ui.alert('연결 확인 완료','앱 학생 '+review.appCount+'명 / 시트 학생 '+review.count+'명. 필수 열과 중복 검사를 통과했습니다. 학생 데이터는 변경하지 않았습니다. 이제 처음 동기화를 실행할 수 있습니다.',ui.ButtonSet.OK);}
 catch(e){ui.alert('연결 확인 실패',e.message,ui.ButtonSet.OK);throw e;}
}
function syncTheBox(){
 var lock=LockService.getScriptLock();if(!lock.tryLock(30000))return {state:'busy',version:TB_SYNC_VERSION};
 var ss=tbSpreadsheet_();
 try{
  var sheet=ss.getSheetByName('학생정보');if(!sheet)throw new Error('학생정보 탭을 찾을 수 없습니다.');
  var state=tbApi_('/api/sync/state');tbReviewSheet_(sheet,state);var byId={},byPhone={},byName={};
  state.students.forEach(function(s){byId[s.id]=s;if(s.data.phone)byPhone[s.data.phone]=(byPhone[s.data.phone]||[]).concat([s]);byName[s.data.name]=(byName[s.data.name]||[]).concat([s]);});
  var headers=sheet.getRange(1,1,1,sheet.getLastColumn()).getDisplayValues()[0].map(function(v){return v.trim();});
  ['회원번호','수강권번호'].forEach(function(h){if(headers.indexOf(h)<0){headers.push(h);sheet.getRange(1,headers.length).setValue(h);}});
  var column={};headers.forEach(function(h,i){column[h]=i;});
  ['이름','전화번호','결제횟수','잔여횟수','개월'].forEach(function(h){if(column[h]===undefined)throw new Error(h+' 열이 필요합니다.');});
  var last=sheet.getLastRow(),display=last>1?sheet.getRange(2,1,last-1,headers.length).getDisplayValues():[],values=display;
  var pending=[],patches={},errors=[];
  values.forEach(function(row,offset){
   var rowNumber=offset+2,name=String(row[column['이름']]||'').trim();if(!name)return;
   try{
    var phone=tbPhone_(display[offset][column['전화번호']]),id=String(row[column['회원번호']]||'').trim(),known=id?byId[id]:null;
    if(!id){
     var phoneMatches=phone?byPhone[phone]||[]:[],nameMatches=byName[name]||[];
     if(phoneMatches.length===1)known=phoneMatches[0];
     else if(nameMatches.length===1&&(!phone||!nameMatches[0].data.phone||phone===nameMatches[0].data.phone))known=nameMatches[0];
     else if(nameMatches.length||phoneMatches.length)throw new Error('이름·번호가 기존 학생과 겹칩니다. 앱의 회원번호를 확인해주세요.');
     tbAssertRowUnchanged_(sheet,rowNumber,display[offset],headers.length);id=known?known.id:'TB-'+Utilities.getUuid().toUpperCase();sheet.getRange(rowNumber,column['회원번호']+1).setValue(id);display[offset][column['회원번호']]=id;
    }else if(!known&&byId[id]===undefined){/* New IDs stay on the sheet and are reused on retries. */}
    var pass=String(row[column['수강권번호']]||'').trim();
    if(!pass){tbAssertRowUnchanged_(sheet,rowNumber,display[offset],headers.length);pass=known?known.data.passId:'pass-'+Utilities.getUuid();sheet.getRange(rowNumber,column['수강권번호']+1).setValue(pass);display[offset][column['수강권번호']]=pass;}
    var data={};Object.keys(TB_COLUMNS).forEach(function(field){var c=column[TB_COLUMNS[field]],v=c===undefined?null:row[c];if(c===undefined&&known){data[field]=known.data[field]===undefined?null:known.data[field];return;}if(field==='phone')data[field]=phone;else if(field==='passId')data[field]=pass;else if(['paidCount','remainingCount','purchaseMonths'].indexOf(field)>=0)data[field]=tbNumber_(v);else data[field]=c===undefined?null:(String(display[offset][c]||'').trim()||null);});
    data.name=name;var sheetData=JSON.parse(JSON.stringify(data));
    if(known){
     Object.keys(TB_COLUMNS).forEach(function(field){var base=known.baseline[field],app=known.data[field],local=data[field];
      if(!tbEqual_(app,base,field)&&tbEqual_(local,base,field))data[field]=app;
      else if(!tbEqual_(app,base,field)&&!tbEqual_(local,base,field)&&!tbEqual_(local,app,field))throw new Error(TB_COLUMNS[field]+'을 앱과 시트 양쪽에서 변경했습니다. 값을 확인해주세요.');
     });
    }
    pending.push({id:id,baseRevision:known?known.revision:null,data:data,sheetData:sheetData});patches[id]={row:rowNumber,data:data,original:display[offset].slice()};
   }catch(e){errors.push(rowNumber+'행 '+name+': '+e.message);}
  });
  // One sheet lock prevents edit and timer triggers from overlapping. Server revisions protect against admin edits.
  var results=[];for(var start=0;start<pending.length;start+=100){var r=tbApi_('/api/sync/apply',{students:pending.slice(start,start+100)});results=results.concat(r.results);}
  var acknowledgments=[];
  results.forEach(function(r){var patch=patches[r.id];if(r.status==='conflict'){errors.push(patch.row+'행: '+r.error);return;}
   var current=sheet.getRange(patch.row,1,1,headers.length).getDisplayValues()[0];
   if(String(current[column['회원번호']]||'').trim()!==r.id){errors.push(patch.row+'행: 행 위치 또는 회원번호가 바뀌어 시트 덮어쓰기를 건너뛰었습니다.');return;}
   Object.keys(TB_COLUMNS).forEach(function(field){var col=column[TB_COLUMNS[field]];if(col===undefined)return;
    try{
     var value=patch.data[field],now=tbFieldValue_(field,current[col]),original=tbFieldValue_(field,patch.original[col]);
     if(tbEqual_(now,value,field))return; // Unchanged user cells need no write at all.
     if(!tbEqual_(now,original,field)){errors.push(patch.row+'행 '+TB_COLUMNS[field]+': 동기화 도중 입력한 값을 보존했습니다. 다음 동기화에서 반영합니다.');return;}
     var cell=sheet.getRange(patch.row,col+1),latest=tbFieldValue_(field,cell.getDisplayValues()[0][0]);
     if(!tbEqual_(latest,original,field)){errors.push(patch.row+'행 '+TB_COLUMNS[field]+': 최신 입력값을 보존했습니다.');return;}
     if(field==='phone')value=value?value.slice(0,3)+'-'+value.slice(3,7)+'-'+value.slice(7):'-';
     cell.setValue(tbSheetValue_(value===null?'':value));
    }catch(e){errors.push(patch.row+'행 '+TB_COLUMNS[field]+': 입력값을 보존했습니다. '+e.message);}
   });
   var needsAck=Object.keys(TB_COLUMNS).some(function(field){var col=column[TB_COLUMNS[field]];return col!==undefined&&!tbEqual_(tbFieldValue_(field,patch.original[col]),patch.data[field],field);});
   if(needsAck&&typeof r.revision==='number'){
    var confirmed=sheet.getRange(patch.row,1,1,headers.length).getDisplayValues()[0];
    var matches=String(confirmed[column['회원번호']]||'').trim()===r.id&&Object.keys(TB_COLUMNS).every(function(field){var col=column[TB_COLUMNS[field]];try{return col===undefined||tbEqual_(tbFieldValue_(field,confirmed[col]),patch.data[field],field);}catch(e){return false;}});
    if(matches)acknowledgments.push({id:r.id,baseRevision:r.revision,data:patch.data,sheetData:patch.data});
   }
  });
  // Confirm only values actually seen in the sheet; a concurrent operator edit is revision-guarded.
  for(var start=0;start<acknowledgments.length;start+=100){var ack=tbApi_('/api/sync/apply',{students:acknowledgments.slice(start,start+100)});ack.results.forEach(function(r){if(r.status==='conflict')errors.push(patches[r.id].row+'행: 시트 반영 확인 중 다른 수정이 있었습니다. '+r.error);});}
  var fresh=tbApi_('/api/sync/state'),holds=ss.getSheetByName('앱_홀딩내역')||ss.insertSheet('앱_홀딩내역');
  var out=[['홀딩번호','회원번호','이름','수강반','수강권번호','수업일','상태','사유','신청시간','취소시간']];
  fresh.holds.forEach(function(h){out.push([h.id,h.memberId,h.name,h.course,h.passId,h.classDate,h.cancelledAt?'취소됨':'홀딩 완료',h.reason,h.requestedAt,h.cancelledAt||'']);});
  holds.clearContents();holds.getRange(1,1,out.length,out[0].length).setValues(out.map(function(row){return row.map(tbSheetValue_);}));holds.setFrozenRows(1);
  var attendance=ss.getSheetByName('앱_출석내역')||ss.insertSheet('앱_출석내역');
  var studentNames={};fresh.students.forEach(function(s){studentNames[s.id]=s.data.name;});
  var attendanceRows=[['출석번호','회원번호','이름','수업일','상태','기록자','수정시간']];
  (fresh.attendance||[]).forEach(function(a){attendanceRows.push([a.id,a.memberId,studentNames[a.memberId]||'',a.classDate,a.status==='present'?'출석':'결석',({seoyoung:'서영',jiyeon:'지연',admin:'관리자'})[a.recordedBy]||a.recordedBy,a.updatedAt]);});
  attendance.clearContents();attendance.getRange(1,1,attendanceRows.length,attendanceRows[0].length).setValues(attendanceRows.map(function(row){return row.map(tbSheetValue_);}));attendance.setFrozenRows(1);
  var changed=results.filter(function(r){return r.status!=='unchanged'&&r.status!=='conflict';}).length;
  tbLog_(ss,'[v'+TB_SYNC_VERSION+'] 학생 '+pending.length+'명 확인 / 변경 '+changed+'명 / 충돌 '+errors.length+'건'+(errors.length?'\n'+errors.join('\n'):''));
  return {state:errors.length?'conflicts':'completed',checked:pending.length,changed:changed,conflicts:errors.length,errors:errors.slice(0,10),version:TB_SYNC_VERSION};
 }catch(e){tbLog_(ss,e.message);throw e;}finally{lock.releaseLock();}
}
function onTheBoxEdit(e){if(e&&e.range&&e.range.getSheet().getName()==='학생정보')syncTheBox();}
function enableTheBoxSync(){ScriptApp.requireScopes(ScriptApp.AuthMode.FULL,['https://www.googleapis.com/auth/script.external_request','https://www.googleapis.com/auth/script.scriptapp']);disableTheBoxSync();var ss=SpreadsheetApp.getActiveSpreadsheet();ScriptApp.newTrigger('onTheBoxEdit').forSpreadsheet(ss).onEdit().create();ScriptApp.newTrigger('syncTheBox').timeBased().everyMinutes(5).create();SpreadsheetApp.getUi().alert('시트 수정 시와 5분 간격으로 동기화합니다.');}
function disableTheBoxSync(){ScriptApp.getProjectTriggers().forEach(function(t){if(['onTheBoxEdit','syncTheBox'].indexOf(t.getHandlerFunction())>=0)ScriptApp.deleteTrigger(t);});}

// One-time setup after Deploy > New deployment > Web app (execute as owner).
function connectTheBoxWebSync(){return connectTheBoxWebSyncWithUrl();}
function connectTheBoxWebSyncWithUrl(){
 var ui=SpreadsheetApp.getUi();
 var answer=ui.prompt('사이트 동기화 연결','배포 → 배포 관리의 웹 앱 URL을 복사해 붙여넣으세요. 주소는 https://script.google.com/macros/s/ 로 시작하고 /exec로 끝납니다. 배포 ID가 아닌 웹 앱 URL입니다.',ui.ButtonSet.OK_CANCEL);
 if(answer.getSelectedButton()!==ui.Button.OK)return;
 var url=answer.getResponseText().trim();
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{15,200}\/exec$/.test(url))throw new Error('웹 앱 URL을 확인해주세요. 배포 관리의 웹 앱 URL 전체를 복사해야 하며 /exec로 끝나야 합니다.');
 var p=PropertiesService.getScriptProperties(),token=p.getProperty('THEBOX_TRIGGER_TOKEN');
 if(!token){token=(Utilities.getUuid()+Utilities.getUuid()).replace(/-/g,'').toLowerCase();p.setProperty('THEBOX_TRIGGER_TOKEN',token);}
 tbApi_('/api/sync/web-app',{url:url,token:token,version:TB_SYNC_VERSION});
 ui.alert('사이트 동기화 연결 완료. 이제 회원 관리의 지금 동기화 버튼을 사용할 수 있습니다.');
}
function doPost(e){
 function output(value){return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);}
 var input;try{input=JSON.parse(e&&e.postData&&e.postData.contents||'{}');}catch(error){return output({state:'failed',version:TB_SYNC_VERSION,message:'요청 형식을 확인해주세요.'});}
 var secret=PropertiesService.getScriptProperties().getProperty('THEBOX_TRIGGER_TOKEN');
 if(!secret||input.action!=='thebox.sync'||input.token!==secret||typeof input.requestId!=='string'||!/^[A-Za-z0-9-]{10,80}$/.test(input.requestId))return output({state:'failed',version:TB_SYNC_VERSION,message:'허용되지 않은 요청입니다.'});
 try{return output(syncTheBox());}catch(error){return output({state:'failed',version:TB_SYNC_VERSION,message:String(error.message||'동기화 오류').replace(/[a-f0-9]{64}/gi,'[보호된 값]').slice(0,300)});}
}

function doGet(){return ContentService.createTextOutput(JSON.stringify({service:'TheBox sync',version:TB_SYNC_VERSION})).setMimeType(ContentService.MimeType.JSON);}
