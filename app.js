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
 const go=document.createElement('button');go.type='button';go.className='companion-button portal-detail__atlas';go.textContent=({ko:'세계관 지도에서 보기',en:'Explore in World Atlas',ja:'世界地図で探索'})[lang]??'World Atlas';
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
 if(location.hash==='#family-of-stars'||new URL(location.href).searchParams.has('family'))load();
 else if('IntersectionObserver' in window){observer=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting))load();},{rootMargin:'240px'});observer.observe(familySection);}
 else load();
}
