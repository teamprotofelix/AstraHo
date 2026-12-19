import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {deriveCatalog,chronologyGroups,RECORD_TYPES} from '../../src/core/akashic-catalog.js';
import {createIndex,search} from '../../src/core/akashic-search.js';
const read=p=>JSON.parse(readFileSync(new URL('../../'+p,import.meta.url),'utf8'));
const input=()=>({worlds:read('data/worlds.json'),atlas:read('data/atlas/graph.json'),family:read('data/family/catalog.json'),dictionaries:Object.fromEntries(['ko','en','ja'].map(l=>[l,read('i18n/'+l+'.json')]))});
test('public-only derivation preserves namespace and simulation boundaries',()=>{
 const data=deriveCatalog(input()),ids=new Set(data.records.map(r=>r.id));
 assert.equal(data.records.length,ids.size);assert.equal(data.records.filter(r=>r.id.startsWith('world:')).length,7);assert.equal(data.records.filter(r=>r.id.startsWith('realm:')).length,9);
 assert.equal(data.records.filter(r=>r.recordType==='CHARACTER').length,1);assert.equal(data.records.find(r=>r.recordType==='CHARACTER').canonClass,'SIMULATION');
 assert.equal(data.sources.length,3);assert(data.relations.some(r=>r.from==='realm:myrmyl'&&r.to==='world:myrmyl'));assert(data.records.every(r=>r.publicationStatus==='PUBLIC'));assert(data.relations.every(r=>ids.has(r.from)&&ids.has(r.to)));
 assert(data.relations.some(r=>r.from==='realm:marie'&&r.to==='world:marie'));assert.equal(data.conflicts.length,0);assert.equal(data.editions.length,0);
 assert.deepEqual(data,deriveCatalog(input()));
});
test('all three names rank the real public character first across languages',()=>{
 const data=deriveCatalog(input());for(const l of ['ko','en','ja'])for(const query of ['마리','Marie','Ｍａｒｉｅ','マリー']){
  const index=createIndex(data,l),r=search(data,index,{query});assert.equal(r.results[0].record.id,'character:marie-asteria-public');assert.deepEqual(r,search(data,index,{query}));
 }
});
test('compound filters, no fabricated results and bounded pagination',()=>{
 const data=deriveCatalog(input()),index=createIndex(data,'ko');
 assert.equal(search(data,index,{query:'마리',canon:'CANON'}).total,0);
 assert.equal(search(data,index,{query:'<script>alert(1)</script>'}).total,0);
 assert.equal(search(data,index,{type:'CHARACTER',canon:'SIMULATION'}).total,1);
 assert.equal(search(data,index,{limit:1}).results.length,1);
 assert.equal(search(data,index,{offset:1,limit:1}).results.length,1);
 assert.equal(search(data,index,{favorites:[]}).total,0);
});
test('private, dangling, duplicate and unsupported source data fail closed',()=>{
 let x=input();x.family.characters[0].publicationStatus='PRIVATE';assert.throws(()=>deriveCatalog(x),/non-public/);
 x=input();x.atlas.relations[0].to='missing';assert.throws(()=>deriveCatalog(x),/endpoint/);
 x=input();x.family.characters[0].sourceRefs=['missing'];assert.throws(()=>deriveCatalog(x),/unknown source/);
 x=input();x.atlas.realms.push(x.atlas.realms[0]);assert.throws(()=>deriveCatalog(x),/duplicate/);
 x=input();x.family.organizations.push({id:'synthetic',publicationStatus:'PUBLIC'});assert.throws(()=>deriveCatalog(x),/missing organization worldRefs/);
 x=input();x.family.sources[0].url='javascript:alert(1)';assert.throws(()=>deriveCatalog(x),/unsafe/);
});
test('index/catalog ID mismatch fails rather than returning stale results',()=>{
 const data=deriveCatalog(input()),index=createIndex(data,'en');index.rows.pop();assert.throws(()=>search(data,index),/mismatch/);
});

test('1000 synthetic records: exact multilingual retrieval and bounded output',()=>{
 const base=deriveCatalog(input()),records=Array.from({length:1000},(_,i)=>({id:'synthetic:'+i,recordType:'CHARACTER',canonClass:'SIMULATION',localizedTitle:{ko:'합성 '+i,en:'Synthetic '+i,ja:'合成 '+i},aliases:['alias-'+i],sourceRefs:[base.sources[0].id],publicationStatus:'PUBLIC'}));
 const data={schemaVersion:1,records,sources:base.sources},index=createIndex(data,'ko');
 const times=[];for(let i=0;i<100;i++){const q='alias-'+(i*7),start=performance.now(),result=search(data,index,{query:q,limit:10});times.push(performance.now()-start);assert.equal(result.results[0].record.id,'synthetic:'+(i*7));}
 times.sort((a,b)=>a-b);console.log('AKASHIC_BENCHMARK',JSON.stringify({records:1000,queries:100,exactTop1:100,p95Ms:times[94]}));assert.equal(search(data,index,{limit:500}).results.length,100);
});

