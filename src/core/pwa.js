export function initPwa(doc,win,t){
 const section=doc.getElementById('my-universe');if(!section)return;
 const panel=doc.createElement('div');panel.className='companion-actions';
 const status=doc.createElement('p');status.setAttribute('role','status');status.textContent=t('오프라인 준비 확인 중');
 const update=doc.createElement('p');update.setAttribute('role','status');
 const feedback=doc.createElement('p');feedback.setAttribute('role','status');
 const install=doc.createElement('button');install.type='button';install.className='companion-button';install.textContent=t('ASTRA 설치');install.hidden=true;
 const help=doc.createElement('p');help.textContent=t('설치 방법: 브라우저 메뉴에서 앱 설치 또는 홈 화면 추가를 선택하세요.');
 const check=doc.createElement('button');check.type='button';check.className='companion-button';check.textContent=t('업데이트 확인');check.hidden=true;
 const repair=doc.createElement('button');repair.type='button';repair.className='companion-button';
 repair.textContent=t('오프라인 콘텐츠 복구');repair.hidden=true;
 panel.append(install,check,repair,help);section.append(panel,status,update,feedback);
 let prompt=null;
 const installed=()=>win.matchMedia('(display-mode: standalone)').matches||win.navigator.standalone===true;
 function installState(){install.hidden=!prompt||installed();help.textContent=installed()?t('설치됨'):t('설치 방법: 브라우저 메뉴에서 앱 설치 또는 홈 화면 추가를 선택하세요.');}
 win.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;installState();});
 win.addEventListener('appinstalled',()=>{prompt=null;install.hidden=true;help.textContent=t('설치됨');});
 install.addEventListener('click',async()=>{const p=prompt;if(!p)return;prompt=null;installState();try{await p.prompt();await p.userChoice;}catch{/* Browser menu remains available. */}});
 installState();
 const sw=win.navigator.serviceWorker;
 if(!sw){status.textContent=t('오프라인 콘텐츠 준비되지 않음');return;}
 function request(type,timeoutMs){
  return new Promise((resolve,reject)=>{
   const controller=sw.controller;
   if(!controller){reject(new Error('No active service worker'));return;}
   const channel=new MessageChannel();
   const timeout=win.setTimeout(()=>{channel.port1.close();reject(new Error('Service worker timeout'));},timeoutMs);
   channel.port1.onmessage=e=>{win.clearTimeout(timeout);channel.port1.close();if(sw.controller!==controller){reject(new Error('Service worker changed'));return;}resolve(e.data);};
   try{controller.postMessage({type},[channel.port2]);}catch(error){win.clearTimeout(timeout);channel.port1.close();reject(error);}
  });
 }
 let statusRequest=0;
 async function ready(){
  const id=++statusRequest;
  const controller=sw.controller;
  repair.hidden=!controller;
  try{
   const data=await request('ASTRA_STATUS',3000);
   if(id===statusRequest&&sw.controller===controller){status.textContent=data?.ready===true?t('오프라인 콘텐츠 준비 완료')+' · v'+data.version:t('오프라인 콘텐츠 준비되지 않음');status.dataset.release=data?.ready===true?String(data.version):'';}
  }catch{if(id===statusRequest&&sw.controller===controller){status.textContent=t('오프라인 콘텐츠 준비되지 않음');status.dataset.release='';}}
 }
 repair.addEventListener('click',async()=>{
  repair.disabled=true;
  try{
   const data=await request('ASTRA_REPAIR',45000);
   feedback.textContent=data?.ready?'':t('오프라인 콘텐츠를 복구할 수 없습니다.');
  }catch{feedback.textContent=t('오프라인 콘텐츠를 복구할 수 없습니다.');}
  finally{repair.disabled=false;await ready();}
 });
 sw.addEventListener('controllerchange',()=>{status.dataset.release='';status.textContent=t('오프라인 준비 확인 중');ready();});
 sw.ready.then(()=>ready()).catch(()=>{});
 win.addEventListener('pageshow',ready);
 doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)ready();});
 // Let critical visual resources finish loading before the offline precache competes for bandwidth.
 const register=()=>sw.register('/sw.js',{scope:'/',updateViaCache:'none'}).then(reg=>{
  const notice=()=>{if(reg.waiting&&sw.controller)update.textContent=t('새 버전이 준비되었습니다. ASTRA의 모든 탭과 앱을 닫은 후 다시 실행하세요.');};
  notice();reg.addEventListener('updatefound',()=>{reg.installing?.addEventListener('statechange',notice);});
  check.hidden=false;check.addEventListener('click',async()=>{try{await reg.update();notice();ready();}catch{update.textContent=t('업데이트를 확인할 수 없습니다.');}});
  ready();
 }).catch(()=>{status.textContent=t('오프라인 콘텐츠 준비되지 않음');});
 // Existing installations still check for updates promptly. A first visit
 // starts the full verified offline download only after the hero has painted
 // and the browser yields an idle slot. It remains automatic and bounded.
 let started=false,deadline;
 const begin=()=>{if(started)return;started=true;win.clearTimeout(deadline);register();};
 const schedule=()=>{if(sw.controller){begin();return;}
  // Hidden pages may suspend requestAnimationFrame; installation still has a fallback.
  deadline=win.setTimeout(begin,4000);
  const idle=()=>{if(typeof win.requestIdleCallback==='function')win.requestIdleCallback(begin,{timeout:2000});else win.setTimeout(begin,0);};
  const afterPaint=()=>win.requestAnimationFrame(()=>win.requestAnimationFrame(idle));
  const image=doc.querySelector('.tree-image');
  if(image?.decode)image.decode().then(afterPaint,afterPaint);else afterPaint();
 };
 if(doc.readyState==='complete')schedule();else win.addEventListener('load',schedule,{once:true});
 // A direct offline/install request must never wait for idle rendering.
 section.addEventListener('pointerdown',begin,{once:true,passive:true});
 section.addEventListener('keydown',begin,{once:true});
}
