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
import('./src/components/yggdrasil.js').then(({initYggdrasil})=>initYggdrasil(document,window,localized,t)).catch(error=>console.warn('Optional Yggdrasil unavailable',error));

// Optional Atlas enhancement cannot block the existing world tree or PWA.
import('./src/components/world-atlas.js').then(({initWorldAtlas})=>initWorldAtlas(document,window,localized)).catch(error=>console.warn('Optional World Atlas unavailable',error));
