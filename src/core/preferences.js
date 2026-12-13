export const KEY='astra.preferences.v1';
export function normalize(p){return {version:1,theme:p?.version===1&&['light','dark','system'].includes(p.theme)?p.theme:'system',language:p?.version===1&&['ko','en','ja'].includes(p.language)?p.language:'ko'};}
export function readPreferences(storage){try{return normalize(JSON.parse(storage().getItem(KEY)));}catch{return normalize(null);}}
export function writePreferences(storage,value){try{storage().setItem(KEY,JSON.stringify(normalize(value)));}catch{}}
export function resolveTheme(mode,dark){return mode==='system'?(dark?'dark':'light'):mode;}
