export const normalize=value=>String(value??'').normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ');
export function filterCharacters(data,f={}){
 const q=normalize(f.query);
 return data.characters.filter(c=>{
 const a=data.affiliations.filter(x=>x.characterId===c.id);
 const text=[c.name,...c.aliases,...Object.values(c.localizedName),...c.specialties.flatMap(Object.values),...a.flatMap(x=>[...Object.values(x.localizedRank),...Object.values(x.localizedRole)]),...data.organizations.filter(o=>a.some(x=>x.organizationId===o.id)).flatMap(o=>Object.values(o.localizedName))];
 return (!q||normalize(text.join(' ')).includes(q))&&(!f.world||c.worldRefs.includes(f.world))&&(!f.canon||c.canonClass===f.canon)&&(!f.continuity||c.continuityId===f.continuity)&&(!f.organization||a.some(x=>x.organizationId===f.organization))&&(!f.activity||c.activityStatus===f.activity)&&(!f.favoritesOnly||(f.favorites??[]).includes(c.id));
 });
}
export function visibleRelationships(data,visible,type=''){
 const ids=new Set(visible.map(x=>x.id));return data.relationships.filter(r=>ids.has(r.fromCharacterId)&&ids.has(r.toCharacterId)&&(!type||r.relationshipType===type));
}
export function readFamilyState(raw,ids){
 try{const s=JSON.parse(raw);if(s?.version!==1)throw Error('version');return {version:1,favorites:[...new Set(Array.isArray(s.favorites)?s.favorites.filter(x=>ids.has(x)):[])],mode:['archive','bonds','organization','growth'].includes(s.mode)?s.mode:'archive',selected:ids.has(s.selected)?s.selected:null};}catch{return {version:1,favorites:[],mode:'archive',selected:null};}
}
