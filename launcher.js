'use strict';
const SITE='https://shinobi-chronicles-private.workspace-589433.chatgpt.site';
const MODE=new URLSearchParams(location.search).get('mode')==='test'?'test':'main';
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
 if(!ready||!popup||popup.closed){unset('인증 창 연결이 끊겼습니다.');return Promise.reject(Error('인증 창 연결이 끊겼습니다.'))}
 const id=crypto.randomUUID();return new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>{waiters.delete(id);ready=false;reject(Error('클라우드 동기화 시간 초과'))},12000);waiters.set(id,{resolve,reject,timer});
 popup.postMessage({channel:CHANNEL,type:'request',id,account,mode:MODE,method,body},SITE);
 })
}
window.__shinobiBridge={connect,request,get account(){return account},get mode(){return MODE},get connected(){return ready&&popup&&!popup.closed}};
// Exact versioned overlay: original assets and the authenticated cloud bridge are untouched.
async function patchV431(html,manifest){
 if(manifest.version!=='3.9')throw Error('지원되는 게임 리소스 버전이 아닙니다.');
 const patch=await fetch('v431-patch.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('v4.3.1 패치 파일을 불러오지 못했습니다.');return r.json()});
 const info=patch.modes?.[MODE];
 const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
 if(patch.version!=='4.3.1'||patch.base!==manifest.version||!info||await hash(html)!==info.sha256)throw Error('v4.3.1 패치와 기존 게임 리소스가 일치하지 않습니다. 새로고침 후 다시 시도하세요.');
 for(const [a,b,all] of patch.ops){if(all){html=html.replaceAll(a,()=>b);continue}const i=html.indexOf(a);if(i<0||html.indexOf(a,i+a.length)>=0)throw Error('v4.3.1 업데이트 검증에 실패했습니다.');html=html.slice(0,i)+b+html.slice(i+a.length)}
 if(await hash(html)!==info.resultSha256)throw Error('v4.3.1 업데이트 검증에 실패했습니다.');
 return html
}
async function launch(){
 if(loaded)return;el('connect').disabled=true;status('인증 창에서 로그인을 완료해 주세요.');
 try{
  await connect();status('게임 파일을 불러오는 중…');
  const manifest=await fetch('game/manifest.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('게임 목록을 읽지 못했습니다.');return r.json()});
  const parts=await Promise.all(manifest.parts.map(p=>fetch('game/'+p).then(r=>{if(!r.ok)throw Error('게임 리소스 로딩 실패');return r.text()})));
  const bytes=Uint8Array.from(atob(parts.join('')),c=>c.charCodeAt(0));
  const payload=JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  let html=payload.main;
  if(MODE==='test'){const lines=html.match(/[^\n]*\n|[^\n]+$/g)||[];for(let i=payload.testPatch.length-1;i>=0;i--){const [start,count,insert]=payload.testPatch[i];lines.splice(start,count,...insert)}html=lines.join('')}
  status('v4.3.1 전투 패치를 적용하는 중…');html=await patchV431(html,manifest);
  const frame=el('game');frame.srcdoc=html;frame.style.display='block';el('launch').hidden=true;loaded=true;
 }catch(e){status(e.message||'연결에 실패했습니다. 다시 시도해 주세요.');el('connect').disabled=false}
}
el('connect').addEventListener('click',launch);
if(MODE==='test'){el('modeLink').textContent='일반판';el('modeLink').href='./';}
