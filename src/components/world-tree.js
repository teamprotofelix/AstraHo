import {createPreview} from './world-preview.js';
const initialized=new WeakSet();
export function initWorldTree(doc,worlds,t=x=>x) {
 if(initialized.has(doc)) return;
 const preview=createPreview(doc,worlds,t);
 if(!preview) return;
 initialized.add(doc);
 const all=[...doc.querySelectorAll('.orb[data-realm], .gate-index a[data-realm]')];
 for(const link of all) {
  // Layout/scroll can fire trusted pointerenter without user motion. Do not
  // let that overwrite keyboard focus or a selection during mode switches.
  link.addEventListener('pointerenter',e=>{if(!e.isTrusted)preview.activate(link);});
  link.addEventListener('pointermove',e=>{if(e.pointerType!=='touch'&&doc.querySelector('.tree-section')?.dataset.active!==link.dataset.realm)preview.activate(link);});
  for(const event of ['focus','pointerdown'])link.addEventListener(event,()=>preview.activate(link));
  if(link.classList.contains('orb')){
   let touch=false;
   link.addEventListener('pointerdown',e=>{touch=e.pointerType==='touch';});
   link.addEventListener('pointercancel',()=>{touch=false;});
   link.addEventListener('click',e=>{
    const isTouch=e.pointerType==='touch'||(e.detail>0&&touch);
    touch=false;
    if(isTouch&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();preview.activate(link);}
   });
  }
  link.addEventListener('blur',()=>{if(!all.includes(doc.activeElement))preview.reset();});
 }
 doc.querySelector('.tree-stage')?.addEventListener('pointerleave',preview.reset);
}
