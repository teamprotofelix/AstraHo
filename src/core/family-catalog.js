export const normalize=value=>String(value??'').normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ');
export function filterCharacters(data,f={}){
 const q=normalize(f.query),aff=new Map(),orgs=new Map(data.organizations.map(o=>[o.id,o]));
 for(const a of data.affiliations){if(!aff.has(a.characterId))aff.set(a.characterId,[]);aff.get(a.characterId).push(a);}
 return data.characters.filter(c=>{
 const a=aff.get(c.id)??[];
 const text=[c.name,...c.aliases,...Object.values(c.localizedName),...c.specialties.flatMap(Object.values),...a.flatMap(x=>[...Object.values(x.localizedRank),...Object.values(x.localizedRole)]),...a.flatMap(x=>Object.values(orgs.get(x.organizationId)?.localizedName??{}))];
 return (!q||normalize(text.join(' ')).includes(q))&&(!f.world||c.worldRefs.includes(f.world))&&(!f.canon||c.canonClass===f.canon)&&(!f.continuity||c.continuityId===f.continuity)&&(!f.organization||a.some(x=>x.organizationId===f.organization))&&(!f.activity||c.activityStatus===f.activity)&&(!f.favoritesOnly||(f.favorites??[]).includes(c.id));
 });
}
export function visibleRelationships(data,visible,type=''){
 const ids=new Set(visible.map(x=>x.id));return data.relationships.filter(r=>ids.has(r.fromCharacterId)&&ids.has(r.toCharacterId)&&(!type||r.relationshipType===type));
}
export const emptyFilters=()=>({query:'',world:'',canon:'',continuity:'',organization:'',activity:'',type:'',favoritesOnly:false});
export function readFamilyState(raw,ids){
 const defaults=()=>({version:1,favorites:[],mode:'archive',selected:null,filters:emptyFilters()});
 try{const s=JSON.parse(raw);if(s?.version!==1)throw Error('version');const filters=emptyFilters();
 for(const k of Object.keys(filters)){if(k==='favoritesOnly')filters[k]=s.filters?.[k]===true;else if(typeof s.filters?.[k]==='string')filters[k]=s.filters[k].slice(0,k==='query'?200:100);}
 return {version:1,favorites:[...new Set(Array.isArray(s.favorites)?s.favorites.filter(x=>ids.has(x)):[])],mode:['archive','bonds','organization','growth'].includes(s.mode)?s.mode:'archive',selected:ids.has(s.selected)?s.selected:null,filters};}catch{return defaults();}
}
