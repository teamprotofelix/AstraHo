export function initNavigation(doc,win){
 const nav=doc.getElementById('celestial-nav'),button=doc.querySelector('.menu-toggle'),mq=win.matchMedia('(max-width:1199px)');
 if(!nav||!button)return;
 function set(open){const hadFocus=nav.contains(doc.activeElement);button.hidden=!mq.matches;nav.hidden=mq.matches&&!open;button.setAttribute('aria-expanded',String(mq.matches&&open));if(nav.hidden&&hadFocus)button.focus();}
 set(false);delete doc.documentElement.dataset.navPending;mq.addEventListener('change',()=>set(false));
 const header=doc.querySelector('.site-header');
 if(header&&'ResizeObserver' in win){new win.ResizeObserver(()=>{doc.documentElement.style.setProperty('--header-height-actual',Math.ceil(header.getBoundingClientRect().height)+'px');}).observe(header);}
 button.addEventListener('click',()=>set(nav.hidden));
 doc.addEventListener('keydown',e=>{if(e.key==='Escape'&&mq.matches&&!nav.hidden){set(false);button.focus();}});
 const anchors=[...nav.querySelectorAll('a[href^="#"]')];
 function active(id){for(const a of anchors){if(a.hash==='#'+id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');}}
 for(const a of anchors)a.addEventListener('click',()=>{active(a.hash.slice(1));if(mq.matches){set(false);button.focus();}});
 active(win.location.hash.slice(1)||'top');
 if('IntersectionObserver' in win){const observer=new win.IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting)active(e.target.id);},{rootMargin:'-20% 0px -55% 0px'});for(const id of ['tree','world-atlas','worlds','family-of-stars','akashic-intelligence','my-universe','about']){const el=doc.getElementById(id);if(el)observer.observe(el);}win.addEventListener('scroll',()=>{if(win.scrollY<40)active('top');},{passive:true});}
 for(const a of nav.querySelectorAll('[data-language]'))a.addEventListener('click',()=>{const url=new URL(a.href);const id=doc.querySelector('.tree-section')?.dataset.active;if(id)url.searchParams.set('world',id);else url.searchParams.delete('world');url.hash=win.location.hash;a.href=url.href;});
 initDisplaySettings(doc,nav,button,mq,set);
}

function initDisplaySettings(doc,nav,button,mq,set){
 const make=(tag,cls)=>{const el=doc.createElement(tag);if(cls)el.className=cls;return el;};
 const svg=(tag,attrs)=>{const el=doc.createElementNS('http://www.w3.org/2000/svg',tag);for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);return el;};
 const drawer=make('dialog','sky-drawer'),gear=make('button','sky-gear'),close=make('button'),heading=make('h2');
 const lang=doc.documentElement.lang;
 heading.textContent=({ko:'화면 설정',ja:'表示設定',en:'Display settings'})[lang];
 heading.id='sky-heading';drawer.setAttribute('aria-labelledby',heading.id);
 gear.type=close.type='button';gear.setAttribute('aria-label',heading.textContent);
 const sliders=svg('svg',{viewBox:'0 0 24 24',width:22,height:22,fill:'none',stroke:'currentColor','stroke-width':1.6,'stroke-linecap':'round','aria-hidden':'true'});
 sliders.append(svg('path',{d:'M3 7h4m5 0h9M3 17h9m5 0h4'}),svg('circle',{cx:9.5,cy:7,r:2.5}),svg('circle',{cx:14.5,cy:17,r:2.5}));gear.append(sliders);
 close.textContent='×';close.setAttribute('aria-label',({ko:'닫기',ja:'閉じる',en:'Close'})[lang]);
 const settings=nav.querySelector('.settings');
 const effectsSlot=make('div');
 effectsSlot.id='effects-slot';
 settings.querySelector('.theme-control').after(effectsSlot);
 drawer.id='display-settings';
 drawer.append(close,heading,settings);
 doc.body.append(drawer);
 const shortcut=make('button','settings-shortcut');
 shortcut.type='button';
 shortcut.textContent=heading.textContent;
 nav.append(shortcut);
 for(const trigger of [gear,shortcut]){
  trigger.setAttribute('aria-controls',drawer.id);
  trigger.setAttribute('aria-haspopup','dialog');
  trigger.onclick=()=>{
   if(mq.matches&&!nav.hidden)set(false);
   gear.focus({preventScroll:true});
   drawer.showModal();
  };
 }
 gear.title=heading.textContent;
 function placeGear(){
  if(mq.matches)button.before(gear);
  else nav.after(gear);
 }
 placeGear();
 mq.addEventListener('change',placeGear);
 close.onclick=()=>drawer.close();
 drawer.onclick=e=>{if(e.target===drawer&&e.clientX<drawer.getBoundingClientRect().left)drawer.close();};
}
