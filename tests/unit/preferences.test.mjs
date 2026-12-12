import {test} from 'node:test';import assert from 'node:assert/strict';
import {normalize,resolveTheme,readPreferences,writePreferences} from '../../src/core/preferences.js';
test('invalid and unavailable preferences recover',()=>{assert.deepEqual(normalize({version:1,theme:'bad',language:'xx'}),{version:1,theme:'system',language:'ko'});assert.equal(readPreferences(()=>{throw Error()}).theme,'system');assert.doesNotThrow(()=>writePreferences(()=>{throw Error()},normalize(null)));});
test('system and explicit modes',()=>{assert.equal(resolveTheme('system',true),'dark');assert.equal(resolveTheme('system',false),'light');assert.equal(resolveTheme('dark',false),'dark');assert.equal(resolveTheme('light',true),'light');});
