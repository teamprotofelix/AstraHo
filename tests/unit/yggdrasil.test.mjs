import test from 'node:test';
import assert from 'node:assert/strict';
import {worlds} from '../../src/core/catalog.js';
import {normalize,effectiveEffects,orbitPosition,branchPath} from '../../src/core/yggdrasil-state.js';
test('settings recovery',()=>{assert.deepEqual(normalize(null),{version:1,viewMode:'tree',effects:'auto'});assert.equal(normalize({version:2,viewMode:'constellation'}).viewMode,'tree');assert.equal(normalize({version:1,viewMode:'constellation',effects:'off'}).effects,'off');});
test('reduced motion overrides full',()=>{assert.equal(effectiveEffects('full',true),'reduced');assert.equal(effectiveEffects('off',false),'off');});
test('catalog geometry endpoints',()=>{for(const w of worlds){const p=orbitPosition(w.order,worlds.length);assert.ok(branchPath(w,'tree',worlds.length).endsWith(w.orbPosition.x+' '+w.orbPosition.y));assert.ok(branchPath(w,'constellation',worlds.length).endsWith(p.x+' '+p.y));}assert.throws(()=>branchPath({orbPosition:{x:101,y:0}},'tree',6));});

test('heart aligned to official tree and unknown paths rejected',()=>{assert.ok(branchPath(worlds[0],'tree',6).startsWith('M 50 35 '));assert.throws(()=>branchPath({id:'unknown',orbPosition:{x:50,y:50}},'tree',6));});
