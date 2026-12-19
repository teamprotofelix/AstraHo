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
export const RECORD_TYPES=Object.freeze(["WORLD","CHARACTER","ORGANIZATION","AFFILIATION","EVENT","RELATIONSHIP","REALM_RELATION","PORTAL","EXPEDITION","GROWTH","LORE","TECHNOLOGY","LOCATION","DOCUMENT","SOURCE","CONTINUITY"]);
export const RECORD_STATES=Object.freeze(['CURRENT','SUPERSEDED','DISPUTED','UNCONFIRMED','ARCHIVED']);
export const TIME_DOMAINS=Object.freeze(['WORLD_TIME','REAL_TIME','NARRATIVE_ORDER','UNKNOWN']);
export function chronologyGroups(catalog){
 const groups=new Map();
 for(const r of catalog.records){if(!r.chronology&&!['EVENT','GROWTH','EXPEDITION'].includes(r.recordType))continue;
  const c=r.chronology??{timeDomain:'UNKNOWN'},domain=c.timeDomain,continuity=domain==='REAL_TIME'?'':r.continuityId??'',calendar=c.calendarId??'',key=JSON.stringify([domain,continuity,calendar]);
  if(!groups.has(key))groups.set(key,{domain,continuity,calendar,records:[]});groups.get(key).records.push(r);
 }
 return [...groups.values()].sort((a,b)=>TIME_DOMAINS.indexOf(a.domain)-TIME_DOMAINS.indexOf(b.domain)||cmp(a.continuity,b.continuity)||cmp(a.calendar,b.calendar)).map(g=>({...g,records:g.records.sort((a,b)=>g.domain==='REAL_TIME'?cmp(a.chronology?.start??'9999',b.chronology?.start??'9999')||cmp(a.id,b.id):g.domain==='NARRATIVE_ORDER'?(a.chronology?.sequence??Infinity)-(b.chronology?.sequence??Infinity)||cmp(a.id,b.id):cmp(a.id,b.id))}));
}
export function deriveCatalog({worlds,atlas,family,dictionaries,approved={sources:[],records:[],editions:[],conflicts:[]}}){
 require(Array.isArray(worlds),'missing world catalog');
 const records=new Map(),sources=new Map(),sourceKeys=new Map(),sourceMap=new Map(),edges=new Map();
 const add=r=>{require(!records.has(r.id),'duplicate record '+r.id);require(RECORD_TYPES.includes(r.recordType)&&CANON.has(r.canonClass),'invalid record classification');require(!r.publicationStatus||r.publicationStatus==='PUBLIC','non-public record');require(!r.recordStatus||RECORD_STATES.includes(r.recordStatus),'invalid record state');localized(r.localizedTitle);require(nonempty(r.edition),'missing edition');require(r.sourceRefs.length>0,'missing source');records.set(r.id,{publicationStatus:'PUBLIC',recordStatus:'CURRENT',...r});};
 const link=(from,to,type,sourceRefs)=>{const key=JSON.stringify([from,to,type]);require(from!==to,'self edge');if(!edges.has(key))edges.set(key,{from,to,type,sourceRefs:[...new Set(sourceRefs)].sort(cmp)});else edges.get(key).sourceRefs=[...new Set([...edges.get(key).sourceRefs,...sourceRefs])].sort(cmp);};
 for(const [ns,raw] of [['atlas',atlas],['family',family],['approved',approved]])for(const s of collection(raw,'sources')){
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
 // Only explicit source references are projected.
 const endpoint=(ids,type,continuity)=>{require(Array.isArray(ids),'missing endpoints');for(const x of ids){const r=records.get(x);require(r&&(!type||r.recordType===type)&&(!continuity||r.continuityId===continuity),'invalid endpoint '+x);}return ids;};
 const names=ids=>Object.fromEntries(LANGS.map(l=>[l,ids.map(x=>records.get(x).localizedTitle[l]).join(' · ')]));
 const project=(ns,kind,r,fields)=>{const rr=refs(ns,r),record={id:kind.toLowerCase()+':'+r.id,recordType:kind,entityRef:{system:ns,id:r.id},aliases:[],canonClass:r.canonClass??'UNKNOWN',...(r.continuityId?{continuityId:r.continuityId}:{}),sourceRefs:rr,edition:r.edition??sources.get(rr[0]).edition,...fields};add(record);return record;};
 const bind=(r,ids,kind)=>{for(const x of ids)link(r.id,x,kind,r.sourceRefs);};
 for(const r of collection(atlas,'portals')){const ends=endpoint(['realm:'+r.from,'realm:'+r.to],'WORLD');const v=project('atlas','PORTAL',r,{localizedTitle:names(ends),localizedSummary:localized(r.conditions),relatedRecordRefs:ends,worldRefs:ends,direction:r.direction,tags:[r.type,r.access]});bind(v,ends,'PORTAL_ENDPOINT');}
 for(const r of collection(atlas,'expeditions')){const ends=endpoint(['realm:'+r.originRealmId,'realm:'+r.destinationRealmId],'WORLD');const v=project('atlas','EXPEDITION',r,{localizedTitle:localized(r.title),localizedSummary:localized(r.localizedSummary),worldRefs:ends,eventType:'EXPEDITION',tags:[r.status],chronology:{timeDomain:'UNKNOWN',...(r.date?{localizedLabel:same(r.date)}:{})}});bind(v,ends,'EXPEDITION_ENDPOINT');}
 for(const r of collection(family,'organizations')){require(Array.isArray(r.worldRefs),'missing organization worldRefs');const worlds=endpoint(r.worldRefs.map(x=>'realm:'+x),'WORLD',r.continuityId);endpoint(['continuity:'+r.continuityId],'CONTINUITY',r.continuityId);const v=project('family','ORGANIZATION',r,{localizedTitle:localized(r.localizedName),worldRefs:worlds});bind(v,worlds,'WORLD_REF');}
 for(const r of collection(family,'affiliations')){const chars=endpoint(['character:'+r.characterId],'CHARACTER',r.continuityId),orgs=endpoint(['organization:'+r.organizationId],'ORGANIZATION',r.continuityId);const v=project('family','AFFILIATION',r,{canonClass:records.get(chars[0]).canonClass,localizedTitle:localized(r.localizedRole),localizedSummary:localized(r.localizedDuties),localizedContent:localized(r.localizedRank),characterRefs:chars,organizationRefs:orgs,tags:[r.status],chronology:{timeDomain:'UNKNOWN',...(r.validFrom||r.validTo?{localizedLabel:same([r.validFrom,r.validTo].filter(Boolean).join(' – '))}:{})}});bind(v,[...chars,...orgs],'AFFILIATION_REF');}
 for(const r of collection(family,'relationships')){const chars=endpoint(['character:'+r.fromCharacterId,'character:'+r.toCharacterId],'CHARACTER',r.continuityId);const v=project('family','RELATIONSHIP',r,{localizedTitle:names(chars),localizedSummary:localized(r.localizedDescription),characterRefs:chars,direction:r.direction,tags:[r.relationshipType]});bind(v,chars,'RELATION_ENDPOINT');}
 for(const r of collection(family,'growthEvents')){const chars=endpoint(r.characterRefs.map(x=>'character:'+x),'CHARACTER',r.continuityId),worlds=endpoint(r.worldRefs.map(x=>'realm:'+x),'WORLD',r.continuityId),orgs=endpoint(r.organizationRefs.map(x=>'organization:'+x),'ORGANIZATION',r.continuityId);
  const c=r.chronology,domain={REAL_DATE:'REAL_TIME',PUBLICATION_DATE:'REAL_TIME',STORY_ORDER:'NARRATIVE_ORDER',CONTINUITY_TIME:'WORLD_TIME',UNKNOWN:'UNKNOWN'}[c.kind];require(domain,'invalid source chronology');
  const chronology={timeDomain:domain,...(domain==='REAL_TIME'&&c.date?{start:c.date}:{}),...(domain==='NARRATIVE_ORDER'&&Number.isInteger(c.order)?{sequence:c.order}:{}),...(c.label?{localizedLabel:same(c.label)}:{})};
  const v=project('family','GROWTH',r,{localizedTitle:localized(r.localizedTitle),localizedSummary:localized(r.localizedSummary),characterRefs:chars,worldRefs:worlds,organizationRefs:orgs,eventType:r.eventType,chronology});bind(v,[...chars,...worlds,...orgs],'EVENT_REF');
 }
 require(approved&&Object.keys(approved).sort().join(',')==='conflicts,editions,records,sources','invalid approved public collections');
 for(const r of collection(approved,'records')){require(['EVENT','LORE','TECHNOLOGY','LOCATION','DOCUMENT'].includes(r.recordType),'unsupported approved type');require(r.id===r.entityRef?.id&&r.entityRef.system==='approved','invalid approved identity');require(Array.isArray(r.sourceRefs)&&r.sourceRefs.every(x=>sources.has(x)),'unknown approved source');const allowed=new Set(['id','recordType','entityRef','localizedTitle','localizedSummary','localizedContent','aliases','tags','worldRefs','characterRefs','organizationRefs','relatedRecordRefs','continuityId','canonClass','chronology','sourceRefs','edition','publicationStatus','recordStatus','eventType','url']);require(Object.keys(r).every(k=>allowed.has(k)),'unknown approved record field');add({...r,id:r.recordType.toLowerCase()+':'+r.id});}
 for(const s of sources.values())add({id:s.id,recordType:'SOURCE',entityRef:{system:'provenance',id:s.id},localizedTitle:same(s.title),aliases:[],canonClass:'UNKNOWN',sourceRefs:[s.id],edition:s.edition,url:s.url});
 const editions=collection(approved,'editions').map(e=>{require(Object.keys(e).every(k=>['id','recordId','edition','recordStatus','localizedSummary','sourceRefs','publicationStatus'].includes(k)),'unknown edition field');const r=records.get(e.recordId);require(r&&nonempty(e.edition)&&e.edition!==r.edition&&['SUPERSEDED','ARCHIVED','DISPUTED'].includes(e.recordStatus),'invalid historical edition');require(Array.isArray(e.sourceRefs)&&e.sourceRefs.length&&e.sourceRefs.every(x=>sources.has(x)),'unknown edition source');localized(e.localizedSummary);return e;}).sort((a,b)=>cmp(a.id,b.id));
 require(new Set(editions.map(e=>JSON.stringify([e.recordId,e.edition]))).size===editions.length,'duplicate record edition');
 const conflicts=collection(approved,'conflicts').map(c=>{require(Object.keys(c).every(k=>['id','recordRefs','sourceRefs','status','localizedSummary','publicationStatus'].includes(k)),'unknown conflict field');require(Array.isArray(c.recordRefs)&&new Set(c.recordRefs).size>=2&&c.recordRefs.every(x=>records.has(x)),'invalid conflict records');require(Array.isArray(c.sourceRefs)&&c.sourceRefs.length&&c.sourceRefs.every(x=>sources.has(x)),'unknown conflict source');require(['OPEN','RESOLVED','UNCONFIRMED'].includes(c.status),'invalid conflict status');localized(c.localizedSummary);return c;}).sort((a,b)=>cmp(a.id,b.id));
 for(const r of records.values()){
  require(r.sourceRefs.every(x=>sources.has(x)),'unknown source');
  if(r.url){const u=new URL(r.url);require(u.protocol==='https:'&&!u.username&&!u.password,'unsafe record URL');}
  if(r.chronology){const c=r.chronology;require(TIME_DOMAINS.includes(c.timeDomain),'invalid time domain');require(!c.start||c.timeDomain==='REAL_TIME'&&/^\d{4}-\d{2}-\d{2}$/.test(c.start),'invalid real date');require(c.sequence===undefined||c.timeDomain==='NARRATIVE_ORDER'&&Number.isSafeInteger(c.sequence)&&c.sequence>=0,'invalid narrative order');}
  for(const [key,type] of [['worldRefs','WORLD'],['characterRefs','CHARACTER'],['organizationRefs','ORGANIZATION'],['relatedRecordRefs',null]]){const ids=r[key]??[];endpoint(ids,type);if(r.entityRef.system==='approved')bind(r,ids,'EXPLICIT_REF');}
 }
 for(const r of records.values())if(r.recordType!=='SOURCE')for(const s of r.sourceRefs)link(r.id,s,'SOURCE_REF',[s]);
 for(const e of edges.values())require(records.has(e.from)&&records.has(e.to)&&e.sourceRefs.every(s=>sources.has(s)),'invalid graph edge');
 return {schemaVersion:1,records:[...records.values()].sort((a,b)=>cmp(a.id,b.id)),sources:[...sources.values()].sort((a,b)=>cmp(a.id,b.id)),relations:[...edges.values()].sort((a,b)=>cmp(JSON.stringify([a.from,a.to,a.type]),JSON.stringify([b.from,b.to,b.type]))),editions,conflicts};
}
