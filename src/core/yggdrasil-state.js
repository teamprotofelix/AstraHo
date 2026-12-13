export const KEY='astra.yggdrasil.v1';
export const DEFAULT=Object.freeze({version:1,viewMode:'tree',effects:'auto'});
export function normalize(v){return v?.version===1?{version:1,viewMode:v.viewMode==='constellation'?'constellation':'tree',effects:['auto','full','reduced','off'].includes(v.effects)?v.effects:'auto'}:{...DEFAULT};}
export function effectiveEffects(mode,reduced){return mode==='off'?'off':reduced||mode==='reduced'?'reduced':'full';}
export function orbitPosition(order,count){const a=(order-1)*2*Math.PI/count-Math.PI/2;return {x:50+34*Math.cos(a),y:50+34*Math.sin(a)};}
export const HEART=Object.freeze({x:50,y:55});
export function branchPath(w,mode,count){const p=mode==='tree'?w.orbPosition:orbitPosition(w.order,count);if(![p.x,p.y].every(n=>Number.isFinite(n)&&n>=0&&n<=100))throw Error('Invalid geometry');return mode==='tree'?`M 50 55 Q 50 ${p.y+8} ${p.x} ${p.y}`:`M 50 50 L ${p.x} ${p.y}`;}
