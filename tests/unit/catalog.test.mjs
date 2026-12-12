import {test} from 'node:test';
import assert from 'node:assert/strict';
import {worlds} from '../../src/core/catalog.js';
import {readFileSync} from 'node:fs';
import {render} from '../../tools/render.mjs';
import {initWorldTree} from '../../src/components/world-tree.js';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('catalog equals source',()=>assert.deepEqual(worlds,JSON.parse(read('data/worlds.json'))));
test('render is deterministic and outputs committed files',()=>{
 const result=render(worlds,read('src/templates/index.html'),read('src/templates/styles.css'));
 for(const [p,s] of Object.entries(result))assert.equal(s,read(p));
});
test('missing DOM safe',()=>assert.doesNotThrow(()=>initWorldTree({querySelector:()=>null,getElementById:()=>null},worlds)));
test('HTML escaped',()=>{
 const changed=worlds.map(w=>({...w,name:'<script>&"'}));
 assert.ok(render(changed,read('src/templates/index.html'),read('src/templates/styles.css'))['index.html'].includes('&lt;script&gt;&amp;&quot;'));
});
