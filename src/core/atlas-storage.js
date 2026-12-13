import {CANON,EXPLORATION,ACCESS} from './atlas-graph.js';
export const KEY='astra.atlas.v1';
export const defaults=()=>({version:1,mode:'realm',selected:null,bookmarks:[],filters:{canon:'',exploration:'',access:'',favoritesOnly:false}});
export function normalizeAtlas(value,ids,independent){
 const valid=id=>typeof id==='string'&&ids.includes(id),ind=id=>valid(id)&&independent.includes(id);
 if(value?.version!==1)return defaults();
 const f=value.filters??{},validFilter=(v,allowed)=>allowed.includes(v)?v:'';
 return {version:1,mode:['realm','portal','expedition'].includes(value.mode)?value.mode:'realm',selected:valid(value.selected)?value.selected:null,bookmarks:Array.isArray(value.bookmarks)?[...new Set(value.bookmarks.filter(ind))]:[],filters:{canon:validFilter(f.canon,CANON),exploration:validFilter(f.exploration,EXPLORATION),access:validFilter(f.access,ACCESS),favoritesOnly:f.favoritesOnly===true}};
}
export function createAtlasStore(storage,ids,independent){
 function read(){try{const raw=storage().getItem(KEY);if(raw===null)return {state:defaults(),status:'ok'};let v;try{v=JSON.parse(raw);}catch{return {state:defaults(),status:'damaged'};}if(v?.version!==1)return {state:defaults(),status:'unsupported'};return {state:normalizeAtlas(v,ids,independent),status:'ok'};}catch{return {state:defaults(),status:'unavailable'};}}
 function change(patch){const current=read();if(!['ok','damaged'].includes(current.status))return current;const next=normalizeAtlas({...current.state,...patch,filters:{...current.state.filters,...patch.filters}},ids,independent);try{storage().setItem(KEY,JSON.stringify(next));return {state:next,status:'ok'};}catch{return {...current,status:'write-failed'};}}
 return {read,change,toggle(id){const c=read();return change({bookmarks:c.state.bookmarks.includes(id)?c.state.bookmarks.filter(x=>x!==id):[...c.state.bookmarks,id]});},reset(){return change(defaults());}};
}
