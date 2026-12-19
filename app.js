/* Progressive enhancement: static links survive disabled or failed JS. */
import {worlds} from './src/core/catalog.js';
import {translations} from './src/core/translations.js';
import {initWorldTree} from './src/components/world-tree.js';
import {initTheme} from './src/core/theme.js';
import {initNavigation} from './src/components/navigation.js';
import {initCompanion} from './src/components/my-universe.js';
import {initPwa} from './src/core/pwa.js';
const lang=document.documentElement.lang;
const t=value=>translations[lang]?.[value]??value;
const localized=worlds.map(w=>({...w,category:t(w.category),localizedName:t(w.localizedName),previewDescription:t(w.previewDescription),cardLabel:t(w.cardLabel)}));
initWorldTree(document,localized,t);
initTheme(document,window,t);
initCompanion(document,window,localized,t);
initNavigation(document,window);
initPwa(document,window,t);
if(location.hash==='#my-universe')document.getElementById('my-universe')?.scrollIntoView();
const selected=new URL(location.href).searchParams.get('world');
if(worlds.some(w=>w.id===selected)){const a=[...document.querySelectorAll('.orb')].find(a=>a.dataset.realm===selected);a?.dispatchEvent(new Event('pointerenter'));const clean=new URL(location.href);clean.searchParams.delete('world');history.replaceState(null,'',clean);}

// Optional graphics must not block core links, companion or PWA.
import('./src/components/yggdrasil.js').then(({initYggdrasil})=>initYggdrasil(document,window,localized,t)).catch(error=>{const slot=document.querySelector('.ygg-controls-slot');if(slot)slot.dataset.failed='true';console.warn('Optional Yggdrasil unavailable',error);});

// Fetch Atlas only when the user approaches it or explicitly navigates there.
const atlasSection=document.getElementById('world-atlas');
if(atlasSection){
 let pending,observer;
 const loadAtlas=()=>{observer?.disconnect();return pending??=(import('./src/components/world-atlas.js').then(({initWorldAtlas})=>initWorldAtlas(document,window,localized)).catch(error=>{console.warn('Optional World Atlas unavailable',error);atlasSection.dataset.failed='true';}));};
 const open=()=>{if(location.hash==='#world-atlas')loadAtlas();};
 document.addEventListener('astra:family-atlas',async e=>{const atlas=await loadAtlas();atlas?.openWorld(e.detail.id);});
 window.addEventListener('hashchange',open);
 for(const a of document.querySelectorAll('a[href="#world-atlas"]'))a.addEventListener('click',loadAtlas);
 const go=document.createElement('button');go.type='button';go.className='companion-button portal-detail__atlas';go.dataset.portalAction='atlas';go.textContent=({ko:'세계관 지도에서 보기',en:'Explore in World Atlas',ja:'世界地図で探索'})[lang]??'World Atlas';
 go.addEventListener('click',async()=>{const id=document.querySelector('.tree-section')?.dataset.active;const atlas=await loadAtlas();if(atlas)atlas.openWorld(id);else atlasSection.scrollIntoView();});
 document.querySelector('.portal-detail__actions')?.append(go);
 if(location.hash==='#world-atlas')loadAtlas();
 else if('IntersectionObserver' in window){observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))loadAtlas();},{rootMargin:'240px'});observer.observe(atlasSection);}
 else loadAtlas();
}

// Family is isolated from the core portal and loaded only on demand.
const familySection=document.getElementById('family-of-stars');
if(familySection){
 let pending,observer;
 const load=()=>{observer?.disconnect();return pending??=(import('./src/components/family-of-stars.js').then(({initFamily})=>initFamily(document,window,localized)).catch(error=>{familySection.dataset.failed='true';console.warn('Optional Family unavailable',error);}));};
 for(const a of document.querySelectorAll('a[href="#family-of-stars"]'))a.addEventListener('click',load);
 window.addEventListener('hashchange',()=>{if(location.hash==='#family-of-stars')load();});
 document.addEventListener('astra:atlas-family',async e=>{const family=await load();family?.openWorld(e.detail.id);});
 document.addEventListener('astra:akashic-family',async e=>{const family=await load();family?.openCharacter(e.detail.id);});
 if(location.hash==='#family-of-stars'||new URL(location.href).searchParams.has('family'))load();
 else if('IntersectionObserver' in window){observer=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting))load();},{rootMargin:'240px'});observer.observe(familySection);}
 else load();
}

