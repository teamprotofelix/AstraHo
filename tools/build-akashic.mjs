import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {deriveCatalog} from '../src/core/akashic-catalog.js';
import {createIndex} from '../src/core/akashic-search.js';
const root=new URL('../',import.meta.url),read=p=>JSON.parse(readFileSync(new URL(p,root),'utf8'));
const supportedLanguages=['ko','en','ja'];
const catalog=deriveCatalog({worlds:read('data/worlds.json'),atlas:read('data/atlas/graph.json'),family:read('data/family/catalog.json'),approved:read('data/akashic/public.json'),dictionaries:Object.fromEntries(supportedLanguages.map(l=>[l,read('i18n/'+l+'.json')]))});
const json=x=>JSON.stringify(x,null,2)+'\n';
const outputs={'catalog.json':json(catalog),'graph.json':json({schemaVersion:1,nodes:catalog.records.map(r=>({id:r.id,recordType:r.recordType,localizedTitle:r.localizedTitle})),relations:catalog.relations})};
for(const lang of supportedLanguages)outputs['index-'+lang+'.json']=json(createIndex(catalog,lang));
outputs['manifest.json']=json({schemaVersion:1,targetReleaseVersion:'2.7.0',supportedLanguages,recordTypes:[...new Set(catalog.records.map(r=>r.recordType))].sort(),recordCount:catalog.records.length,sourceCount:catalog.sources.length,availableResources:Object.keys(outputs).sort(),contentDigests:Object.fromEntries(Object.entries(outputs).map(([name,data])=>[name,createHash('sha256').update(data).digest('hex')]))});
const check=process.argv.includes('--check');
// Derive and validate everything before writing any output.
for(const [name,data] of Object.entries(outputs)){const dest=new URL('generated/akashic/'+name,root);if(check){if(readFileSync(dest,'utf8')!==data)throw Error('Stale Akashic output: '+name);}else{mkdirSync(new URL('.',dest),{recursive:true});writeFileSync(dest,data);}}
console.log('Akashic records:',catalog.records.length,'sources:',catalog.sources.length,'edges:',catalog.relations.length);
