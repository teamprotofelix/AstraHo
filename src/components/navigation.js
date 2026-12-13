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
}