test('approved fixture events, editions, conflicts and non-public rejection',()=>{
 const x=input(),base=deriveCatalog(x),sid=base.sources[0].id,localizedTitle={ko:'검사',en:'Fixture',ja:'検査'};
 const record=(id,recordType,chronology)=>({id,recordType,entityRef:{system:'approved',id},localizedTitle,aliases:[],canonClass:'UNKNOWN',sourceRefs:[sid],edition:'test-current',publicationStatus:'PUBLIC',...(chronology?{chronology}:{})});
 x.approved={sources:[],records:[record('event-real','EVENT',{timeDomain:'REAL_TIME',start:'2026-01-01'}),record('event-story','EVENT',{timeDomain:'NARRATIVE_ORDER',sequence:2}),record('event-unknown','EVENT',{timeDomain:'UNKNOWN'}),...['LORE','TECHNOLOGY','LOCATION','DOCUMENT'].map(t=>record('test-'+t.toLowerCase(),t))],editions:[{id:'old',recordId:'event:event-real',edition:'test-previous',recordStatus:'SUPERSEDED',localizedSummary:localizedTitle,sourceRefs:[sid],publicationStatus:'PUBLIC'}],conflicts:[{id:'conflict',recordRefs:['event:event-real','event:event-story'],sourceRefs:[sid],status:'OPEN',localizedSummary:localizedTitle,publicationStatus:'PUBLIC'}]};
 const result=deriveCatalog(x);assert.equal(RECORD_TYPES.length,16);assert.equal(result.editions.length,1);assert.equal(result.conflicts.length,1);assert.deepEqual(chronologyGroups(result).map(g=>g.domain),['REAL_TIME','NARRATIVE_ORDER','UNKNOWN']);
 x.approved.editions[0].publicationStatus='PRIVATE';assert.throws(()=>deriveCatalog(x),/non-public/);x.approved.editions[0].publicationStatus='PUBLIC';x.approved.conflicts[0].recordRefs.push('missing');assert.throws(()=>deriveCatalog(x),/invalid conflict/);
});

test('all six populated upstream collections retain explicit public identities',()=>{
 const x=input(),person=x.family.characters[0],cont=person.continuityId,src=person.sourceRefs,canonClass=person.canonClass,edition=person.edition,L={ko:'시험',en:'Fixture',ja:'試験'},base={publicationStatus:'PUBLIC',sourceRefs:src,continuityId:cont,canonClass,edition};
 const a=x.atlas.realms[0],b=x.atlas.realms[1],ar={publicationStatus:'PUBLIC',canonClass:a.canonClass,sourceRefs:a.sourceRefs};
 x.atlas.portals.push({...ar,id:'fixture-portal',from:a.id,to:b.id,direction:'DIRECTED',type:'EXPEDITION_PORTAL',access:'OPEN',conditions:L});
 x.atlas.expeditions.push({...ar,id:'fixture-expedition',originRealmId:a.id,destinationRealmId:b.id,continuityId:a.continuityId,title:L,localizedSummary:L,status:'OBSERVED'});
 x.family.characters.push({...person,id:'fixture-person',localizedName:L,name:'Fixture',aliases:['Fixture']});
 x.family.organizations.push({...base,id:'fixture-org',localizedName:L,worldRefs:person.worldRefs});
 x.family.affiliations.push({id:'fixture-affiliation',publicationStatus:'PUBLIC',sourceRefs:src,characterId:person.id,organizationId:'fixture-org',localizedRank:L,localizedRole:L,localizedDuties:L,status:'CURRENT',validFrom:null,validTo:null,continuityId:cont});
 x.family.relationships.push({...base,id:'fixture-relationship',fromCharacterId:person.id,toCharacterId:'fixture-person',relationshipType:'COMPANION',direction:'UNDIRECTED',localizedDescription:L});
 x.family.growthEvents.push({...base,id:'fixture-growth',characterRefs:[person.id],worldRefs:person.worldRefs,organizationRefs:['fixture-org'],eventType:'TEST',localizedTitle:L,localizedSummary:L,chronology:{kind:'STORY_ORDER',date:null,order:2,label:null}});
 const d=deriveCatalog(x);for(const type of ['PORTAL','EXPEDITION','ORGANIZATION','AFFILIATION','RELATIONSHIP','GROWTH'])assert.equal(d.records.filter(r=>r.recordType===type).length,1);
 assert(chronologyGroups(d).some(g=>g.domain==='NARRATIVE_ORDER'&&g.records[0].id==='growth:fixture-growth'));
 x.family.affiliations[0].organizationId='missing';assert.throws(()=>deriveCatalog(x),/invalid endpoint/);
});
test('actual approved release entry and advanced filters preserve provenance',()=>{
 const x=input();x.approved=read('data/akashic/public.json');const d=deriveCatalog(x),i=createIndex(d,'en');
 assert(d.records.some(r=>r.id==='event:astra-v26-merge'&&r.chronology.timeDomain==='REAL_TIME'));
 assert.equal(search(d,i,{type:'EVENT',event:'SOFTWARE_RELEASE',tag:'SOFTWARE_RELEASE',state:'CURRENT'}).total,1);
 assert.equal(search(d,i,{character:'character:marie-asteria-public'}).total,1);
 assert(search(d,i,{world:'realm:marie'}).results.some(x=>x.record.id==='world:marie'));
});
