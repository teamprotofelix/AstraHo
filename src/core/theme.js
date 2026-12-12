import {KEY,readPreferences,writePreferences,resolveTheme} from './preferences.js';
export function initTheme(doc,win,translate){
 const storage=()=>win.localStorage, media=win.matchMedia('(prefers-color-scheme: dark)'),select=doc.getElementById('theme-select');
 let prefs=readPreferences(storage);prefs.language=doc.documentElement.lang;
 function apply(){const theme=resolveTheme(prefs.theme,media.matches);doc.documentElement.dataset.theme=theme;doc.querySelector('meta[name="theme-color"]').content=theme==='dark'?'#050915':'#f7f8fc';select.value=prefs.theme;doc.getElementById('resolved-theme').textContent=translate(theme==='dark'?'다크':'라이트');}
 if(!select)return;select.closest('label').hidden=false;apply();
 select.addEventListener('change',()=>{prefs={...readPreferences(storage),language:doc.documentElement.lang,theme:select.value};writePreferences(storage,prefs);apply();});
 media.addEventListener('change',apply);
 win.addEventListener('storage',e=>{if(e.key===KEY||e.key===null){prefs=readPreferences(storage);apply();}});
 for(const a of doc.querySelectorAll('[data-language]'))a.addEventListener('click',()=>writePreferences(storage,{...prefs,language:a.dataset.language}));
}
