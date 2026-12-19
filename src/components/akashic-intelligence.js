import {createIndex,search} from '../core/akashic-search.js';
import {RECORD_TYPES,RECORD_STATES,TIME_DOMAINS,chronologyGroups} from '../core/akashic-catalog.js';
const labels={
ko:['검색 및 아카이브','지식 그래프','통합 연대기','출처 원장','정전 관제','검색','기록 유형','정전 분류','연속성','출처','전체','등록된 공개 기록 없음','즐겨찾기','즐겨찾기만','관련 기록','검색 초기화','이전','다음','기록','저장 실패','공개 자료만 사용합니다. 정전과 체험은 구별됩니다.','등록된 공개 충돌 없음','원문','판본','명시적 연결','탐색 추천','기록 ID','공개 세계','인물','출처','최근 열람'],
en:['Search & Archive','Knowledge Graph','Akashic Chronicle','Provenance Ledger','Canon Observatory','Search','Record type','Canon class','Continuity','Source','All','No public records registered','Favorite','Favorites only','Related records','Reset search','Previous','Next','records','Storage unavailable','Public material only. Canon and simulations remain distinct.','No public conflicts registered','Original source','Edition','Explicit links','Discovery suggestions','Record ID','Official worlds','Characters','Sources','Recently viewed'],
ja:['検索・アーカイブ','知識グラフ','統合年表','出典台帳','正典観測','検索','記録の種類','正典分類','連続性','出典','すべて','公開記録なし','お気に入り','お気に入りのみ','関連記録','検索をリセット','前へ','次へ','件','保存できません','公開資料のみ。正典と体験を区別します。','登録済み公開矛盾なし','原文','版','明示的な接続','探索候補','記録ID','公式世界','人物','出典','最近閲覧']};
const KEY='astra.akashic.v1',root=new URL('../../',import.meta.url);
const modes=['archive','graph','chronicle','sources','canon'];
export async function initAkashic(doc,win){
 const section=doc.getElementById('akashic-intelligence');if(!section)return;
 const lang=doc.documentElement.lang,L=labels[lang]??labels.en;
 const A=({ko:['세계','인물','조직','기록 상태','사건 유형','태그','정렬','관련성','제목','현실 시간','현재 판본','이전 공개 판본','판본 비교','공개 충돌','세계관 내부 시간','현실 시간','이야기 순서','미확정 시간','등록된 이전 판본 없음','공개 범위','시간 영역','연속성별 분리','상세 내용','연결된 기록','출처 참조 기록'],en:['World','Character','Organization','Record state','Event type','Tag','Sort','Relevance','Title','Real time','Current edition','Previous public editions','Edition comparison','Public conflicts','World time','Real time','Narrative order','Unknown time','No previous public editions','Publication scope','Time domain','Separated by continuity','Details','Connected records','Records citing source'],ja:['世界','人物','組織','記録状態','事件の種類','タグ','並べ替え','関連性','題名','現実時間','現在の版','以前の公開版','版の比較','公開矛盾','世界内時間','現実時間','物語順','未確定時間','以前の公開版なし','公開範囲','時間領域','連続性別','詳細','接続記録','出典参照記録']})[lang]??[];
 const read=async p=>{const res=await fetch(new URL(p,root));if(!res.ok)throw Error('Akashic data unavailable');return res.json();};
 const manifest=await read('generated/akashic/manifest.json');if(manifest.schemaVersion!==1||manifest.targetReleaseVersion!=='2.7.0')throw Error('Akashic manifest mismatch');
 const verified=async name=>{const res=await fetch(new URL('generated/akashic/'+name,root));if(!res.ok)throw Error('Akashic data unavailable');const bytes=await res.arrayBuffer();const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');if(hash!==manifest.contentDigests[name])throw Error('Akashic resource digest mismatch');return JSON.parse(new TextDecoder().decode(bytes));};
 const [catalog,index]=await Promise.all([verified('catalog.json'),verified('index-'+lang+'.json')]);if(catalog.records.length!==manifest.recordCount||catalog.sources.length!==manifest.sourceCount||JSON.stringify(createIndex(catalog,lang))!==JSON.stringify(index))throw Error('Akashic index mismatch');
 const byId=new Map(catalog.records.map(r=>[r.id,r])),sources=new Map(catalog.sources.map(s=>[s.id,s]));
 const loc=x=>x?.[lang]??x?.en??'';
 const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const btn=(text,fn)=>{const n=el('button',text);n.type='button';n.addEventListener('click',fn);return n;};
 const link=(text,url)=>{const parsed=new URL(url);if(parsed.protocol!=='https:'||parsed.username||parsed.password)throw Error('Unsafe Akashic link');const a=el('a',text);a.href=parsed.href;a.target='_blank';a.rel='noopener noreferrer';return a;};
 const defaults=()=>({version:1,favorites:[],recent:[],mode:'archive',selected:null,filters:{}});
 const restore=()=>{try{const s=JSON.parse(win.localStorage.getItem(KEY));if(s?.version!==1)return defaults();const ids=a=>[...new Set(Array.isArray(a)?a.filter(x=>byId.has(x)):[])].slice(0,100);return {version:1,favorites:ids(s.favorites),recent:ids(s.recent).slice(0,20),mode:modes.includes(s.mode)?s.mode:'archive',selected:byId.has(s.selected)?s.selected:null,filters:Object.fromEntries(Object.entries(s.filters&&typeof s.filters==='object'?s.filters:{}).filter(([k,v])=>['type','canon','continuity','source','world','character','organization','state','event','tag','sort'].includes(k)&&typeof v==='string'&&v.length<=200||k==='favoritesOnly'&&typeof v==='boolean'))};}catch{return defaults();}};
 let state=restore(),offset=0,composing=false,zoom=1,centerX=320,centerY=210;
 const panel=el('div',null,'akashic-panel'),tabs=el('div',null,'akashic-tools'),tools=el('div',null,'akashic-tools'),view=el('div',null,'akashic-view'),detail=el('article',null,'akashic-detail'),status=el('p'),saveStatus=el('p');
 status.setAttribute('role','status');saveStatus.setAttribute('role','status');detail.tabIndex=-1;
 const persist=()=>{state.filters=Object.fromEntries(Object.entries(filterControls).map(([k,c])=>[k,c.value]));state.filters.favoritesOnly=fav.checked;try{win.localStorage.setItem(KEY,JSON.stringify(state));saveStatus.textContent='';}catch{saveStatus.textContent=L[19];}};
 const input=el('input');input.type='search';input.maxLength=200;
 const names={
 CHARACTER:['인물','人物'],CONTINUITY:['이야기 흐름','物語の流れ'],EVENT:['사건','出来事'],REALM_RELATION:['세계 간 관계','世界の関係'],WORLD:['세계','世界'],SOURCE:['출처','出典'],CANON:['정전','正史'],BRANCH:['분기','分岐'],UNKNOWN:['미확정','未確定'],SIMULATION:['체험','体験'],CURRENT:['현재','現行'],PUBLIC:['공개','公開'],'asteria-ii-public':['아스테리아 II','アステリア II'],'public-portal':['공개 포털','公開ポータル']};
 const human=x=>names[x]?.[{ko:0,ja:1}[lang]]??(/^[A-Z_]+$/.test(x)?x.replaceAll('_',' ').toLowerCase().replace(/^./,c=>c.toUpperCase()):x);
 const edition=x=>/[a-f0-9]{40}/i.test(x)?({ko:'공개 판본',en:'Public edition',ja:'公開版'})[lang]:x;
 const select=(values)=>{const s=el('select');for(const [value,name] of [['',L[10]],...values]){const o=el('option',name);o.value=value;s.append(o);}return s;};
 const type=select(RECORD_TYPES.map(x=>[x,human(x)])),canon=select(['CANON','WORLD','BRANCH','SIMULATION','UNKNOWN'].map(x=>[x,human(x)])),continuity=select([...new Set(catalog.records.map(r=>r.continuityId).filter(Boolean))].sort().map(x=>[x,human(x)])),source=select(catalog.sources.map(x=>[x.id,x.title])),fav=el('input');fav.type='checkbox';
 const optionsFor=kind=>catalog.records.filter(r=>r.recordType===kind).map(r=>[r.id,loc(r.localizedTitle)]);
 const world=select(optionsFor('WORLD')),character=select(optionsFor('CHARACTER')),organization=select(optionsFor('ORGANIZATION')),recordState=select(RECORD_STATES.map(x=>[x,human(x)])),event=select([...new Set(catalog.records.map(r=>r.eventType).filter(Boolean))].sort().map(x=>[x,human(x)])),tag=select([...new Set(catalog.records.flatMap(r=>r.tags??[]))].sort().map(x=>[x,human(x)])),sort=select([['relevance',A[7]],['title',A[8]],['real-time',A[9]]]);const extraControls=[world,character,organization,recordState,event,tag,sort];const filterControls={type,canon,continuity,source,world,character,organization,state:recordState,event,tag,sort};const applyFilters=()=>{for(const [k,c] of Object.entries(filterControls)){const v=state.filters?.[k];c.value=[...c.options].some(o=>o.value===v)?v:'';}fav.checked=state.filters?.favoritesOnly===true;};applyFilters();extraControls.forEach((c,i)=>c.dataset.akashicFilter=['world','character','organization','state','event','tag','sort'][i]);
 const wrap=(text,control)=>{const l=el('label',text);l.append(control);return l;};
 const reset=()=>{for(const c of [input,type,canon,continuity,source,...extraControls])c.value='';fav.checked=false;offset=0;};
 const choose=(id,focus=false)=>{if(!byId.has(id))return;state.selected=id;state.recent=[id,...state.recent.filter(x=>x!==id)].slice(0,20);persist();paintDetail();paintRecent();if(focus)detail.focus();};
 const buttons=modes.map((mode,i)=>{const b=btn(L[i],()=>{state.mode=mode;offset=0;paint();persist();});b.dataset.akashicMode=mode;tabs.append(b);return b;});
 tools.append(wrap(L[5],input),wrap(L[6],type),wrap(L[7],canon),wrap(L[8],continuity),wrap(L[9],source),wrap(L[13],fav),btn(L[15],()=>{reset();state.selected=null;paint();persist();}));
 const advanced=el('details',null,'akashic-advanced');advanced.append(el('summary',A[6]+' · '+L[6]));const advancedTools=el('div',null,'akashic-tools');extraControls.forEach((c,i)=>advancedTools.append(wrap(A[i],c)));advancedTools.prepend(...[...tools.children].slice(1));advanced.firstChild.textContent=({ko:'필터',en:'Filters',ja:'絞り込み'})[lang];advanced.append(advancedTools);tools.append(advanced);
 const changed=()=>{offset=0;state.selected=null;paint();persist();};
 input.addEventListener('compositionstart',()=>composing=true);input.addEventListener('compositionend',()=>{composing=false;changed();});input.addEventListener('input',()=>{if(!composing)changed();});for(const c of [type,canon,continuity,source,fav,...extraControls])c.addEventListener('change',changed);
 const openRecord=(id)=>{if(!byId.has(id))return;reset();state.mode='archive';state.selected=id;paint();section.scrollIntoView({block:'start'});choose(id,true);};
 const highlight=(element,value)=>{const text=String(value??''),needle=input.value.trim();if(!needle||needle.length>200){element.textContent=text;return;}const hay=text.toLowerCase(),q=needle.toLowerCase();if(hay.length!==text.length||q.length!==needle.length){element.textContent=text;return;}let from=0,at;while((at=hay.indexOf(q,from))>=0){element.append(doc.createTextNode(text.slice(from,at)),el('mark',text.slice(at,at+q.length)));from=at+q.length;}element.append(doc.createTextNode(text.slice(from)));};
 const recordButton=(id,description)=>{const b=btn(description??loc(byId.get(id)?.localizedTitle),()=>openRecord(id));b.dataset.akashicRecord=id;return b;};
 const related=id=>catalog.relations.filter(e=>e.from===id||e.to===id).map(e=>({edge:e,id:e.from===id?e.to:e.from}));
 function paintDetail(){
  detail.replaceChildren();const r=byId.get(state.selected);if(!r)return;
  detail.append(el('h3',loc(r.localizedTitle)),el('p',[r.recordType,r.canonClass,r.recordStatus,r.continuityId].filter(Boolean).map(human).join(' · ')),el('details',null,'record-key'));
  detail.lastChild.append(el('summary',L[26]),el('code',r.id));
  if(r.localizedSummary)detail.append(el('p',loc(r.localizedSummary)));if(r.localizedContent)detail.append(el('h4',A[22]),el('p',loc(r.localizedContent)));if(r.tags?.length)detail.append(el('p',A[5]+': '+r.tags.join(' · ')));detail.append(el('p',A[19]+': '+human(r.publicationStatus)));
  const favorite=btn(L[12],()=>{state.favorites=state.favorites.includes(r.id)?state.favorites.filter(x=>x!==r.id):[...state.favorites,r.id];if(fav.checked&&!state.favorites.includes(r.id)){state.selected=null;offset=0;}persist();paint();(detail.querySelector('button')??fav).focus();});favorite.setAttribute('aria-pressed',String(state.favorites.includes(r.id)));detail.append(favorite);
  if(r.url)detail.append(el('p'),link(L[22],r.url));
  detail.append(el('h4',L[9]+' · '+L[23]));
  for(const id of r.sourceRefs){const s=sources.get(id);if(!s)continue;const p=el('p');p.append(link(s.title,s.url),doc.createTextNode(' · '+edition(s.edition)));detail.append(p);}
  detail.append(el('h4',A[10]),el('p',edition(r.edition)),el('h4',A[11]));
  const history=catalog.editions.filter(e=>e.recordId===r.id);
  if(!history.length)detail.append(el('p',A[18]));
  for(const e of history){const box=el('details',null,'akashic-edition');box.dataset.akashicEdition=e.id;box.append(el('summary',edition(e.edition)+' · '+human(e.recordStatus)),el('h4',A[12]),el('p',A[11]+': '+loc(e.localizedSummary)),el('p',A[10]+': '+(loc(r.localizedSummary)||L[11])));for(const id of e.sourceRefs){const s=sources.get(id);box.append(link(s.title,s.url),el('p',edition(s.edition)));}detail.append(box);}
  detail.append(el('h4',L[24]));const list=el('ul');
  for(const x of related(r.id).slice(0,40)){const li=el('li');li.append(recordButton(x.id),doc.createTextNode(' · '+x.edge.type+' · '+x.edge.sourceRefs.map(s=>sources.get(s)?.title).filter(Boolean).join(', ')));list.append(li);}if(!list.children.length)list.append(el('li',L[11]));detail.append(list);
  const linked=new Set(related(r.id).map(x=>x.id));const suggestions=catalog.records.filter(x=>x.id!==r.id&&!linked.has(x.id)&&x.recordType!=='SOURCE'&&x.sourceRefs.some(s=>r.sourceRefs.includes(s))).slice(0,5);if(suggestions.length){detail.append(el('h4',L[25]+' · '+L[9]));for(const x of suggestions)detail.append(recordButton(x.id));}
  if((r.entityRef.system==='atlas'&&r.id.startsWith('realm:'))||r.entityRef.system==='worlds'){const b=btn(({ko:'세계관 지도에서 보기',en:'Explore in World Atlas',ja:'世界地図で探索'})[lang],()=>doc.dispatchEvent(new CustomEvent('astra:family-atlas',{detail:{id:r.entityRef.id}})));b.dataset.akashicDestination='atlas';detail.append(b);}
  if(r.entityRef.system==='family'&&r.recordType==='CHARACTER'){const b=btn(({ko:'별의 가족에서 보기',en:'View in Family of Stars',ja:'星の家族で見る'})[lang],()=>doc.dispatchEvent(new CustomEvent('astra:akashic-family',{detail:{id:r.entityRef.id}})));b.dataset.akashicDestination='family';detail.append(b);}
 }
 function graph(){
  const current=byId.get(state.selected)??catalog.records.find(r=>r.id==='realm:atlas-origin')??catalog.records[0];if(!current)return;
  const neighbors=related(current.id).slice(0,12),ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg');const camera=()=>{centerX=Math.max(320/zoom,Math.min(640-320/zoom,centerX));centerY=Math.max(210/zoom,Math.min(420-210/zoom,centerY));svg.dataset.zoomed=String(zoom>1);svg.setAttribute('viewBox',[centerX-320/zoom,centerY-210/zoom,640/zoom,420/zoom].join(' '));};camera();svg.setAttribute('role','img');svg.setAttribute('aria-label',L[1]);svg.classList.add('akashic-graph');
  const node=(tag,attrs,text)=>{const e=doc.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text)e.textContent=text;svg.append(e);return e;};
  svg.setAttribute('tabindex','0');
  const scale=f=>{zoom=Math.max(1,Math.min(4,zoom*f));camera();};
  const home=()=>{zoom=1;centerX=320;centerY=210;camera();};
  svg.addEventListener('dblclick',home);
  svg.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey||(zoom===1&&e.deltaY>=0))return;e.preventDefault();scale(e.deltaY<0?1.25:.8);},{passive:false});
  svg.addEventListener('keydown',e=>{
   const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
   if(d){centerX+=40*d[0]/zoom;centerY+=40*d[1]/zoom;camera();}
   else if(e.key==='Home')home();
   else if(['+','=','-'].includes(e.key))scale(e.key==='-'?.8:1.25);
   else return;
   e.preventDefault();
  });
  const list=el('ul');neighbors.forEach((x,i)=>{const a=2*Math.PI*i/Math.max(neighbors.length,1),cx=320+230*Math.cos(a),cy=210+145*Math.sin(a);node('line',{x1:320,y1:210,x2:cx,y2:cy,stroke:'currentColor','stroke-opacity':.45});node('circle',{cx,cy,r:9,fill:'#bf9d55'});node('text',{x:cx,y:cy-14,'text-anchor':'middle',fill:'currentColor','font-size':11},String(i+1));const li=el('li');const b=btn((i+1)+'. '+loc(byId.get(x.id).localizedTitle),()=>{choose(x.id);paint();});li.append(b,doc.createTextNode(' · '+x.edge.type));list.append(li);});
  node('circle',{cx:320,cy:210,r:23,fill:'#bf9d55'});node('text',{x:320,y:250,'text-anchor':'middle',fill:'currentColor','font-size':15},loc(current.localizedTitle));const pointers=new Map();let last=null;const measure=()=>{const ps=[...pointers.values()];return ps.length===2?{x:(ps[0].x+ps[1].x)/2,y:(ps[0].y+ps[1].y)/2,d:Math.hypot(ps[0].x-ps[1].x,ps[0].y-ps[1].y)}:ps.length===1?{...ps[0],d:0}:null;};
  svg.addEventListener('pointerdown',e=>{if(e.button!==0||pointers.size>=2)return;svg.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});last=measure();});
  svg.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});const next=measure(),rect=svg.getBoundingClientRect(),scale=Math.min(rect.width/640,rect.height/420)*zoom;if(last&&next&&scale>0){centerX=Math.max(-640,Math.min(1280,centerX-(next.x-last.x)/scale));centerY=Math.max(-420,Math.min(840,centerY-(next.y-last.y)/scale));if(last.d>0&&next.d>0)zoom=Math.max(1,Math.min(4,zoom*next.d/last.d));camera();}last=next;});
  const end=e=>{pointers.delete(e.pointerId);last=measure();};for(const name of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(name,end);
  view.append(svg,list);if(!neighbors.length)view.append(el('p',L[11]));
 }
 function paint(){
  for(let i=0;i<buttons.length;i++)buttons[i].setAttribute('aria-pressed',String(state.mode===modes[i]));tools.hidden=state.mode!=='archive';view.replaceChildren();status.textContent='';
  if(state.mode==='archive'){
   const result=search(catalog,index,{query:input.value,type:type.value,canon:canon.value,continuity:continuity.value,source:source.value,world:world.value,character:character.value,organization:organization.value,state:recordState.value,event:event.value,tag:tag.value,sort:sort.value,favorites:fav.checked?state.favorites:null,limit:12,offset});
   status.textContent=result.total+' '+L[18];if(!result.total)view.append(el('p',L[11]));
   for(const {record:r,reasons} of result.results){const card=el('article',null,'akashic-card'),b=btn(loc(r.localizedTitle),()=>choose(r.id,true));b.dataset.akashicRecord=r.id;const summary=el('p');b.textContent='';highlight(b,loc(r.localizedTitle));highlight(summary,loc(r.localizedSummary));card.append(b,el('p',human(r.recordType)+' · '+human(r.canonClass)),summary);if(reasons.length)card.append(el('small',reasons.join(' · ')));view.append(card);}
   if(offset>0)view.append(btn(L[16],()=>{offset=Math.max(0,offset-12);paint();}));if(offset+12<result.total)view.append(btn(L[17],()=>{offset+=12;paint();}));
  }else if(state.mode==='graph')graph();
  else if(state.mode==='sources'){for(const s of catalog.sources){const p=el('article',null,'akashic-card');p.append(recordButton(s.id,s.title),el('p',edition(s.edition)+' · '+human(s.publicationStatus)),link(L[22],s.url),el('p',A[24]+': '+catalog.records.filter(r=>r.id!==s.id&&r.sourceRefs.includes(s.id)).length));view.append(p);}}
  else if(state.mode==='chronicle'){
   view.append(el('p',A[21], 'akashic-full'));const groups=chronologyGroups(catalog);
   for(const domain of TIME_DOMAINS){const area=el('section',null,'akashic-time-domain');area.dataset.timeDomain=domain;area.append(el('h3',A[14+TIME_DOMAINS.indexOf(domain)]));
    const rows=groups.filter(g=>g.domain===domain);if(!rows.length)area.append(el('p',L[11]));
    for(const g of rows){area.append(el('h4',[g.continuity,g.calendar].filter(Boolean).join(' · ')||A[17]));for(const r of g.records){const row=el('article',null,'akashic-card');row.append(recordButton(r.id),el('p',[r.chronology?.start,r.chronology?.sequence,loc(r.chronology?.localizedLabel)].filter(x=>x!==undefined&&x!=='').join(' · ')||A[17]),el('p',loc(r.localizedSummary)));area.append(row);}}view.append(area);}
  }
  else if(state.mode==='canon'){view.append(el('p',L[21]));for(const c of ['CANON','WORLD','BRANCH','SIMULATION','UNKNOWN'])view.append(el('p',human(c)+' · '+catalog.records.filter(r=>r.canonClass===c).length));const box=el('section',null,'akashic-full');box.append(el('h3',A[13]));if(!catalog.conflicts.length)box.append(el('p',L[21]));for(const c of catalog.conflicts){const item=el('article',null,'akashic-card');item.dataset.akashicConflict=c.id;item.append(el('h4',c.id+' · '+c.status),el('p',loc(c.localizedSummary)));for(const id of c.recordRefs)item.append(recordButton(id));for(const id of c.sourceRefs){const s=sources.get(id);item.append(link(s.title,s.url));}box.append(item);}for(const state of RECORD_STATES)box.append(el('p',state+' · '+catalog.records.filter(r=>r.recordStatus===state).length));view.append(box);}
  paintDetail();paintRecent();
 }
 const stats=el('p',catalog.records.filter(r=>r.id.startsWith('world:')).length+' '+L[27]+' · '+catalog.records.filter(r=>r.recordType==='CHARACTER').length+' '+L[28]+' · '+catalog.sources.length+' '+L[29]);
 const recent=el('div',null,'akashic-recent');
 const paintRecent=()=>{recent.replaceChildren(el('h3',L[30]));for(const id of state.recent.slice(0,5))recent.append(recordButton(id));};
 panel.append(stats,el('p',L[20]),tabs,tools,status,view,detail,recent,saveStatus);section.append(panel);
 win.addEventListener('storage',e=>{if(e.key===KEY){state=restore();applyFilters();paint();}});
 doc.addEventListener('astra:open-akashic',e=>{if(byId.has(e.detail?.id))openRecord(e.detail.id);});
 const deep=new URL(win.location.href).searchParams.get('akashic');if(byId.has(deep)){reset();state.selected=deep;state.mode='archive';}
 paint();section.querySelector('.akashic-fallback')?.setAttribute('hidden','');section.dataset.ready='true';return {openRecord};
}
