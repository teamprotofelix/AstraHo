import {KEY,DEFAULT,normalize,effectiveEffects,branchPath,HEART,ROOT_PATH} from '../core/yggdrasil-state.js';
import {KEY as COMPANION_KEY,createCompanionStore} from '../core/companion-storage.js';
export function initYggdrasil(doc,win,worlds,t){
 const section=doc.querySelector('.tree-section'),stage=section?.querySelector('.tree-stage');
 if(!stage||section.dataset.yggdrasil)return;
 const orbs=[...stage.querySelectorAll('.orb[data-realm]')],ids=worlds.map(w=>w.id);
 if(orbs.length!==ids.length||ids.some(id=>!orbs.some(o=>o.dataset.realm===id)))return;
 const store=createCompanionStore(()=>win.localStorage,ids);
 let unsupported=false,visible=false,painted=false;
 const make=(tag,cls)=>{const e=doc.createElement(tag);if(cls)e.className=cls;return e;};
 const svg=(tag,attrs)=>{const e=doc.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e;};
 const status=make('span');status.setAttribute('role','status');
 function read(){try{const raw=win.localStorage.getItem(KEY);if(raw===null){unsupported=false;return {...DEFAULT};}const parsed=JSON.parse(raw);unsupported=parsed?.version!==1;return normalize(parsed);}catch{unsupported=false;return {...DEFAULT};}}
 let prefs=read();
 const motion=win.matchMedia('(prefers-reduced-motion: reduce)');
 const overlay=svg('svg',{class:'ygg-energy',viewBox:'0 0 100 100','aria-hidden':'true',focusable:'false'});
 overlay.append(svg('path',{class:'ygg-root',d:ROOT_PATH}),svg('path',{class:'ygg-root ygg-root-flow',d:ROOT_PATH}));
 const paths=new Map();
 for(const w of worlds){const stroke='rgb('+w.accentColor.join(',')+')',line=svg('path',{class:'ygg-branch',stroke,'data-world':w.id}),flow=svg('path',{class:'ygg-flow',stroke,'data-world':w.id});overlay.append(line,flow);paths.set(w.id,[line,flow]);}
 const heart=svg('g',{class:'ygg-heart'});heart.append(svg('circle',{r:4,class:'ygg-heart-ring'}),svg('circle',{r:1.5,class:'ygg-heart-core'}));overlay.append(heart);
 const controls=make('div','ygg-controls'),group=make('div','ygg-mode-group');group.setAttribute('role','group');group.setAttribute('aria-label',t('탐색 모드'));
 const buttons=new Map();
 for(const [mode,key] of [['tree','세계수 모드'],['constellation','별자리 모드']]){const b=make('button');b.type='button';b.title=t(key);b.setAttribute('aria-label',t(key));
 const icon=svg('svg',{viewBox:'0 0 32 32',width:26,height:26,fill:'none',stroke:'currentColor','stroke-width':1.6,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'});
 if(mode==='tree'){
  icon.append(svg('path',{d:'M16 28V8m-7 20q7-2 7-8 0 6 7 8M7 14l9 7 9-7M11 10l5 5 5-5M10 21C2 22 1 12 7 10Q7 5 12 6Q16 0 20 6Q26 5 25 10C31 12 30 22 22 21'}));
 }else{
  icon.append(svg('path',{d:'M4 21L11 9 19 19 27 6 25 25 19 19'}));
  for(const [cx,cy] of [[4,21],[11,9],[19,19],[27,6],[25,25]])icon.append(svg('circle',{cx,cy,r:1.8,fill:'currentColor'}));
 }
 b.append(icon);b.addEventListener('click',()=>save({...prefs,viewMode:mode}));group.append(b);buttons.set(mode,b);}
 const label=make('label'),effects=make('select');label.append(doc.createTextNode(t('시각 효과')+' '));
 for(const [value,key] of [['auto','자동 효과'],['full','전체 효과'],['reduced','간소화 효과'],['off','정적 모드']]){const o=make('option');o.value=value;o.textContent=t(key);effects.append(o);}
 effects.addEventListener('change',()=>save({...prefs,effects:effects.value}));label.append(effects);controls.append(group);
 const drawer=make('dialog','sky-drawer'),gear=make('button','sky-gear'),close=make('button'),heading=make('h2');
 const lang=doc.documentElement.lang;
 heading.textContent=({ko:'화면 설정',ja:'表示設定',en:'Display settings'})[lang];
 heading.id='sky-heading';drawer.setAttribute('aria-labelledby',heading.id);
 gear.type=close.type='button';gear.setAttribute('aria-label',heading.textContent);gear.setAttribute('aria-haspopup','dialog');
 const sliders=svg('svg',{viewBox:'0 0 24 24',width:22,height:22,fill:'none',stroke:'currentColor','stroke-width':1.6,'stroke-linecap':'round','aria-hidden':'true'});
 sliders.append(svg('path',{d:'M3 7h4m5 0h9M3 17h9m5 0h4'}),svg('circle',{cx:9.5,cy:7,r:2.5}),svg('circle',{cx:14.5,cy:17,r:2.5}));gear.append(sliders);
 close.textContent='×';close.setAttribute('aria-label',({ko:'닫기',ja:'閉じる',en:'Close'})[lang]);
 drawer.append(close,heading,label,status);doc.body.append(drawer);
 doc.querySelector('.menu-toggle').before(gear);
 gear.onclick=()=>drawer.showModal();close.onclick=()=>drawer.close();
 drawer.onclick=e=>{if(e.target===drawer&&e.clientX<drawer.getBoundingClientRect().left)drawer.close();};
 const center=make('span','ygg-center');center.textContent='ASTRA';center.setAttribute('aria-hidden','true');
 function activity(){section.dataset.yggRunning=String(painted&&visible&&!doc.hidden&&effectiveEffects(prefs.effects,motion.matches)==='full');}
 function paint(){section.dataset.yggView=prefs.viewMode;section.dataset.yggEffects=effectiveEffects(prefs.effects,motion.matches);for(const [mode,b] of buttons)b.setAttribute('aria-pressed',String(mode===prefs.viewMode));effects.value=prefs.effects;const h=prefs.viewMode==='tree'?HEART:{x:50,y:50};heart.setAttribute('transform',`translate(${h.x} ${h.y})`);for(const w of worlds)for(const p of paths.get(w.id))p.setAttribute('d',branchPath(w,prefs.viewMode,worlds.length));activity();}
 function save(next){prefs=normalize(next);status.textContent='';try{if(unsupported)throw Error('Unsupported version');win.localStorage.setItem(KEY,JSON.stringify(prefs));}catch{status.textContent=t('저장소를 사용할 수 없거나 저장에 실패했습니다.');}paint();}
 function describe(orb){const s=orb.querySelector('.ygg-orb-state');if(s)s.textContent=[orb.dataset.selected==='true'?t('선택한 세계'):'',orb.dataset.favorite==='true'?t('즐겨찾기'):''].filter(Boolean).join(' · ');}
 function resonance(){for(const [id,lines] of paths)for(const p of lines)p.dataset.active=String(section.dataset.active===id);heart.dataset.active=String(ids.includes(section.dataset.active));for(const orb of orbs)describe(orb);}
 function favorites(state=store.read().state){for(const orb of orbs){orb.dataset.favorite=String(state.favorites.includes(orb.dataset.realm));describe(orb);}}
 for(const orb of orbs){const mark=make('span','ygg-favorite');mark.textContent='★';mark.setAttribute('aria-hidden','true');const desc=make('span','sr-only ygg-orb-state');desc.id='ygg-state-'+orb.dataset.realm;orb.setAttribute('aria-describedby',desc.id);orb.append(mark,desc);}
 stage.prepend(overlay);stage.append(center);const slot=section.querySelector('.ygg-controls-slot');if(slot)slot.append(controls);else stage.before(controls);section.dataset.yggdrasil='true';
 new win.MutationObserver(resonance).observe(section,{attributes:true,attributeFilter:['data-active']});
 doc.addEventListener('astra:companion',e=>favorites(e.detail));
 win.addEventListener('storage',e=>{if(e.key===COMPANION_KEY||e.key===null)favorites();if(e.key===KEY||e.key===null){prefs=read();paint();}});
 doc.addEventListener('visibilitychange',activity);if(motion.addEventListener)motion.addEventListener('change',paint);else motion.addListener?.(paint);
 if('IntersectionObserver' in win)new win.IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);activity();}).observe(stage);
 paint();resonance();favorites();
 const firstImage=stage.querySelector('.tree-image');
 // Wait for the critical artwork, then allow animation only after a paint.
 const startMotion=()=>win.requestAnimationFrame(()=>win.requestAnimationFrame(()=>{painted=true;activity();}));
 if(firstImage?.decode)firstImage.decode().then(startMotion,startMotion);else startMotion();
}
