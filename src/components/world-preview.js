export function createPreview(doc, worlds, t=x=>x) {
 const section=doc.querySelector('.tree-section');
 const category=doc.getElementById('realm-category'), title=doc.getElementById('realm-title'), desc=doc.getElementById('realm-description'), visit=doc.getElementById('realm-visit');
 if(!section || !category || !title || !desc || !visit) return null;
 const backup=doc.getElementById('serena-backup')?.cloneNode(true);
 backup?.removeAttribute('id');
 const catalog=new Map(worlds.map(w=>[w.id,w]));
 const number=n=>String(n).padStart(2,'0');
 return {
  activate(link) {
   const w=catalog.get(link.dataset.realm);
   if(!w) return;
   category.textContent=number(w.order)+' / '+number(worlds.length)+' · '+w.category;
   title.textContent=w.name+' · '+w.localizedName;
   desc.textContent=w.previewDescription;
   visit.textContent=({ko:'입장 ↗',ja:'訪れる ↗',en:'Visit ↗'})[doc.documentElement.lang]??t('이 세계로 떠나기 ↗');
   const thumbnail=doc.createElement('img');thumbnail.alt='';thumbnail.src=new URL('../../'+w.portalImage,import.meta.url).href;visit.prepend(thumbnail);
   visit.setAttribute('aria-description',w.cardLabel);
   visit.href=w.url; visit.target='_blank'; visit.rel='noopener noreferrer';
   if(backup){
    if(w.id==='serena') visit.after(backup);
    else backup.remove();
   }
   section.dataset.active=w.id;
   for(const gate of section.querySelectorAll('.world-gate'))gate.dataset.selected=String(gate.dataset.realm===w.id);
   const crest=section.querySelector('.portal-detail__crest');
   if(crest){const img=crest.querySelector('img')??doc.createElement('img');img.alt='';img.width=192;img.height=192;img.src=new URL('../../'+w.orbImage.replace(/\.webp$/,'-mobile.webp'),import.meta.url).href;crest.replaceChildren(img);}
   for(const orb of section.querySelectorAll('.orb'))orb.dataset.selected=String(orb.dataset.realm===w.id);
  },
  reset(){ /* Keep the last preview available until another world is chosen. */ }
 };
}