// Public archive is independently lazy-loaded; existing navigation remains usable.
const akashicSection=document.getElementById('akashic-intelligence');
if(akashicSection){
 let pending,observer;
 const load=()=>{observer?.disconnect();return pending??=import('./src/components/akashic-intelligence.js').then(({initAkashic})=>initAkashic(document,window)).catch(error=>{akashicSection.dataset.failed='true';console.warn('Optional Akashic unavailable',error);});};
 for(const a of document.querySelectorAll('a[href="#akashic-intelligence"]'))a.addEventListener('click',load);
 window.addEventListener('hashchange',()=>{if(location.hash==='#akashic-intelligence')load();});
 const open=async id=>{const archive=await load();archive?.openRecord(id);};
 const go=document.createElement('button');go.type='button';go.className='companion-button';go.dataset.portalAction='akashic';go.textContent=({ko:'아카식 기록 탐색',en:'Explore Akashic records',ja:'アカシック記録を探索'})[lang]??'Akashic Intelligence';go.addEventListener('click',()=>{const id=document.querySelector('.tree-section')?.dataset.active;if(worlds.some(w=>w.id===id))open('world:'+id);else{load();akashicSection.scrollIntoView();}});document.querySelector('.portal-detail__actions')?.append(go);
 document.addEventListener('astra:request-akashic',e=>{if(typeof e.detail?.id==='string')open(e.detail.id);});
 if(location.hash==='#akashic-intelligence'||new URL(location.href).searchParams.has('akashic'))load();else if('IntersectionObserver' in window){observer=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting))load();},{rootMargin:'240px'});observer.observe(akashicSection);}else load();
}

// Keep form values, native keyboard input and existing storage handlers intact.
if (typeof HTMLDialogElement !== 'undefined' && HTMLDialogElement.prototype.showModal) {
 const picker=document.createElement('dialog');
 picker.className='sky-picker';
 document.body.append(picker);
 let owner;
 picker.addEventListener('close',()=>{picker.replaceChildren();owner?.focus({preventScroll:true});});
 picker.addEventListener('click',e=>{
  const r=picker.getBoundingClientRect();
  if(e.target===picker&&(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right))picker.close();
 });
 function showChoices(field){
  if(picker.open||field.disabled||field.multiple)return;
  owner=field;
  const heading=document.createElement('h2'),close=document.createElement('button');
  heading.id='choice-heading';
  heading.textContent=field.labels?.[0]?.firstChild?.textContent.trim()||field.getAttribute('aria-label')||field.selectedOptions[0]?.textContent;
  picker.setAttribute('aria-labelledby',heading.id);
  close.textContent='×';close.className='sky-close';close.setAttribute('aria-label',({ko:'닫기',ja:'閉じる',en:'Close'})[lang]);
  close.onclick=()=>picker.close();picker.append(close,heading);
  for(const option of field.options){
   const item=document.createElement('button');
   item.className='sky-option';item.disabled=option.disabled;
   item.setAttribute('aria-pressed',String(option.selected));
   const world=worlds.find(w=>w.id===option.value||'world:'+w.id===option.value);
   if(world){
    const art=document.createElement('img');art.src=new URL(world.portalImage,import.meta.url).href;art.alt='';item.append(art);
   }
   item.append(document.createTextNode(option.textContent));
   item.onclick=()=>{
    field.value=option.value;
    picker.close();
    for(const type of ['input','change'])field.dispatchEvent(new Event(type,{bubbles:true}));
   };
   picker.append(item);
  }
  picker.showModal();picker.querySelector('[aria-pressed=true]')?.focus();
 }
 for(const type of ['mousedown','click','keydown'])document.addEventListener(type,e=>{
  const field=e.target;
  if(!(field instanceof HTMLSelectElement)||field.multiple||field.disabled)return;
  if(type==='keydown'&&!['Enter',' '].includes(e.key))return;
  if(type==='mousedown'&&e.button!==0)return;
  e.preventDefault();
  if(type!=='mousedown')showChoices(field);
 },true);
}
