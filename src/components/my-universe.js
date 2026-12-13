import {KEY,createCompanionStore} from '../core/companion-storage.js';
export function initCompanion(doc,win,worlds,t){
 const lang=doc.documentElement.lang;
 const store=createCompanionStore(()=>win.localStorage,worlds.map(w=>w.id));
 const byUrl=new Map(worlds.map(w=>[w.url,w])),byId=new Map(worlds.map(w=>[w.id,w]));
 const make=(tag,label,cls)=>{const e=doc.createElement(tag);if(label)e.textContent=label;if(cls)e.className=cls;return e;};
 const button=(label,action)=>{const e=make('button',label,'companion-button');e.type='button';e.addEventListener('click',action);return e;};
 const section=make('section',null,'companion');section.id='my-universe';section.setAttribute('aria-labelledby','companion-title');
 const heading=make('h2',t('나의 우주'));heading.id='companion-title';
 const status=make('p',null,'companion-status');status.setAttribute('role','status');
 const message=make('p');message.setAttribute('role','status');
 const favorites=make('ul',null,'companion-list'),recents=make('ul',null,'companion-list'),count=make('h3',t('나의 별자리'));
 const record=make('input');record.type='checkbox';
 const label=make('label');label.append(record,doc.createTextNode(' '+t('최근 이동 기록 사용')));
 const actions=make('div',null,'companion-actions');
 actions.append(label,button(t('최근 기록 삭제'),()=>{if(win.confirm(t('정말 삭제하시겠습니까?')))paint(store.clearRecents());}),button(t('즐겨찾기 초기화'),()=>{if(win.confirm(t('정말 삭제하시겠습니까?')))paint(store.clearFavorites());}));
 const sanctuary=make('div',null,'companion-sanctuary');
 const art=make('img');
 art.src='/assets/companion-sanctuary.webp';
 art.width=1672;
 art.height=941;
 art.alt='';
 art.loading='lazy';
 art.fetchPriority='low';
 art.decoding='async';
 const map=make('a',t('세계수'),'companion-button');
 map.href='#tree';
 sanctuary.append(art,make('h3',t('오프라인 성소')),
  make('p',t('연결 없이 세계 지도를 둘러보고 저장한 세계를 확인할 수 있습니다.')),map);
 section.append(heading,status,sanctuary,count,favorites,make('h3',t('최근 항해')),recents,actions,make('p',t('개인 데이터는 이 브라우저에만 저장됩니다. 최근 항해는 외부 사이트 도착이 아닌 포털에서 실행한 이동입니다.')),message);
 doc.getElementById('about').before(section);
 const nav=doc.querySelector('.nav'),about=nav?.querySelector('a[href="#about"]');
 if(about){const a=make('a',t('나의 우주'));a.href='#my-universe';about.before(a);}
 const controls=new Map();
 for(const card of doc.querySelectorAll('.realm-card')){
  const w=byUrl.get(card.href);if(!w)continue;
  const wrap=make('div',null,'companion-card');card.before(wrap);wrap.append(card);
  const toggle=button('☆ '+t('즐겨찾기'),()=>paint(store.toggle(w.id)));toggle.setAttribute('aria-label',t('즐겨찾기')+' — '+w.name);
  wrap.append(toggle);controls.set(w.id,toggle);
 }
 function link(id){const w=byId.get(id),a=make('a',w.name);a.href=w.url;a.target='_blank';a.rel='noopener noreferrer';return a;}
 function paint(result){
  const s=result.state;
  count.textContent=t('나의 별자리')+' · '+s.favorites.length;
  favorites.replaceChildren();recents.replaceChildren();
  for(const id of s.favorites){const li=make('li');li.append(link(id));favorites.append(li);}
  for(const row of s.recents){const li=make('li');li.append(link(row.worldId),doc.createTextNode(' · '+new Date(row.lastOpenedAt).toLocaleString(lang)));recents.append(li);}
  if(!s.favorites.length)favorites.append(make('li',t('아직 저장된 세계가 없습니다.')));
  if(!s.recents.length)recents.append(make('li',t('최근 이동 기록이 없습니다.')));
  for(const [id,e] of controls){const active=s.favorites.includes(id);e.textContent=(active?'★ ':'☆ ')+t('즐겨찾기');e.setAttribute('aria-pressed',String(active));}
  record.checked=s.recordJourneys;
  doc.dispatchEvent(new win.CustomEvent('astra:companion',{detail:s}));
  message.textContent=result.status==='ok'?'':t('저장소를 사용할 수 없거나 저장에 실패했습니다.');
 }
 function connectivity(){
  status.textContent=win.navigator.onLine?t('온라인'):t('오프라인 — 외부 세계는 연결이 필요할 수 있습니다.');
 }
 record.addEventListener('change',()=>paint(store.recording(record.checked)));
 function visit(e){if(e.defaultPrevented||!e.isTrusted)return;const a=e.target.closest?.('a[href]');const w=a&&byUrl.get(a.href);if(w&&(e.type==='click'||e.button===1))paint(store.visit(w.id));}
 doc.addEventListener('click',visit);doc.addEventListener('auxclick',visit);
 win.addEventListener('storage',e=>{if(e.key===KEY||e.key===null)paint(store.read());});
 win.addEventListener('online',connectivity);win.addEventListener('offline',connectivity);
 connectivity();paint(store.read());
}
