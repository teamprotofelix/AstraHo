import {KEY,createCompanionStore} from '../core/companion-storage.js';
const copy={
 ko:['나의 우주','나의 별자리','최근 항해','아직 저장된 세계가 없습니다.','최근 이동 기록이 없습니다.','즐겨찾기','최근 이동 기록 사용','최근 기록 삭제','즐겨찾기 초기화','정말 삭제하시겠습니까?','개인 데이터는 이 브라우저에만 저장됩니다. 최근 항해는 외부 사이트 도착이 아닌 포털에서 실행한 이동입니다.','저장소를 사용할 수 없거나 저장에 실패했습니다.','온라인','오프라인 — 외부 세계는 연결이 필요할 수 있습니다.'],
 en:['My Universe','My Constellation','Recent Journeys','No saved worlds yet.','No recent world links.','Favorite','Record world link openings','Clear recent journeys','Clear favorites','Delete this data?','Personal data stays in this browser. Recent journeys record link openings, not arrival at an external site.','Storage is unavailable or could not be saved.','Online','Offline — external worlds may require a connection.'],
 ja:['私の宇宙','私の星座','最近の航海','保存した世界はまだありません。','最近の移動記録はありません。','お気に入り','世界への移動を記録','最近の記録を削除','お気に入りを初期化','削除しますか？','個人データはこのブラウザにのみ保存されます。航海記録は外部サイトへの到着ではなくリンクの操作です。','保存領域を利用できないか、保存に失敗しました。','オンライン','オフライン — 外部の世界には接続が必要な場合があります。']
};
export function initCompanion(doc,win,worlds){
 const lang=doc.documentElement.lang, c=copy[lang]??copy.ko;
 const store=createCompanionStore(()=>win.localStorage,worlds.map(w=>w.id));
 const byUrl=new Map(worlds.map(w=>[w.url,w])),byId=new Map(worlds.map(w=>[w.id,w]));
 const make=(tag,label,cls)=>{const e=doc.createElement(tag);if(label)e.textContent=label;if(cls)e.className=cls;return e;};
 const button=(label,action)=>{const e=make('button',label,'companion-button');e.type='button';e.addEventListener('click',action);return e;};
 const section=make('section',null,'companion');section.id='my-universe';section.setAttribute('aria-labelledby','companion-title');
 const heading=make('h2',c[0]);heading.id='companion-title';
 const status=make('p',null,'companion-status');status.setAttribute('role','status');
 const message=make('p');message.setAttribute('role','status');
 const favorites=make('ul',null,'companion-list'),recents=make('ul',null,'companion-list'),count=make('h3',c[1]);
 const record=make('input');record.type='checkbox';
 const label=make('label');label.append(record,doc.createTextNode(' '+c[6]));
 const actions=make('div',null,'companion-actions');
 actions.append(label,button(c[7],()=>{if(win.confirm(c[9]))paint(store.clearRecents());}),button(c[8],()=>{if(win.confirm(c[9]))paint(store.clearFavorites());}));
 section.append(heading,make('p','Carry Your Universe With You.'),status,count,favorites,make('h3',c[2]),recents,actions,make('p',c[10]),message);
 doc.getElementById('about').before(section);
 const nav=doc.querySelector('.nav'),about=nav?.querySelector('a[href="#about"]');
 if(about){const a=make('a',c[0]);a.href='#my-universe';about.before(a);}
 const controls=new Map();
 for(const card of doc.querySelectorAll('.realm-card')){
  const w=byUrl.get(card.href);if(!w)continue;
  const wrap=make('div',null,'companion-card');card.before(wrap);wrap.append(card);
  const toggle=button('☆ '+c[5],()=>paint(store.toggle(w.id)));toggle.setAttribute('aria-label',c[5]+' — '+w.name);
  wrap.append(toggle);controls.set(w.id,toggle);
 }
 function link(id){const w=byId.get(id),a=make('a',w.name);a.href=w.url;a.target='_blank';a.rel='noopener noreferrer';return a;}
 function paint(result){
  const s=result.state;
  count.textContent=c[1]+' · '+s.favorites.length;
  favorites.replaceChildren();recents.replaceChildren();
  for(const id of s.favorites){const li=make('li');li.append(link(id));favorites.append(li);}
  for(const row of s.recents){const li=make('li');li.append(link(row.worldId),doc.createTextNode(' · '+new Date(row.lastOpenedAt).toLocaleString(lang)));recents.append(li);}
  if(!s.favorites.length)favorites.append(make('li',c[3]));
  if(!s.recents.length)recents.append(make('li',c[4]));
  for(const [id,e] of controls){const active=s.favorites.includes(id);e.textContent=(active?'★ ':'☆ ')+c[5];e.setAttribute('aria-pressed',String(active));}
  record.checked=s.recordJourneys;
  message.textContent=result.status==='ok'?'':c[11];
 }
 function connectivity(){status.textContent=win.navigator.onLine?c[12]:c[13];}
 record.addEventListener('change',()=>paint(store.recording(record.checked)));
 function visit(e){if(e.defaultPrevented||!e.isTrusted)return;const a=e.target.closest?.('a[href]');const w=a&&byUrl.get(a.href);if(w&&(e.type==='click'||e.button===1))paint(store.visit(w.id));}
 doc.addEventListener('click',visit);doc.addEventListener('auxclick',visit);
 win.addEventListener('storage',e=>{if(e.key===KEY||e.key===null)paint(store.read());});
 win.addEventListener('online',connectivity);win.addEventListener('offline',connectivity);
 connectivity();paint(store.read());
}
