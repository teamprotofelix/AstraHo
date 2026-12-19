import {filterCharacters,visibleRelationships,readFamilyState,emptyFilters} from '../core/family-catalog.js';
const labels={
 ko:['인물 아카이브','별의 인연','조직','성장 연대기','검색','세계','정전','연속성','조직','활동 상태','즐겨찾기만','전체','초기화','공개 기록 없음','즐겨찾기','지도에서 보기','출처 및 판본','정보 미확정','확대','축소','중앙 정렬','저장 실패','관계 유형','관련 인물','전문 분야'],
 en:['Crew Archive','Stellar Bonds','Organization','Growth Chronicle','Search','World','Canon','Continuity','Organization','Activity','Favorites only','All','Reset','No public records','Favorite','View in Atlas','Sources and edition','Unknown','Zoom in','Zoom out','Center','Storage unavailable','Relationship type','Characters','Specialties'],
 ja:['人物アーカイブ','星の絆','組織','成長年表','検索','世界','正典','連続性','組織','活動状態','お気に入りのみ','すべて','リセット','公開記録なし','お気に入り','世界地図で見る','出典と版','未確定','拡大','縮小','中央に戻す','保存できません','関係の種類','関連人物','専門分野']
};
const KEY='astra.family.v1',root=new URL('../../',import.meta.url);
export async function initFamily(doc,win,worlds){
 const section=doc.getElementById('family-of-stars');if(!section)return;
 const response=await fetch(new URL('data/family/catalog.json',root));if(!response.ok)throw Error('Family catalog unavailable');const data=await response.json();
 if(!['characters','organizations','affiliations','relationships','growthEvents','continuities','sources'].every(k=>Array.isArray(data[k])&&data[k].every(r=>r.publicationStatus==='PUBLIC')))throw Error('Invalid family catalog');
 const lang=doc.documentElement.lang,L=labels[lang]??labels.en,loc=x=>x?.[lang]??x?.en??L[17],ids=new Set(data.characters.map(c=>c.id)),byId=new Map(data.characters.map(c=>[c.id,c]));
 const read=()=>{try{return readFamilyState(win.localStorage.getItem(KEY),ids);}catch{return readFamilyState(null,ids);}};
 let state=read(),visible=[],zoom=1;const modes=['archive','bonds','organization','growth'];
 const el=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
 const button=(text,fn)=>{const b=el('button',text);b.type='button';b.addEventListener('click',fn);return b;};
 const wrap=(text,control)=>{const l=el('label',text);l.append(control);return l;};
 const options=(values)=>{const s=el('select');for(const [v,t] of [['',L[11]],...values]){const o=el('option',t);o.value=v;s.append(o);}return s;};
 const sourceMap=new Map(data.sources.map(s=>[s.id,s]));
 const worldName=id=>worlds.find(w=>w.id===id)?.name??(id==='asteria-ii-public'?'ASTERIA-II':id);
 const panel=el('div',null,'family-panel'),detail=el('div',null,'family-profile'),list=el('div',null,'family-list'),status=el('p'),saveStatus=el('p'),view=el('div'),tools=el('div',null,'family-tools'),tabs=el('div',null,'family-modes');
 status.setAttribute('role','status');saveStatus.setAttribute('role','status');
 const search=el('input');search.type='search';const worldFilter=options([...new Set(data.characters.flatMap(c=>c.worldRefs))].map(id=>[id,worldName(id)]));
 const canon=options(['CANON','WORLD','BRANCH','SIMULATION','UNKNOWN'].map(x=>[x,x])),continuity=options(data.continuities.map(c=>[c.id,loc(c.localizedName)])),org=options(data.organizations.map(c=>[c.id,loc(c.localizedName)])),activity=options(['ACTIVE','INACTIVE','UNKNOWN'].map(x=>[x,x])),type=options([...new Set(data.relationships.map(r=>r.relationshipType))].map(x=>[x,x]));
 const fav=el('input');fav.type='checkbox';
 const persist=()=>{try{win.localStorage.setItem(KEY,JSON.stringify(state));saveStatus.textContent='';}catch{saveStatus.textContent=L[21];}};
 const select=id=>{state.selected=id;paint();persist();};
 const tabButtons=modes.map((m,i)=>{const b=button(L[i],()=>{state.mode=m;paint();persist();});b.dataset.familyMode=m;tabs.append(b);return b;});
 const controls={query:search,world:worldFilter,canon,continuity,organization:org,activity,type};
 const applyFilters=()=>{for(const [k,c] of Object.entries(controls)){c.value=state.filters[k];if(c.tagName==='SELECT'&&c.selectedIndex<0)c.value='';}fav.checked=state.filters.favoritesOnly;};
 const saveFilters=()=>{state.filters={...Object.fromEntries(Object.entries(controls).map(([k,c])=>[k,c.value])),favoritesOnly:fav.checked};};
 const clearFilters=()=>{state.filters=emptyFilters();applyFilters();};
 const reset=()=>{clearFilters();paint();persist();};
 const resetPersonalization=()=>{clearFilters();state.selected=null;state.favorites=[];state.mode='archive';paint();persist();};
 const resetLabel=({ko:'개인화 전체 초기화',en:'Reset all personalization',ja:'個人設定をすべてリセット'})[lang];
 const resetConfirm=({ko:'즐겨찾기와 모든 개인 설정을 삭제하시겠습니까?',en:'Delete favorites and all personal settings?',ja:'お気に入りと個人設定をすべて削除しますか？'})[lang];
 search.maxLength=200;applyFilters();
 tools.append(wrap(L[4],search),wrap(L[5],worldFilter),wrap(L[6],canon),wrap(L[7],continuity),wrap(L[8],org),wrap(L[9],activity),wrap(L[22],type),wrap(L[10],fav),button(L[12],reset),button(resetLabel,()=>{if(win.confirm(resetConfirm))resetPersonalization();}));
 const filters=el('details',null,'star-filters'),fields=el('div',null,'family-tools');
 filters.append(el('summary',({ko:'필터',en:'Filters',ja:'絞り込み'})[lang]),fields);
 fields.append(...[...tools.children].slice(1));tools.append(filters);
 const changed=()=>{saveFilters();paint();persist();};search.addEventListener('input',changed);for(const e of [worldFilter,canon,continuity,org,activity,type,fav])e.addEventListener('change',changed);
 const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.classList.add('family-graph');svg.setAttribute('role','group');svg.setAttribute('aria-label',L[1]);
 const sv=(tag,attrs)=>{const n=doc.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
 const defs=sv('defs',{}),arrow=sv('marker',{id:'family-arrow',viewBox:'0 0 10 10',refX:10,refY:5,markerWidth:5,markerHeight:5,orient:'auto-start-reverse'});arrow.append(sv('path',{d:'M 0 0 L 10 5 L 0 10 z',fill:'currentColor'}));defs.append(arrow);
 const nodes=new Map(),edges=new Map(),cards=new Map();let cx=320,cy=180,coords=new Map(),layoutKey='';const camera=()=>svg.setAttribute('viewBox',[cx-320/zoom,cy-180/zoom,640/zoom,360/zoom].join(' '));
 const resetView=()=>{zoom=1;[cx,cy]=coords.get(state.selected)??[320,180];camera();};
 const scaleBy=factor=>{zoom=Math.min(4,Math.max(.25,zoom*factor));camera();};
 svg.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();scaleBy(e.deltaY<0?1.2:1/1.2);}},{passive:false});
 svg.addEventListener('dblclick',resetView);
 svg.addEventListener('keydown',e=>{if(e.target!==svg||e.ctrlKey||e.metaKey)return;if(['Home','0','+','=','-'].includes(e.key)){e.preventDefault();if(['Home','0'].includes(e.key))resetView();else scaleBy(e.key==='-'?.8:1.25);}});
 svg.setAttribute('tabindex','0');svg.addEventListener('keydown',e=>{if(e.target!==svg)return;const move={ArrowLeft:[-30,0],ArrowRight:[30,0],ArrowUp:[0,-30],ArrowDown:[0,30]}[e.key];if(move){e.preventDefault();cx+=move[0]/zoom;cy+=move[1]/zoom;camera();}});
 const pointers=new Map();let dragged=false;
 svg.addEventListener('pointerdown',e=>{if(e.button!==0||pointers.size>=2)return;if(!pointers.size)dragged=false;pointers.set(e.pointerId,[e.clientX,e.clientY,e.clientX,e.clientY]);if(pointers.size===2){dragged=true;for(const id of pointers.keys())svg.setPointerCapture(id);}});
 svg.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const old=pointers.get(e.pointerId),next=[e.clientX,e.clientY],other=[...pointers].find(([k])=>k!==e.pointerId)?.[1],rect=svg.getBoundingClientRect();if(!rect.width)return;if(!dragged&&Math.hypot(next[0]-old[2],next[1]-old[3])<6)return;if(!dragged){dragged=true;svg.setPointerCapture(e.pointerId);}if(other){const d=Math.hypot(old[0]-other[0],old[1]-other[1]);if(d>0)zoom=Math.max(.25,Math.min(4,zoom*Math.hypot(next[0]-other[0],next[1]-other[1])/d));}else{cx-=(next[0]-old[0])*640/(rect.width*zoom);cy-=(next[1]-old[1])*640/(rect.width*zoom);}pointers.set(e.pointerId,[...next,old[2],old[3]]);camera();});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])win.addEventListener(event,e=>pointers.delete(e.pointerId));
 svg.addEventListener('pointerleave',e=>{if(!svg.hasPointerCapture(e.pointerId))pointers.delete(e.pointerId);});
 camera();
 const reconcile=(parent,items)=>{const keep=new Set(items);for(const child of [...parent.children])if(!keep.has(child))child.remove();for(let i=0;i<items.length;i++)if(parent.children[i]!==items[i])parent.insertBefore(items[i],parent.children[i]??null);};
 const portrait=c=>{const image=el('img');image.alt='';image.width=80;image.height=80;image.loading='lazy';const fallback=new URL('assets/family/symbols/unknown-person.svg',root).href;image.src=c.portrait?.path?.match(/^assets\/family\/portraits\/[a-z0-9-]+\.webp$/)?new URL(c.portrait.path,root).href:fallback;image.addEventListener('error',()=>{if(image.src!==fallback)image.src=fallback;},{once:true});return image;};
 function sources(refs){const ul=el('ul');for(const id of refs){const s=sourceMap.get(id);if(!s||s.publicationStatus!=='PUBLIC'||!s.url.startsWith('https://'))continue;const li=el('li'),a=el('a',s.title);a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';li.append(a);ul.append(li);}return ul;}
 function graph(){
  const n=visible.length,cols=Math.ceil(Math.sqrt(n*16/9)),spacing=76;
  coords=new Map(visible.map((c,i)=>{if(n>12)return [320+(i%cols-(cols-1)/2)*spacing,180+(Math.floor(i/cols)-(Math.ceil(n/cols)-1)/2)*spacing];const a=2*Math.PI*i/Math.max(1,n)-Math.PI/2;return [320+(n===1?0:235*Math.cos(a)),180+(n===1?0:125*Math.sin(a))];}).map((xy,i)=>[visible[i].id,xy]));
  const key=visible.map(c=>c.id).join('|');if(layoutKey!==key){layoutKey=key;cx=320;cy=180;zoom=n>12?Math.min(1,620/(cols*spacing),340/(Math.ceil(n/cols)*spacing)):1;camera();}
  const relations=visibleRelationships(data,visible,type.value),children=[defs];
  for(const r of relations){if(!edges.has(r.id))edges.set(r.id,sv('line',{}));const e=edges.get(r.id),[x1,y1]=coords.get(r.fromCharacterId),[x2,y2]=coords.get(r.toCharacterId),d=Math.hypot(x2-x1,y2-y1)||1;for(const [k,v] of Object.entries({x1,y1,x2:x2-20*(x2-x1)/d,y2:y2-20*(y2-y1)/d}))e.setAttribute(k,v);if(r.direction==='DIRECTED')e.setAttribute('marker-end','url(#family-arrow)');else e.removeAttribute('marker-end');e.setAttribute('data-active',String([r.fromCharacterId,r.toCharacterId].includes(state.selected)));children.push(e);}
  for(const c of visible){if(!nodes.has(c.id)){const g=sv('g',{role:'button',tabindex:0,'aria-label':loc(c.localizedName)}),circle=sv('circle',{r:17}),t=sv('text',{y:33,'text-anchor':'middle'});t.textContent=loc(c.localizedName);g.append(circle,t);g.addEventListener('click',()=>{if(!dragged)select(c.id);});g.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();select(c.id);}});nodes.set(c.id,g);}const g=nodes.get(c.id);g.setAttribute('transform','translate('+coords.get(c.id).join(' ')+')');g.setAttribute('data-family-node',c.id);g.setAttribute('data-active',String(c.id===state.selected));g.setAttribute('aria-pressed',String(c.id===state.selected));children.push(g);}
  reconcile(svg,children);const relationList=el('ul');relationList.className='family-relations';for(const r of relations){const li=el('li',loc(byId.get(r.fromCharacterId).localizedName)+' '+(r.direction==='DIRECTED'?'→':'↔')+' '+loc(byId.get(r.toCharacterId).localizedName)+' · '+r.relationshipType+' · '+loc(r.localizedDescription));li.append(sources(r.sourceRefs));relationList.append(li);}reconcile(panel,[svg,relations.length?relationList:el('p',L[13])]);
 }
 let lastProfile='',favoriteButton;
 function profile(){
  const c=visible.find(x=>x.id===state.selected);if(!c){detail.hidden=true;lastProfile='';detail.replaceChildren();return;}detail.hidden=false;
  if(lastProfile===c.id){favoriteButton.setAttribute('aria-pressed',String(state.favorites.includes(c.id)));return;}lastProfile=c.id;
  const f=button(L[14],()=>{state.favorites=state.favorites.includes(c.id)?state.favorites.filter(x=>x!==c.id):[...state.favorites,c.id];persist();paint();});favoriteButton=f;f.dataset.familyFavorite='true';f.setAttribute('aria-pressed',String(state.favorites.includes(c.id)));
  const parts=[portrait(c),el('h3',loc(c.localizedName)),el('p',c.id+' · '+c.canonClass+' · '+c.continuityId),el('p',loc(c.localizedSummary)),el('p',L[24]+': '+c.specialties.map(loc).join(' · ')),el('p',L[9]+': '+c.activityStatus),el('p',loc(c.localizedPersonality)),f];
  const affiliations=data.affiliations.filter(a=>a.characterId===c.id);for(const a of affiliations){parts.push(el('p',loc(data.organizations.find(o=>o.id===a.organizationId)?.localizedName)+' · '+loc(a.localizedRank)+' · '+loc(a.localizedRole)+' · '+loc(a.localizedDuties)),sources(a.sourceRefs));}
  if(!affiliations.length)parts.push(el('p',L[8]+': '+L[17]));
  for(const id of c.worldRefs){const b=button(L[15]+' · '+worldName(id),()=>doc.dispatchEvent(new CustomEvent('astra:family-atlas',{detail:{id}})));b.dataset.familyAtlas=id;parts.push(b);}
  const archiveButton=button(({ko:'아카식 기록 보기',en:'View Akashic record',ja:'アカシック記録を見る'})[lang],()=>doc.dispatchEvent(new CustomEvent('astra:request-akashic',{detail:{id:'character:'+c.id}})));archiveButton.dataset.familyAkashic=c.id;parts.push(archiveButton);
  parts.push(el('h4',L[16]),sources(c.sourceRefs));detail.replaceChildren(...parts);
 }
 function paint(){
  const old=doc.activeElement?.dataset.familyId??doc.activeElement?.dataset.familyNode,wasFav=doc.activeElement?.dataset.familyFavorite==='true';
  visible=filterCharacters(data,{query:search.value,world:worldFilter.value,canon:canon.value,continuity:continuity.value,organization:org.value,activity:activity.value,favoritesOnly:fav.checked,favorites:state.favorites});
  if(!visible.some(c=>c.id===state.selected))state.selected=null;
  status.textContent=visible.length+' / '+data.characters.length;for(let i=0;i<modes.length;i++)tabButtons[i].setAttribute('aria-pressed',String(state.mode===modes[i]));
  const items=visible.map(c=>{if(!cards.has(c.id)){const b=button('',()=>select(c.id));b.append(portrait(c),el('span',loc(c.localizedName)+' · '+c.canonClass));b.dataset.familyId=c.id;cards.set(c.id,b);}const b=cards.get(c.id);b.setAttribute('aria-pressed',String(c.id===state.selected));return b;});reconcile(list,items);
  if(state.mode==='bonds')graph();
  else if(state.mode==='organization'){const rows=data.organizations.filter(o=>data.affiliations.some(a=>a.organizationId===o.id&&visible.some(c=>c.id===a.characterId)));panel.replaceChildren(...(rows.length?rows.map(o=>{const p=el('div',loc(o.localizedName)+' · '+data.affiliations.filter(a=>a.organizationId===o.id&&visible.some(c=>c.id===a.characterId)).map(a=>loc(byId.get(a.characterId).localizedName)+' / '+loc(a.localizedRole)+' · '+a.status).join(' · '));p.append(sources(o.sourceRefs));return p;}):[el('p',L[13])]));}
  else if(state.mode==='growth'){const events=data.growthEvents.filter(e=>e.characterRefs.some(id=>visible.some(c=>c.id===id))&&(!state.selected||e.characterRefs.includes(state.selected))).sort((a,b)=>a.continuityId.localeCompare(b.continuityId)||a.chronology.kind.localeCompare(b.chronology.kind)||(a.chronology.order??Infinity)-(b.chronology.order??Infinity)||String(a.chronology.date??'').localeCompare(String(b.chronology.date??'')));panel.replaceChildren(...(events.length?events.map(e=>{const p=el('div',loc(e.localizedTitle)+' · '+e.chronology.kind+' · '+(e.chronology.date??e.chronology.label??L[17])+' · '+loc(e.localizedSummary));p.append(sources(e.sourceRefs));return p;}):[el('p',L[13])]));}
  else panel.replaceChildren(el('p',visible.length?L[23]:L[13]));
  profile();if(old&&!visible.some(c=>c.id===old))search.focus();if(wasFav&&!state.selected)fav.focus();
 }
 win.addEventListener('storage',e=>{if(e.key===KEY||e.key===null){state=read();applyFilters();paint();}});
 view.append(tabs,tools,status,saveStatus,list,panel,detail);section.append(view);section.querySelector('.family-fallback').hidden=true;section.dataset.ready='true';
 const deep=new URL(win.location.href).searchParams.get('family');if(ids.has(deep)){clearFilters();state.selected=deep;}paint();
 return {openCharacter(id){if(!byId.has(id))return;clearFilters();state.mode='archive';state.selected=id;paint();persist();section.scrollIntoView();section.querySelector('h2').focus();},openWorld(id){clearFilters();state.selected=null;state.mode='archive';worldFilter.value=id;saveFilters();paint();persist();section.scrollIntoView();section.querySelector('h2').focus();}};
}
