import {createPreview} from './world-preview.js';
const initialized=new WeakSet();
export function initWorldTree(doc,worlds,t=x=>x) {
 if(initialized.has(doc)) return;
 const preview=createPreview(doc,worlds,t);
 if(!preview) return;
 initialized.add(doc);
 const all=[...doc.querySelectorAll('.orb[data-realm], .gate-index a[data-realm]')];
 for(const link of all) {
  for(const event of ['pointerenter','focus','pointerdown']) link.addEventListener(event,()=>preview.activate(link));
  if(link.classList.contains('orb'))link.addEventListener('click',e=>{if(e.pointerType==='touch'&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();preview.activate(link);}});
  link.addEventListener('blur',()=>{if(!all.includes(doc.activeElement))preview.reset();});
 }
 doc.querySelector('.tree-stage')?.addEventListener('pointerleave',preview.reset);
}
