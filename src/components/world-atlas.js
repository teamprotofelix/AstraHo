import {validateAtlas,findRoute,filterRealms,CANON,EXPLORATION,ACCESS} from '../core/atlas-graph.js';
import {translations} from '../core/translations.js';
import {worlds as rawWorlds} from '../core/catalog.js';
import {createCompanionStore} from '../core/companion-storage.js';
import {createAtlasStore,KEY as ATLAS_KEY} from '../core/atlas-storage.js';
const WORDS={
 ko:['세계 지도','차원 포탈','원정 기록','세계 검색','전체','정전 분류','탐사 상태','새긴 별만','초기화','확대','축소','전체 지도','검색 결과가 없습니다.','공개가 승인된 기록이 없습니다.','출처 및 판본','차원 경로 탐색','출발','목적지','초대 필요 경로 포함','확인된 이동 가능 경로가 없습니다.','탐색 후보 (정전 사건 아님)','공식 세계 방문','세계수에서 보기','세계관 지도에서 보기','미확정','세계 법칙','세계를 선택하십시오.','지도를 불러오지 못했습니다.','세계 관계 지도','방향키·드래그로 이동, 두 손가락으로 확대·축소','포탈 접근 상태','세계 유형'],
 en:['Realm map','Dimensional portals','Expedition archive','Search worlds','All','Canon class','Exploration status','Starred only','Reset','Zoom in','Zoom out','Full map','No matching realms.','No approved public records.','Sources and editions','Dimensional route explorer','Origin','Destination','Include invitation-required routes','No verified traversable route.','Candidate route (not a canon event)','Visit official world','View on Yggdrasil','Explore in World Atlas','Unconfirmed','World laws','Select a realm.','Atlas unavailable.','World relationship map','Pan with arrows or drag; pinch to zoom','Portal access','Entity type'],
 ja:['世界地図','次元ポータル','遠征記録','世界を検索','すべて','正典分類','探査状態','印のある星のみ','リセット','拡大','縮小','地図全体','該当する世界がありません。','公開承認済みの記録はありません。','出典と版','次元経路探索','出発','到着','招待が必要な経路を含む','確認済みの移動経路はありません。','候補経路（正典の事件ではない）','公式世界を訪問','世界樹で表示','世界地図で探索','未確定','世界の法則','世界を選択してください。','地図を読み込めませんでした。','世界関係地図','方向キー・ドラッグで移動、ピンチで拡大縮小','ポータルアクセス','世界の種類']
};
const KEYS=['realm','portal','expedition','search','all','canon','exploration','favorites','reset','zoomIn','zoomOut','center','empty','none','source','route','from','to','invitation','noRoute','candidate','visit','back','atlas','unknown','laws','pick','load','map','pan','access','type'];
const initialized=new WeakSet();
export async function initWorldAtlas(doc,win,worlds){
 const section=doc.getElementById('world-atlas');if(!section||initialized.has(section))return;
 const lang=WORDS[doc.documentElement.lang]?doc.documentElement.lang:'en',T=Object.fromEntries(KEYS.map((k,i)=>[k,WORDS[lang][i]]));
 const fallback=section.querySelector('.atlas-fallback');
 try{
 const response=await win.fetch(new URL('../../data/atlas/graph.json',import.meta.url));if(!response.ok)throw Error(T.load);
 const graph=validateAtlas(await response.json(),worlds),byWorld=new Map(worlds.map(w=>[w.id,w])),sources=new Map(graph.sources.map(s=>[s.id,s])),raw=new Map(rawWorlds.map(w=>[w.id,w]));
 const rows=graph.realms.map(r=>{const w=byWorld.get(r.worldRef),original=raw.get(r.worldRef);return {...r,name:w?.name??r.localizedName[lang],summary:w?.previewDescription??r.localizedSummary[lang],searchText:w?[w.name,...['ko','en','ja'].map(l=>translations[l]?.[original.localizedName]??original.localizedName)].join(' '):Object.values(r.localizedName).join(' ')};});
 const byId=new Map(rows.map(r=>[r.id,r]));
 const create=(tag,text,cls)=>{const e=doc.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
 const btn=(text,fn)=>{const b=create('button',text);b.type='button';b.addEventListener('click',fn);return b;};
 const link=(text,url)=>{const a=create('a',text);a.href=url;if(url.startsWith('https:')){a.target='_blank';a.rel='noopener noreferrer';}return a;};
 const label=(text,input)=>{const l=create('label',text);l.append(input);return l;};
 const choice=values=>{const e=create('select');for(const [value,text] of values){const o=create('option',text);o.value=value;e.append(o);}return e;};
 const view=create('div',null,'atlas-interface'),controls=create('div',null,'atlas-controls'),modes=create('div',null,'atlas-modes');
 const search=create('input');search.type='search';search.placeholder=T.search;search.setAttribute('aria-label',T.search);
 const display={CANON:['정전','正史'],WORLD:['독립 세계','独立世界'],BRANCH:['분기','分岐'],SIMULATION:['시뮬레이션','シミュレーション'],UNKNOWN:['미확정','未確定'],VISITED:['방문 완료','訪問済み'],OBSERVED:['관측 완료','観測済み'],CANDIDATE:['후보','候補'],UNEXPLORED:['미탐사','未探索'],OPEN:['개방','開放'],INVITATION_REQUIRED:['초대 필요','招待制'],OBSERVATION_ONLY:['관측 전용','観測のみ'],RESTRICTED:['제한','制限']};
 const options=values=>[['',T.all],...values.map(v=>[v,display[v]?.[{ko:0,ja:1}[lang]]??v[0]+v.slice(1).toLowerCase().replaceAll('_',' ')])];
 const canon=choice(options(CANON)),explore=choice(options(EXPLORATION)),access=choice(options(ACCESS));
 const fav=create('input');fav.type='checkbox';
 const status=create('p',null,'atlas-status');status.setAttribute('role','status');
 const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 800 480');svg.setAttribute('role','img');svg.setAttribute('aria-label',T.map+' — '+T.pan);svg.setAttribute('tabindex','0');
 const sv=(tag,attrs={})=>{const e=doc.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e;};
 const mapWrap=create('div',null,'atlas-map'),list=create('div',null,'atlas-list'),detail=create('div',null,'atlas-detail'),extra=create('div',null,'atlas-detail'),routeBox=create('div',null,'atlas-detail'),routeText=create('p');routeText.setAttribute('role','status');
 const opts=rows.map(r=>[r.id,r.name]),origin=choice(opts),destination=choice(opts);destination.selectedIndex=1;
 const invite=create('input');invite.type='checkbox';
 const store=createCompanionStore(()=>win.localStorage,worlds.map(w=>w.id));
 let favorites=store.read().state.favorites,mode='realm',selected=null,visible=[],route=null,camera={x:0,y:0,w:800,h:480};
 const atlasStore=createAtlasStore(()=>win.localStorage,rows.map(r=>r.id),rows.filter(r=>!r.worldRef&&r.entityType!=='ORIGIN').map(r=>r.id));
 const localLabels={ko:['별빛 새기기','별지도 설정 지우기','선택 세계 중심','왼쪽','오른쪽','위','아래','설정을 저장할 수 없습니다.'],en:['Dimension bookmark','Reset Atlas settings','Center selected realm','Left','Right','Up','Down','Settings could not be saved.'],ja:['次元ブックマーク','地図設定をリセット','選択した世界を中央に','左','右','上','下','設定を保存できません。']}[lang];
 let bookmarks=[],saveStatus=create('p');saveStatus.setAttribute('role','status');
 let restoring=false;
 function apply(saved){restoring=true;mode=saved.mode;selected=saved.selected;bookmarks=saved.bookmarks;canon.value=saved.filters.canon;explore.value=saved.filters.exploration;access.value=graph.portals.length?saved.filters.access:'';fav.checked=saved.filters.favoritesOnly;}
 function persist(patch){const result=atlasStore.change(patch);saveStatus.textContent=result.status==='ok'?'':localLabels[7];return result;}
 apply(atlasStore.read().state);
 const passage=graph.portals.some(p=>['OPEN','INVITATION_REQUIRED'].includes(p.access));
 const words=(ko,en,ja)=>({ko,en,ja})[lang];
 if(!graph.portals.length)T.portal=words('세계의 문','Gateways','世界の扉');
 if(!graph.expeditions.length)T.expedition=words('나의 별자리','My stars','私の星座');
 const modeButtons=new Map();
 for(const key of ['realm','portal','expedition']){const b=btn(T[key],()=>{mode=key;if(key!=='portal')clearRoute();persist({mode});paint();});b.dataset.mode=key;modeButtons.set(key,b);modes.append(b);}
 const coords=new Map(),hub=rows.find(r=>r.entityType==='ORIGIN');if(hub)coords.set(hub.id,[400,240]);
 const official=rows.filter(r=>r.entityType==='OFFICIAL_LINK');official.forEach((r,i)=>{const a=2*Math.PI*i/official.length-Math.PI/2;coords.set(r.id,[400+240*Math.cos(a),240+166*Math.sin(a)]);});
 rows.filter(r=>!coords.has(r.id)).forEach((r,i)=>coords.set(r.id,[650-(i%3)*65,48+Math.floor(i/3)*56]));
 const setCamera=()=>{camera.x=Math.max(0,Math.min(800-camera.w,camera.x));camera.y=Math.max(0,Math.min(480-camera.h,camera.y));svg.dataset.zoomed=String(camera.w<800);svg.setAttribute('viewBox',[camera.x,camera.y,camera.w,camera.h].join(' '));};
 function zoom(factor){const w=Math.max(240,Math.min(800,camera.w*factor)),h=w*.6;camera={x:camera.x+(camera.w-w)/2,y:camera.y+(camera.h-h)/2,w,h};setCamera();}
 const resetCamera=()=>{camera={x:0,y:0,w:800,h:480};setCamera();};
 svg.addEventListener('dblclick',resetCamera);
 svg.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey||(camera.w===800&&e.deltaY>=0))return;
  const matrix=svg.getScreenCTM();if(!matrix)return;
  e.preventDefault();
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
  const w=Math.min(800,Math.max(240,camera.w*Math.exp(Math.sign(e.deltaY)*.16)));
  const ratio=w/camera.w;
  camera={x:p.x+(camera.x-p.x)*ratio,y:p.y+(camera.y-p.y)*ratio,w,h:w*.6};setCamera();
 },{passive:false});
 svg.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||(camera.w===800&&e.deltaY>=0))return;
  if(['+','=','-','Home','0','Enter'].includes(e.key)){
   e.preventDefault();
   if(e.key==='Home'||e.key==='0')resetCamera();
   else if(e.key==='Enter'){if(coords.has(selected)){const [x,y]=coords.get(selected);camera.x=x-camera.w/2;camera.y=y-camera.h/2;setCamera();}}
   else zoom(e.key==='-'?1.25:.8);
  }
 });
 const pointers=new Map();let moved=false;
 const measure=()=>{const p=[...pointers.values()];return {x:p.reduce((n,v)=>n+v.x,0)/p.length,y:p.reduce((n,v)=>n+v.y,0)/p.length,d:p.length===2?Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y):0};};
 svg.addEventListener('pointerdown',e=>{
  if(!pointers.size)moved=false;
  if(e.button!==0||pointers.size>=2||(e.pointerType!=='touch'&&e.target.closest('.atlas-node')))return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2){moved=true;for(const id of pointers.keys())try{svg.setPointerCapture(id);}catch{/* pointer ended */}}
 });
 svg.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId))return;
  const before=measure(),rect=svg.getBoundingClientRect();
  if(!rect.width||!rect.height)return;
  if(!moved&&Math.hypot(e.clientX-before.x,e.clientY-before.y)<4)return;
  moved=true;try{svg.setPointerCapture(e.pointerId);}catch{/* pointer ended */}
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});const after=measure();
  const scale=Math.min(rect.width/camera.w,rect.height/camera.h);
  const anchorX=camera.x+(before.x-rect.left-(rect.width-camera.w*scale)/2)/scale;
  const anchorY=camera.y+(before.y-rect.top-(rect.height-camera.h*scale)/2)/scale;
  const w=before.d>0&&after.d>0?Math.max(240,Math.min(800,camera.w*before.d/after.d)):camera.w,h=w*.6;
  const nextScale=Math.min(rect.width/w,rect.height/h);
  camera={x:anchorX-(after.x-rect.left-(rect.width-w*nextScale)/2)/nextScale,y:anchorY-(after.y-rect.top-(rect.height-h*nextScale)/2)/nextScale,w,h};setCamera();
 });
 for(const event of ['pointerup','pointercancel','lostpointercapture','pointerleave'])svg.addEventListener(event,e=>{if(event!=='pointerleave'||!svg.hasPointerCapture(e.pointerId))pointers.delete(e.pointerId);});
 svg.addEventListener('click',e=>{if(moved){e.stopImmediatePropagation();moved=false;}},true);
 svg.addEventListener('keydown',e=>{const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!d)return;e.preventDefault();camera.x+=d[0]*camera.w*.05;camera.y+=d[1]*camera.h*.05;setCamera();});
 function sourceList(refs){const ul=create('ul');for(const id of refs){const s=sources.get(id),li=create('li');li.append(link(s.title,s.url));ul.append(li);}return ul;}
 function clearRoute(){route=null;routeText.textContent='';}
 function choose(id){selected=id;persist({selected});paintDetails();paintMap();for(const b of list.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.id===id));}
 // Keep the external SVG image and graph nodes stable across repeated paints.
 const background=sv('image',{href:new URL('../../assets/atlas/celestial-chart.svg',import.meta.url).href,x:0,y:0,width:800,height:480,class:'atlas-chart-art','aria-hidden':'true','pointer-events':'none'});
 const edgeLayer=sv('g'),nodeLayer=sv('g'),nodeCache=new Map(),edgeCache=new Map();
 svg.append(background,edgeLayer,nodeLayer);
 function reconcile(layer,items){
  const keep=new Set(items);
  for(const child of [...layer.children])if(!keep.has(child))child.remove();
  for(let i=0;i<items.length;i++)if(layer.children[i]!==items[i])layer.insertBefore(items[i],layer.children[i]??null);
 }
 function paintMap(){
  const show=new Set(visible.map(r=>r.id)),drawEdges=[],drawNodes=[];
  const edges=mode==='realm'?graph.relations:mode==='portal'?graph.portals:graph.expeditions.map(e=>({...e,from:e.originRealmId,to:e.destinationRealmId}));
  for(const e of edges){
   if(!show.has(e.from)||!show.has(e.to)||(mode==='portal'&&access.value&&e.access!==access.value))continue;
   let line=edgeCache.get(e.id);
   if(!line){const [x1,y1]=coords.get(e.from),[x2,y2]=coords.get(e.to);line=sv('line',{x1,y1,x2,y2,class:'atlas-edge'});edgeCache.set(e.id,line);}
   if(selected===e.from||selected===e.to||route?.portals.includes(e.id))line.setAttribute('data-active','true');else line.removeAttribute('data-active');
   drawEdges.push(line);
  }
  for(const r of visible){
   let g=nodeCache.get(r.id);
   if(!g){const [x,y]=coords.get(r.id),w=byWorld.get(r.worldRef),radius=r.entityType==='ORIGIN'?35:25,c=sv('circle',{cx:x,cy:y,r:radius}),text=sv('text',{x,y:y+radius+15,'text-anchor':'middle'});g=sv('g',{class:'atlas-node','data-id':r.id});const tooltip=sv('title');tooltip.textContent=r.name;g.append(tooltip,c);const art=w?.orbImage.replace(/\.webp$/,'-mobile.webp')??(r.entityType==='ORIGIN'?'assets/original-emblem.webp':null);if(art)g.append(sv('image',{href:new URL('../../'+art,import.meta.url).href,x:x-radius+2,y:y-radius+2,width:(radius-2)*2,height:(radius-2)*2,class:'atlas-node-art','pointer-events':'none'}));text.textContent=w?.shortName?translations[lang]?.[w.shortName]??w.shortName:r.name;g.append(text);g.addEventListener('click',()=>choose(r.id));nodeCache.set(r.id,g);}
   g.setAttribute('data-selected',String(r.id===selected));drawNodes.push(g);
  }
  reconcile(edgeLayer,drawEdges);reconcile(nodeLayer,drawNodes);
 }
 const detailCache=new Map(),emptyDetail=create('p',T.pick),listCache=new Map(),extraCache=new Map(),extraHead=create('h3');
 const setText=(el,value)=>{if(el.textContent!==value){if(el.childNodes.length===1&&el.firstChild.nodeType===3)el.firstChild.data=value;else el.textContent=value;}};
 function paintDetails(){
  const r=byId.get(selected);detail.hidden=!r;if(!r){reconcile(detail,[emptyDetail]);return;}
  if(detailCache.has(r.id)){const items=detailCache.get(r.id);const bookmark=items.find(x=>x.hasAttribute('data-atlas-bookmark'));if(bookmark)bookmark.setAttribute('aria-pressed',String(bookmarks.includes(r.id)));reconcile(detail,items);return;}
  const archiveButton=btn(({ko:'아카식 기록 보기',en:'View Akashic record',ja:'アカシック記録を見る'})[lang],()=>doc.dispatchEvent(new CustomEvent('astra:request-akashic',{detail:{id:'realm:'+r.id}})));archiveButton.dataset.atlasAkashic=r.id;const items=[archiveButton];
  if(r.id==='asteria-ii-public')items.push(btn(({ko:'함교의 동료 만나기',en:'View public characters',ja:'公開人物を見る'})[lang],()=>doc.dispatchEvent(new CustomEvent('astra:atlas-family',{detail:{id:r.id}}))));
  items.unshift(create('h3',r.name),create('p',r.summary));
  if(r.worldLaws?.[lang])items.push(create('p',r.worldLaws[lang]));
  const w=byWorld.get(r.worldRef);if(w){items.push(link(T.visit,w.url),btn(T.back,()=>{const orb=[...doc.querySelectorAll('.orb')].find(a=>a.dataset.realm===w.id);orb?.focus();doc.getElementById('tree')?.scrollIntoView();}));}
  if(!w&&r.entityType!=='ORIGIN'){const toggle=btn(localLabels[0],()=>{const result=atlasStore.toggle(r.id);saveStatus.textContent=result.status==='ok'?'':localLabels[7];if(result.status==='ok')bookmarks=result.state.bookmarks;clearRoute();paint();const next=detail.querySelector('[data-atlas-bookmark]');if(next)next.focus();else fav.focus();});toggle.dataset.atlasBookmark='true';toggle.setAttribute('aria-label',localLabels[0]);toggle.setAttribute('aria-pressed',String(bookmarks.includes(r.id)));items.push(toggle);}
  for(const p of graph.portals.filter(p=>p.from===selected||p.to===selected)){items.push(create('p',p.type+' · '+p.access+' · '+p.conditions[lang]),sourceList(p.sourceRefs));}
  detailCache.set(r.id,items);reconcile(detail,items);
 }
 function paintExtra(){
  if(mode==='realm'||!visible.length){extra.replaceChildren();extra.hidden=true;return;}extra.hidden=false;setText(extraHead,T[mode]);
  const records=(mode==='portal'?graph.portals:graph.expeditions).filter(r=>visible.some(v=>v.id===(r.from??r.originRealmId))&&visible.some(v=>v.id===(r.to??r.destinationRealmId))&&(mode!=='portal'||!access.value||r.access===access.value));
  const items=[extraHead];
  if(!records.length){
   const gates=mode==='portal';
   const matches=visible.filter(r=>gates?byWorld.has(r.worldRef):[...favorites,...bookmarks].includes(r.id));
   if(!matches.length){if(gates){extra.hidden=true;return;}
    items.push(create('p',words('세계의 문에서 별빛을 새기면 이곳에 나만의 별자리가 펼쳐집니다.','Mark stars at the gateways to form your constellation.','世界の扉で星を刻み、星座を描きましょう。')),link(words('세계의 문으로','Find worlds','世界の扉へ'),'#worlds'));
   }
   const gallery=create('div',null,'star-gates');
   for(const r of matches){
    const w=byWorld.get(r.worldRef);
    const gate=w?link(translations[lang]?.[w.shortName]??w.shortName,w.url):btn(r.name,()=>choose(r.id));
    const art=create('img');art.alt='';art.loading='lazy';
    art.src=new URL('../../'+(w?.portalImage??'assets/family/family-night.webp'),import.meta.url).href;
    gate.prepend(art);gallery.append(gate);
   }
   items.push(gallery);
  }
  for(const r of records){if(!extraCache.has(r.id)){const from=r.from??r.originRealmId,to=r.to??r.destinationRealmId;extraCache.set(r.id,[create('p',byId.get(from).name+' → '+byId.get(to).name+' · '+(r.access??r.status)+' · '+r.canonClass),create('p',r.conditions?.[lang]??r.localizedSummary?.[lang]),sourceList(r.sourceRefs)]);}items.push(...extraCache.get(r.id));}reconcile(extra,items);
 }
 const recover=btn(words('모든 별 다시 보기','Show all stars','すべての星を見る'),()=>{resetCamera();reset();search.focus();});
 function paint(){summary.dataset.active=String(Boolean(canon.value||explore.value||access.value||fav.checked));const focused=doc.activeElement?.closest('.atlas-list button')?.dataset.id;const bookmarkFocused=doc.activeElement?.hasAttribute('data-atlas-bookmark');for(const [k,b] of modeButtons)b.setAttribute('aria-pressed',String(mode===k));
  visible=filterRealms(rows,{query:search.value,canon:canon.value,exploration:explore.value,favoritesOnly:fav.checked,favorites:[...favorites,...bookmarks]});
  if(access.value)visible=visible.filter(r=>access.value==='UNKNOWN'?(!graph.portals.some(p=>p.from===r.id||p.to===r.id)||graph.portals.some(p=>(p.from===r.id||p.to===r.id)&&p.access==='UNKNOWN')):graph.portals.some(p=>(p.from===r.id||p.to===r.id)&&p.access===access.value));
  if(!visible.length&&!search.value&&restoring){canon.value=explore.value=access.value='';fav.checked=false;visible=rows;summary.dataset.active='false';}
  restoring=false;recover.hidden=!!visible.length;mapWrap.hidden=!visible.length;list.hidden=!visible.length||(mode==='portal'&&!graph.portals.length)||(mode==='expedition'&&!graph.expeditions.length);
  routeBox.hidden=!passage||visible.length<2;
  if(!visible.some(r=>r.id===selected))selected=null;setText(status,visible.length?String(visible.length)+' / '+rows.length:T.empty);
  const items=visible.map(r=>{if(!listCache.has(r.id)){const b=btn('',()=>choose(r.id));b.setAttribute('aria-description',r.name);const w=byWorld.get(r.worldRef),art=w?.portalImage??(r.entityType==='ORIGIN'?'assets/world-tree-mobile.webp':'assets/atlas/atlas-night.webp');const img=create('img');img.src=new URL('../../'+art,import.meta.url).href;img.alt='';img.width=600;img.height=400;img.loading='lazy';img.decoding='async';b.append(img,create('span',w?translations[lang]?.[w.shortName]??w.shortName:r.name));b.dataset.id=r.id;listCache.set(r.id,b);}const b=listCache.get(r.id);b.setAttribute('aria-pressed',String(r.id===selected));return b;});reconcile(list,items);
  paintMap();paintDetails();paintExtra();if(focused){const next=[...list.querySelectorAll('button')].find(b=>b.dataset.id===focused);(next??search).focus();}else if(bookmarkFocused)(detail.querySelector('[data-atlas-bookmark]')??fav).focus();
 }
 function saveFilters(){clearRoute();persist({filters:{canon:canon.value,exploration:explore.value,access:access.value,favoritesOnly:fav.checked}});paint();}
 function reset(){search.value=canon.value=explore.value=access.value='';fav.checked=false;saveFilters();}
 for(const e of [origin,destination,invite])e.addEventListener('change',()=>{clearRoute();paintMap();});
 routeBox.append(create('h3',T.route),create('p',{ko:'현재 표시된 세계 및 포탈만 탐색합니다.',en:'Searches only currently displayed realms and portals.',ja:'現在表示中の世界とポータルのみを探索します。'}[lang]),label(T.from,origin),label(T.to,destination),label(T.invitation,invite),btn(T.route,()=>{const ids=new Set(visible.map(r=>r.id));route=findRoute({...graph,realms:visible,portals:graph.portals.filter(p=>ids.has(p.from)&&ids.has(p.to)&&(!access.value||p.access===access.value))},origin.value,destination.value,{allowInvitation:invite.checked});routeText.textContent=route?T.candidate+': '+route.realms.map(id=>byId.get(id).name).join(' → ')+(route.requiresInvitation?' · '+T.invitation:''):T.noRoute;mode='portal';persist({mode});paint();}),routeText);
 const filters=create('details',null,'atlas-filters'),summary=create('summary',({ko:'필터',ja:'絞り込み',en:'Filters'})[lang]);
 const optionsPanel=create('div',null,'filter-grid');
 filters.append(summary,optionsPanel);controls.append(search,filters);
 optionsPanel.append(label(T.canon,canon),label(T.exploration,explore),label(T.access,access),label(T.favorites,fav),btn(T.reset,reset),btn(localLabels[1],()=>{const result=atlasStore.reset();saveStatus.textContent=result.status==='ok'?'':localLabels[7];if(result.status==='ok'){apply(result.state);search.value='';clearRoute();camera={x:0,y:0,w:800,h:480};setCamera();paint();}}));
 search.addEventListener('input',()=>{clearRoute();paint();});for(const e of [canon,explore,access,fav])e.addEventListener('change',saveFilters);
 win.addEventListener('storage',e=>{if(e.key===ATLAS_KEY||e.key===null){clearRoute();apply(atlasStore.read().state);paint();}});
 doc.addEventListener('astra:companion',e=>{favorites=e.detail.favorites;if(fav.checked||mode==='expedition'){clearRoute();paint();}});
 if(!graph.portals.length)access.parentElement.hidden=true;
 mapWrap.append(svg);view.append(modes,controls,status,recover,saveStatus,mapWrap,extra,list,detail,routeBox);
 section.append(view);fallback.hidden=true;section.dataset.ready='true';initialized.add(section);paint();if(win.location.hash==='#world-atlas')section.scrollIntoView();
 return {openWorld(id){mode='realm';resetCamera();reset();if(id&&byId.has(id))choose(id);section.scrollIntoView();section.querySelector('h2')?.focus();}};
 }catch(error){fallback.hidden=false;fallback.append(doc.createTextNode(' · '+T.load));throw error;}
}
