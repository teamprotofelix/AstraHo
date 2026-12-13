// Public-only derived catalog. The source catalogs remain authoritative.
const LANGS=['ko','en','ja'];
const CANON=new Set(['CANON','WORLD','BRANCH','SIMULATION','UNKNOWN']);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const fail=message=>{throw new Error('Akashic: '+message);};
const require=(ok,message)=>{if(!ok)fail(message);};
const nonempty=x=>typeof x==='string'&&x.trim().length>0;
const localized=x=>{require(LANGS.every(l=>nonempty(x?.[l])),'missing translation');return Object.fromEntries(LANGS.map(l=>[l,x[l]]));};
const same=x=>localized(Object.fromEntries(LANGS.map(l=>[l,x])));
const id=x=>{require(typeof x==='string'&&/^[a-z0-9][a-z0-9-]*$/.test(x),'invalid source ID');return x;};
const pub=x=>require(x?.publicationStatus==='PUBLIC','non-public input');
const collection=(x,key)=>{require(Array.isArray(x?.[key]),'missing collection '+key);const seen=new Set();for(const row of x[key]){pub(row);id(row.id);require(!seen.has(row.id),'duplicate '+key);seen.add(row.id);}return x[key];};
export function deriveCatalog({worlds,atlas,family,dictionaries}){
 require(Array.isArray(worlds),'missing world catalog');
 // Unsupported future types fail closed rather than being silently omitted.
 for(const k of ['portals','expeditions'])require(collection(atlas,k).length===0,'unsupported populated Atlas '+k);
 for(const k of ['organizations','affiliations','relationships','growthEvents'])require(collection(family,k).length===0,'unsupported populated Family '+k);
 const records=new Map(),sources=new Map(),sourceKeys=new Map(),sourceMap=new Map(),edges=new Map();
 const add=r=>{require(!records.has(r.id),'duplicate record '+r.id);require(CANON.has(r.canonClass),'invalid canon class');require(r.sourceRefs.length>0,'missing source');records.set(r.id,{publicationStatus:'PUBLIC',recordStatus:'CURRENT',...r});};
 const link=(from,to,type,sourceRefs)=>{const key=JSON.stringify([from,to,type]);require(from!==to,'self edge');if(!edges.has(key))edges.set(key,{from,to,type,sourceRefs:[...new Set(sourceRefs)].sort(cmp)});else edges.get(key).sourceRefs=[...new Set([...edges.get(key).sourceRefs,...sourceRefs])].sort(cmp);};
 for(const [ns,raw] of [['atlas',atlas],['family',family]])for(const s of collection(raw,'sources')){
  require(nonempty(s.title)&&nonempty(s.edition)&&nonempty(s.url),'incomplete source');
  const u=new URL(s.url);require(u.protocol==='https:'&&!u.username&&!u.password,'unsafe source URL');
  const key=JSON.stringify([s.url,s.edition]);let sid=sourceKeys.get(key);
  if(!sid){sid='source:'+ns+':'+s.id;sourceKeys.set(key,sid);sources.set(sid,{id:sid,title:s.title,url:s.url,edition:s.edition,publicationStatus:'PUBLIC'});}
  else require(sources.get(sid).title===s.title,'conflicting source metadata');
  sourceMap.set(ns+':'+s.id,sid);
 }
 const refs=(ns,r)=>{require(Array.isArray(r.sourceRefs)&&r.sourceRefs.length>0,'missing source references');return [...new Set(r.sourceRefs.map(x=>{const s=sourceMap.get(ns+':'+x);require(s,'unknown source '+x);return s;}))].sort(cmp);};
 const realms=collection(atlas,'realms'), official=new Map();
 const worldTranslation=s=>localized({ko:s,en:dictionaries.en?.[s],ja:dictionaries.ja?.[s]});
 for(const w of worlds){id(w.id);require(!official.has(w.id),'duplicate world');const realm=realms.filter(x=>x.worldRef===w.id&&x.entityType==='OFFICIAL_LINK');require(realm.length===1,'unverified official world '+w.id);
  const u=new URL(w.url);require(u.protocol==='https:'&&!u.username&&!u.password,'unsafe world URL');
  const r=realm[0];const record={id:'world:'+w.id,recordType:'WORLD',entityRef:{system:'worlds',id:w.id},localizedTitle:same(w.name),localizedSummary:worldTranslation(w.description),aliases:Object.values(worldTranslation(w.localizedName)),canonClass:r.canonClass,continuityId:r.continuityId,sourceRefs:refs('atlas',r),edition:sources.get(refs('atlas',r)[0]).edition,url:w.url};add(record);official.set(w.id,record);
 }
 for(const r of realms){const rr=refs('atlas',r),w=r.worldRef?official.get(r.worldRef):null;require(!r.worldRef||w,'unknown world reference');
  const record={id:'realm:'+r.id,recordType:'WORLD',entityRef:{system:'atlas',id:r.id},localizedTitle:w?w.localizedTitle:localized(r.localizedName),localizedSummary:w?w.localizedSummary:localized(r.localizedSummary),aliases:w?w.aliases:[],canonClass:r.canonClass,continuityId:r.continuityId,sourceRefs:rr,edition:sources.get(rr[0]).edition};add(record);
  if(w)link(record.id,w.id,'OFFICIAL_WORLD_REF',rr);
 }
 for(const a of collection(atlas,'relations')){
  const rr=refs('atlas',a),from='realm:'+a.from,to='realm:'+a.to;
  require(records.has(from)&&records.has(to),'missing Atlas endpoint');
  const record={id:'realm-relation:'+a.id,recordType:'REALM_RELATION',entityRef:{system:'atlas',id:a.id},localizedTitle:localized(Object.fromEntries(LANGS.map(l=>[l,records.get(from).localizedTitle[l]+' → '+records.get(to).localizedTitle[l]]))),localizedSummary:same(a.relationType),aliases:[],canonClass:a.canonClass,sourceRefs:rr,edition:sources.get(rr[0]).edition,relatedRecordRefs:[from,to],direction:a.direction};add(record);link(from,to,a.relationType,rr);link(record.id,from,'RELATION_ENDPOINT',rr);link(record.id,to,'RELATION_ENDPOINT',rr);
 }
 for(const c of collection(family,'continuities')){const rr=refs('family',c);add({id:'continuity:'+c.id,recordType:'CONTINUITY',entityRef:{system:'family',id:c.id},localizedTitle:localized(c.localizedName),aliases:[],canonClass:c.canonClass,continuityId:c.id,sourceRefs:rr,edition:sources.get(rr[0]).edition});}
 for(const c of collection(family,'characters')){
  const rr=refs('family',c),continuity='continuity:'+c.continuityId;require(records.has(continuity)&&records.get(continuity).canonClass===c.canonClass,'invalid character continuity');
  require(Array.isArray(c.aliases)&&c.aliases.every(nonempty),'invalid aliases');
  const worldRefs=c.worldRefs.map(x=>'realm:'+x);require(worldRefs.every(x=>records.has(x)&&records.get(x).continuityId===c.continuityId),'invalid character realm');
  const record={id:'character:'+c.id,recordType:'CHARACTER',entityRef:{system:'family',id:c.id},localizedTitle:localized(c.localizedName),localizedSummary:localized(c.localizedSummary),aliases:[...new Set([c.name,...c.aliases])],tags:c.specialties.flatMap(x=>Object.values(localized(x))),canonClass:c.canonClass,continuityId:c.continuityId,sourceRefs:rr,edition:c.edition,worldRefs};add(record);link(record.id,continuity,'CONTINUITY_REF',rr);for(const w of worldRefs)link(record.id,w,'WORLD_REF',rr);
 }
 for(const s of sources.values())add({id:s.id,recordType:'SOURCE',entityRef:{system:'provenance',id:s.id},localizedTitle:same(s.title),aliases:[],canonClass:'UNKNOWN',sourceRefs:[s.id],edition:s.edition,url:s.url});
 for(const r of records.values())if(r.recordType!=='SOURCE')for(const s of r.sourceRefs)link(r.id,s,'SOURCE_REF',[s]);
 for(const e of edges.values())require(records.has(e.from)&&records.has(e.to)&&e.sourceRefs.every(s=>sources.has(s)),'invalid graph edge');
 return {schemaVersion:1,records:[...records.values()].sort((a,b)=>cmp(a.id,b.id)),sources:[...sources.values()].sort((a,b)=>cmp(a.id,b.id)),relations:[...edges.values()].sort((a,b)=>cmp(JSON.stringify([a.from,a.to,a.type]),JSON.stringify([b.from,b.to,b.type]))),editions:[],conflicts:[]};
}
