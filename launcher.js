'use strict';
const SITE='https://shinobi-chronicles-private.workspace-589433.chatgpt.site';
const ROUTE=new URLSearchParams(location.search).get('mode');
const QA=ROUTE==='test',MODE=ROUTE==='lab'?'test':'main';
const QA_ACCOUNT='qa-local-v1',QA_SAVE='shinobi_v2:github:'+QA_ACCOUNT,QA_RECORD=QA_SAVE+':record';
function qaRecord(){const raw=localStorage.getItem(QA_RECORD);return raw?JSON.parse(raw):{revision:0,data:null}}
async function qaRequest(method='GET',body){
 const record=qaRecord();
 if(method==='GET')return {status:200,...record};
 if(method!=='PUT'||!body||typeof body.data!=='object')throw Error('지원하지 않는 테스트 저장 요청');
 if(body.revision!==record.revision)return {status:409,...record};
 const next={revision:record.revision+1,data:body.data};
 localStorage.setItem(QA_RECORD,JSON.stringify(next));return {status:200,...next};
}
function resetQA(){
 for(const suffix of ['',':cloud-v1',':before-cloud-replace',':record'])localStorage.removeItem(QA_SAVE+suffix);
}
function qaHtml(html){
 const edits=[
 ['첫 선택은 계정에 저장되며 다시 선택할 수 없습니다.','첫 선택은 이 브라우저의 테스트 저장에 기록됩니다.'],
 ['첫 동료와 보석 지급을 계정에 저장하는 중…','첫 동료와 보석을 테스트 저장에 기록하는 중…'],
 ['계정 클라우드 저장','테스트 전용 로컬 저장'],
 ['동일한 ChatGPT 계정으로 접속하면 다른 기기에서도 이어집니다. 기존 HTML의 저장 백업은 위 백업 복원에서 가져올 수 있습니다.','로그인 없이 플레이합니다. 이 브라우저에만 저장되며 실제 계정 및 다른 기기와 연동되지 않습니다.'],
 ['계정 저장 불러오는 중…','테스트 저장 불러오는 중…'],
 ['클라우드 저장 완료','테스트 저장 완료'],
 ['클라우드 저장 대기','테스트 저장 대기'],
 ['클라우드 저장 중…','테스트 저장 중…'],
 ['지금 동기화','테스트 저장 확인'],
 ['서버 진행도 사용','테스트 안전 사본 사용'],
 ['서버 연결 재시도','테스트 저장 재시도'],
 ['로컬 저장 · 연결 대기','테스트 저장 오류'],
 ['클라우드 연결 실패 · 다시 연결','테스트 저장 실패 · 다시 시도'],
 ['계정 다시 연결','테스트 저장 다시 시도'],
 ['계정 저장을 확인하려면 인터넷 연결이 필요합니다.','브라우저 저장 공간을 허용해 주세요.'],
 ['저장에 실패했습니다. 네트워크 연결을 확인하고 다시 시도하세요.','테스트 저장에 실패했습니다. 브라우저 저장 공간을 확인하고 다시 시도하세요.'],
 ['<a href="/Shinobi-Chronicles/?mode=test" target="_top">전체 캐릭터 테스트판</a>','<a href="/Shinobi-Chronicles/?mode=test" target="_top">테스트 시작 화면</a><a href="/Shinobi-Chronicles/" target="_top">일반판</a>'],
 ['<a href="https://shinobi-chronicles-private.workspace-589433.chatgpt.site/signout-with-chatgpt?return_to=/github-sync" target="_blank" rel="noopener">계정 로그아웃</a>',''],
 ["const RM_PREF_KEY='shinobi:combat-presentation-v1'","const RM_PREF_KEY='shinobi:qa-combat-presentation-v1'"],
 ["const DISPLAY_KEY='shinobi:display-v1'","const DISPLAY_KEY='shinobi:qa-display-v1'"],
 ];
 for(const [from,to] of edits)html=html.replaceAll(from,()=>to);
 return html;
}
const CHANNEL='shinobi-cloud-v1',el=id=>document.getElementById(id);
const waiters=new Map();let popup=null,account=null,ready=false,connectPromise=null,helloNonce=null,helloTimer,helloTimeout,resolveHello,rejectHello,loaded=false;
function status(text){el('status').textContent=text}
function unset(reason){ready=false;for(const p of waiters.values()){clearTimeout(p.timer);p.reject(Error(reason))}waiters.clear()}
function finishHello(error){clearInterval(helloTimer);clearTimeout(helloTimeout);const resolve=resolveHello,reject=rejectHello;resolveHello=rejectHello=null;connectPromise=null;if(error){unset(error);reject?.(Error(error))}else resolve?.(account)}
window.addEventListener('message',e=>{
 if(e.origin!==SITE||e.source!==popup||!e.data||e.data.channel!==CHANNEL)return;
 const m=e.data;
 if(m.type==='ready'&&m.nonce===helloNonce&&resolveHello&&typeof m.account==='string'&&/^[0-9a-f]{64}$/.test(m.account)){
   if(account&&account!==m.account){finishHello('기존 연결과 다른 계정입니다. 게임을 새로고침하여 계정을 변경하세요.');return}
   account=m.account;ready=true;finishHello();return
 }
 if(m.type==='response'&&m.account===account&&waiters.has(m.id)){const p=waiters.get(m.id);waiters.delete(m.id);clearTimeout(p.timer);if(m.error)p.reject(Error(m.error));else p.resolve(m.result)}
});
function connect(){
 if(QA){account=QA_ACCOUNT;ready=true;return Promise.resolve(account)}
 if(ready&&popup&&!popup.closed)return Promise.resolve(account);
 if(connectPromise)return connectPromise;
 unset('연결 재시도');
 popup=window.open(SITE+'/github-sync','shinobiCloudBridge','popup,width=520,height=640');
 if(!popup)return Promise.reject(Error('팝업이 차단됐어요. 이 사이트의 팝업을 허용한 뒤 다시 연결해 주세요.'));
 helloNonce=crypto.randomUUID();
 connectPromise=new Promise((resolve,reject)=>{resolveHello=resolve;rejectHello=reject;});
 const result=connectPromise;
 const hello=()=>{try{if(popup.closed){finishHello('인증 창이 닫혔거나 로그인 과정에서 분리됐어요. 먼저 로그인한 뒤 연결 버튼을 다시 눌러 주세요.');return}popup.postMessage({channel:CHANNEL,type:'hello',nonce:helloNonce},SITE)}catch{}};
 helloTimer=setInterval(hello,600);helloTimeout=setTimeout(()=>finishHello('인증 연결 시간이 초과됐어요. 로그인 완료 후 연결 버튼을 다시 눌러 주세요.'),180000);hello();return result
}
function request(method='GET',body){
 if(QA)return qaRequest(method,body);
 if(!ready||!popup||popup.closed){unset('인증 창 연결이 끊겼습니다.');return Promise.reject(Error('인증 창 연결이 끊겼습니다.'))}
 const id=crypto.randomUUID();return new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>{waiters.delete(id);ready=false;reject(Error('클라우드 동기화 시간 초과'))},12000);waiters.set(id,{resolve,reject,timer});
 popup.postMessage({channel:CHANNEL,type:'request',id,account,mode:MODE,method,body},SITE);
 })
}
window.__shinobiBridge={connect,request,get account(){return account},get mode(){return MODE},get connected(){return ready&&(QA||!!popup&&!popup.closed)}};
// Exact versioned overlay: original assets and the authenticated cloud bridge are untouched.
async function patchV44(html,manifest){
 if(manifest.version!=='3.9')throw Error('지원되는 게임 리소스 버전이 아닙니다.');
 const patch=await fetch('v44-patch.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('v4.4 패치 파일을 불러오지 못했습니다.');return r.json()});
 const info=patch.modes?.[MODE];
 const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
 if(patch.version!=='4.4'||patch.base!==manifest.version||!info||await hash(html)!==info.sha256)throw Error('v4.4 패치와 기존 게임 리소스가 일치하지 않습니다. 새로고침 후 다시 시도하세요.');
 for(const [a,b,all] of patch.ops){if(all){html=html.replaceAll(a,()=>b);continue}const i=html.indexOf(a);if(i<0||html.indexOf(a,i+a.length)>=0)throw Error('v4.4 업데이트 검증에 실패했습니다.');html=html.slice(0,i)+b+html.slice(i+a.length)}
 if(await hash(html)!==info.resultSha256)throw Error('v4.4 업데이트 검증에 실패했습니다.');
 return html
}
async function patchV45(html){
 
 const patch=await fetch('v45-patch.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('v4.5 패치 파일을 불러오지 못했습니다.');return r.json()});
 const info=patch.modes?.[MODE];
 const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
 if(patch.version!=='4.5'||patch.base!=='4.4'||!info||await hash(html)!==info.sha256)throw Error('v4.5 패치와 기존 게임 리소스가 일치하지 않습니다. 새로고침 후 다시 시도하세요.');
 for(const [a,b,all] of patch.ops){if(all){html=html.replaceAll(a,()=>b);continue}const i=html.indexOf(a);if(i<0||html.indexOf(a,i+a.length)>=0)throw Error('v4.5 업데이트 검증에 실패했습니다.');html=html.slice(0,i)+b+html.slice(i+a.length)}
 if(await hash(html)!==info.resultSha256)throw Error('v4.5 업데이트 검증에 실패했습니다.');
 return html
}
async function launch(){
 if(loaded)return;el('connect').disabled=true;status(QA?'테스트 저장을 확인하는 중…':'인증 창에서 로그인을 완료해 주세요.');
 try{
  await connect();status('게임 파일을 불러오는 중…');
  const manifest=await fetch('game/manifest.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('게임 목록을 읽지 못했습니다.');return r.json()});
  const parts=await Promise.all(manifest.parts.map(p=>fetch('game/'+p).then(r=>{if(!r.ok)throw Error('게임 리소스 로딩 실패');return r.text()})));
  const bytes=Uint8Array.from(atob(parts.join('')),c=>c.charCodeAt(0));
  const payload=JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  let html=payload.main;
  if(MODE==='test'){const lines=html.match(/[^\n]*\n|[^\n]+$/g)||[];for(let i=payload.testPatch.length-1;i>=0;i--){const [start,count,insert]=payload.testPatch[i];lines.splice(start,count,...insert)}html=lines.join('')}
  status('v4.4 전투 패치를 적용하는 중…');html=await patchV44(html,manifest);status('v4.5 업데이트 적용 중…');html=await patchV45(html);
  if(QA)html=qaHtml(html);else html=html.replaceAll('href="/Shinobi-Chronicles/?mode=test" target="_top">전체 캐릭터 테스트판','href="/Shinobi-Chronicles/?mode=lab" target="_top">전체 캐릭터 테스트판');
  const frame=el('game');frame.srcdoc=html;frame.style.display='block';el('launch').hidden=true;loaded=true;
 }catch(e){status(e.message||'연결에 실패했습니다. 다시 시도해 주세요.');el('connect').disabled=false}
}
el('connect').addEventListener('click',launch);
if(QA){
 el('connect').textContent='로그인 없이 테스트 시작';
 el('modeLink').textContent='일반판';el('modeLink').href='./';
 el('loginHelp').hidden=true;
 el('launch').querySelector('h1').textContent='SHINOBI · 테스트판';
 el('launch').querySelector('p').textContent='신규 유저와 동일한 첫 동료 선택부터 플레이합니다. 실제 계정 진행도는 변경되지 않습니다.';
 status('이 브라우저에만 테스트 진행도가 저장됩니다.');
 const reset=document.createElement('button');reset.id='qaReset';reset.textContent='테스트 초기화 후 시작';
 reset.onclick=()=>{if(loaded||el('connect').disabled)return;if(!confirm('이 브라우저의 테스트 진행도만 초기화할까요? 실제 계정 저장은 유지됩니다.'))return;try{resetQA();launch()}catch(e){status('테스트 초기화 실패: '+e.message)}};
 el('connect').after(reset);
}else if(MODE==='test'){
 el('modeLink').textContent='일반판';el('modeLink').href='./';
 el('launch').querySelector('p').textContent='전체 캐릭터 실험실입니다. 기존 테스트 계정 데이터를 연결합니다.';
}else{
 el('modeLink').textContent='로그인 없는 신규 플레이 테스트';
 const lab=document.createElement('a');lab.href='?mode=lab';lab.textContent='전체 캐릭터 실험실 (계정 연결)';el('modeLink').after(lab);
}
