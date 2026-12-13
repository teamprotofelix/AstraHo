const text={
 ko:['ASTRA 설치','설치 방법: 브라우저 메뉴에서 앱 설치 또는 홈 화면 추가를 선택하세요.','오프라인 준비 확인 중','오프라인 콘텐츠 준비 완료','오프라인 콘텐츠 준비되지 않음','새 버전이 준비되었습니다. ASTRA의 모든 탭과 앱을 닫은 후 다시 실행하세요.','업데이트 확인','설치됨','업데이트를 확인할 수 없습니다.'],
 en:['Install ASTRA','To install, use Install app or Add to Home Screen in your browser menu.','Checking offline readiness','Offline content ready','Offline content not ready','An update is ready. Close all ASTRA tabs and app windows, then reopen.','Check for update','Installed','Unable to check for updates.'],
 ja:['ASTRAをインストール','ブラウザのメニューからアプリのインストールまたはホーム画面に追加を選択してください。','オフライン準備を確認中','オフラインコンテンツ準備完了','オフラインコンテンツ未準備','新しい版が準備できました。ASTRAの全タブとアプリを閉じて再起動してください。','更新を確認','インストール済み','更新を確認できません。']
};
export function initPwa(doc,win){
 const section=doc.getElementById('my-universe');if(!section)return;
 const c=text[doc.documentElement.lang]??text.ko;
 const panel=doc.createElement('div');panel.className='companion-actions';
 const status=doc.createElement('p');status.setAttribute('role','status');status.textContent=c[2];
 const update=doc.createElement('p');update.setAttribute('role','status');
 const install=doc.createElement('button');install.type='button';install.className='companion-button';install.textContent=c[0];install.hidden=true;
 const help=doc.createElement('p');help.textContent=c[1];
 const check=doc.createElement('button');check.type='button';check.className='companion-button';check.textContent=c[6];check.hidden=true;
 panel.append(install,check,help);section.append(panel,status,update);
 let prompt=null;
 const installed=()=>win.matchMedia('(display-mode: standalone)').matches||win.navigator.standalone===true;
 function installState(){install.hidden=!prompt||installed();help.textContent=installed()?c[7]:c[1];}
 win.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;installState();});
 win.addEventListener('appinstalled',()=>{prompt=null;install.hidden=true;help.textContent=c[7];});
 install.addEventListener('click',async()=>{const p=prompt;if(!p)return;prompt=null;installState();try{await p.prompt();await p.userChoice;}catch{/* Browser menu remains available. */}});
 installState();
 const sw=win.navigator.serviceWorker;
 if(!sw){status.textContent=c[4];return;}
 function ready(){
  if(!sw.controller){status.textContent=c[4];return;}
  const channel=new MessageChannel();const timeout=win.setTimeout(()=>{status.textContent=c[4];channel.port1.close();},3000);
  channel.port1.onmessage=e=>{win.clearTimeout(timeout);status.textContent=e.data?.ready===true?c[3]+' · v'+e.data.version:c[4];channel.port1.close();};
  sw.controller.postMessage({type:'ASTRA_STATUS'},[channel.port2]);
 }
 sw.addEventListener('controllerchange',ready);
 sw.register('/sw.js',{scope:'/',updateViaCache:'none'}).then(reg=>{
  const notice=()=>{if(reg.waiting&&sw.controller)update.textContent=c[5];};
  notice();reg.addEventListener('updatefound',()=>{reg.installing?.addEventListener('statechange',notice);});
  check.hidden=false;check.addEventListener('click',async()=>{try{await reg.update();notice();ready();}catch{update.textContent=c[8];}});
  ready();
 }).catch(()=>{status.textContent=c[4];});
}
