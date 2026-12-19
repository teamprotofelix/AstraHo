export const KEY='astra.yggdrasil.v1';
export const DEFAULT=Object.freeze({version:1,viewMode:'tree',effects:'auto'});
export function normalize(v){return v?.version===1?{version:1,viewMode:v.viewMode==='constellation'?'constellation':'tree',effects:['auto','full','reduced','off'].includes(v.effects)?v.effects:'auto'}:{...DEFAULT};}
export function effectiveEffects(mode,reduced){return mode==='off'?'off':reduced||mode==='reduced'?'reduced':'full';}
export function orbitPosition(order,count){const a=(order-1)*2*Math.PI/count-Math.PI/2;return {x:50+34*Math.cos(a),y:50+34*Math.sin(a)};}
export const HEART=Object.freeze({x:50,y:35});
// Visually traced control points on the official 1254px square artwork.
// Endpoints are always taken from the canonical world catalog.
const branches=Object.freeze({
 marie:[48,32,44,31,39,32,34,32,30,31],
 astraho:[52,31,55,30,58,29,60,31,58,33],
 skuld:[48,29,46,27,43,27,40,23,43,19],
 astra:[46,32,42,33,38,34,33,38,35,43],
 serena:[51,29,54,26,60,25,65,24,70,22],
 observatory:[54,32,59,32,64,34,69,37,74,41],
 myrmyl:[50,38,48,43,49,46,50,49,50,52]
});
export const ROOT_PATH='M 22 58 Q 32 51 42 50 Q 48 47 50 35 M 76 57 Q 64 50 55 49 Q 50 45 50 35 M 35 66 Q 34 54 44 51 Q 50 46 50 35';
export function branchPath(w,mode,count){
 const p=mode==='tree'?w.orbPosition:orbitPosition(w.order,count);
 if(![p.x,p.y].every(n=>Number.isFinite(n)&&n>=0&&n<=100))throw Error('Invalid geometry');
 if(mode!=='tree')return `M 50 50 L ${p.x} ${p.y}`;
 const b=branches[w.id];if(!b)throw Error('Unknown branch');
 return `M ${HEART.x} ${HEART.y} C ${b.slice(0,6).join(' ')} Q ${b.slice(6,8).join(' ')} ${b.slice(8,10).join(' ')} L ${p.x} ${p.y}`;
}
