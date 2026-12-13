// Deterministic multilingual search; scores measure relevance, not truth.
export const normalize=value=>String(value??'').normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ');
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const langs=['ko','en','ja'];
export function createIndex(catalog,lang){
 if(!langs.includes(lang))throw Error('Invalid language');
 const sourceMap=new Map(catalog.sources.map(s=>[s.id,s.title]));
 const rows=catalog.records.map(r=>{
  const fields={title:[r.localizedTitle[lang],...Object.values(r.localizedTitle)],alias:r.aliases??[],summary:Object.values(r.localizedSummary??{}),tag:r.tags??[],source:r.sourceRefs.map(s=>sourceMap.get(s)),meta:[r.recordType,r.canonClass,r.continuityId,r.id]};
  return {id:r.id,fields:Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,[...new Set(v.filter(Boolean).map(normalize))].sort(cmp)]))};
 });
 return {schemaVersion:1,lang,rows};
}
const weights={title:100,alias:90,tag:25,summary:12,source:10,meta:8};
function score(row,query){
 let total=0;const reasons=new Set();
 for(const term of query.split(' ')){
  let best=0,reason;
  for(const [field,values] of Object.entries(row.fields))for(const value of values){
   const n=value===term?weights[field]*4:value.startsWith(term)?weights[field]*2:value.includes(term)?weights[field]:0;
   if(n>best){best=n;reason=field;}
  }
  if(!best)return null;
  total+=best;reasons.add(reason);
 }
 for(const field of ['title','alias'])if(row.fields[field].includes(query)){total+=weights[field]*8;reasons.add(field);}
 return {score:total,reasons:[...reasons].sort(cmp)};
}
export function search(catalog,index,{query='',type='',canon='',continuity='',source='',world='',character='',organization='',state='',event='',tag='',sort='relevance',favorites=null,limit=50,offset=0}={}){
 const q=normalize(String(query).slice(0,200)),byId=new Map(catalog.records.map(r=>[r.id,r]));
 if(index.schemaVersion!==catalog.schemaVersion||index.rows.length!==byId.size||new Set(index.rows.map(r=>r.id)).size!==byId.size||index.rows.some(r=>!byId.has(r.id)))throw Error('Index/catalog mismatch');
 const matched=[];
 for(const row of index.rows){const r=byId.get(row.id);if((type&&r.recordType!==type)||(canon&&r.canonClass!==canon)||(continuity&&r.continuityId!==continuity)||(source&&!r.sourceRefs.includes(source))||(favorites&&!favorites.includes(r.id))||(world&&r.id!==world&&!(r.worldRefs??[]).includes(world)&&!catalog.relations?.some(e=>(e.from===world&&e.to===r.id)||(e.to===world&&e.from===r.id)))||(character&&r.id!==character&&!(r.characterRefs??[]).includes(character))||(organization&&r.id!==organization&&!(r.organizationRefs??[]).includes(organization))||(state&&r.recordStatus!==state)||(event&&r.eventType!==event)||(tag&&!(r.tags??[]).includes(tag)))continue;
  const result=q?score(row,q):{score:0,reasons:[]};if(result)matched.push({record:r,...result});
 }
 matched.sort((a,b)=>sort==='title'?cmp(normalize(a.record.localizedTitle[index.lang]),normalize(b.record.localizedTitle[index.lang]))||cmp(a.record.id,b.record.id):sort==='real-time'?cmp(a.record.chronology?.timeDomain==='REAL_TIME'?a.record.chronology.start??'9999':'9999',b.record.chronology?.timeDomain==='REAL_TIME'?b.record.chronology.start??'9999':'9999')||cmp(a.record.id,b.record.id):b.score-a.score||cmp(a.record.id,b.record.id));
 const start=Number.isSafeInteger(offset)&&offset>=0?offset:0,n=Number.isSafeInteger(limit)?Math.max(1,Math.min(100,limit)):50;
 return {total:matched.length,results:matched.slice(start,start+n)};
}
