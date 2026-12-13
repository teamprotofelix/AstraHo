import {test} from 'node:test';
import assert from 'node:assert/strict';
import {worlds} from '../../src/core/catalog.js';
import {readFileSync} from 'node:fs';
import {render} from '../../tools/render.mjs';
import {renderAkashic} from '../../tools/render-akashic.mjs';
import {renderFamily} from '../../tools/render-family.mjs';
import {localize} from '../../tools/localize.mjs';
import {renderAtlas} from '../../tools/render.mjs';
import {initWorldTree} from '../../src/components/world-tree.js';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('catalog equals source',()=>assert.deepEqual(worlds,JSON.parse(read('data/worlds.json'))));
test('render is deterministic and outputs committed files',()=>{
 const result=render(worlds,read('src/templates/index.html'),read('src/templates/styles.css'));
 const catalog=JSON.parse(read('data/family/catalog.json'));
 for(const lang of ['en','ja']){const atlas=renderAtlas(lang);result[lang+'/index.html']=localize(result['index.html'],lang,JSON.parse(read('i18n/'+lang+'.json'))).replace(/<a href="#world-atlas">[^<]*<\/a>/,atlas.nav).replace(/    <section class="atlas-section"[\s\S]*?<\/section>\n\n/,atlas.section);}
 for(const lang of ['ko','en','ja']){const p=lang==='ko'?'index.html':lang+'/index.html';result[p]=renderFamily(result[p],lang,catalog);assert.ok(result[p].includes('id="family-of-stars"'));}
 for(const lang of ['ko','en','ja']){const p=lang==='ko'?'index.html':lang+'/index.html';result[p]=renderAkashic(result[p],lang,worlds);assert.ok(result[p].includes('id="akashic-intelligence"'));}
 for(const [p,s] of Object.entries(result))assert.equal(s,read(p));
});
test('missing DOM safe',()=>assert.doesNotThrow(()=>initWorldTree({querySelector:()=>null,getElementById:()=>null},worlds)));
test('HTML escaped',()=>{
 const changed=worlds.map(w=>({...w,name:'<script>&"'}));
 assert.ok(render(changed,read('src/templates/index.html'),read('src/templates/styles.css'))['index.html'].includes('&lt;script&gt;&amp;&quot;'));
});
