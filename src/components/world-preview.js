export function createPreview(doc, worlds, t=x=>x) {
 const section=doc.querySelector('.tree-section');
 const category=doc.getElementById('realm-category'), title=doc.getElementById('realm-title'), desc=doc.getElementById('realm-description'), visit=doc.getElementById('realm-visit');
 if(!section || !category || !title || !desc || !visit) return null;
 const catalog=new Map(worlds.map(w=>[w.id,w]));
 const number=n=>String(n).padStart(2,'0');
 return {
  activate(link) {
   const w=catalog.get(link.dataset.realm);
   if(!w) return;
   category.textContent=number(w.order)+' / '+number(worlds.length)+' · '+w.category;
   title.textContent=w.name+' · '+w.localizedName;
   desc.textContent=w.previewDescription;
   visit.textContent=t('이 세계로 떠나기 ↗');
   visit.setAttribute('aria-label',w.cardLabel);
   visit.href=w.url; visit.target='_blank'; visit.rel='noopener noreferrer';
   section.dataset.active=w.id;
   for(const orb of section.querySelectorAll('.orb'))orb.dataset.selected=String(orb.dataset.realm===w.id);
  },
  reset(){ /* Keep the last preview available until another world is chosen. */ }
 };
}
