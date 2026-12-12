import {readFileSync,writeFileSync} from 'node:fs';
import {render} from './render.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const outputs=render(JSON.parse(read('data/worlds.json')),read('src/templates/index.html'),read('src/templates/styles.css'));
for (const [path,content] of Object.entries(outputs)) {
 if(process.argv.includes('--check')) { if(read(path)!==content) throw Error('Stale output: '+path); }
 else writeFileSync(new URL('../'+path,import.meta.url),content);
}
console.log('Generated outputs '+(process.argv.includes('--check')?'verified':'written'));
