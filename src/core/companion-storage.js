export const KEY='astra.companion.v1';
const empty=()=>({version:1,favorites:[],recents:[],recordJourneys:true});
export function normalize(value,ids){
 const allowed=new Set(ids), valid=id=>typeof id==='string'&&allowed.has(id);
 if(value?.version!==1)return empty();
 const favorites=Array.isArray(value.favorites)?[...new Set(value.favorites.filter(valid))]:[];
 const byId=new Map();
 for(const row of Array.isArray(value.recents)?value.recents:[]){
  if(!valid(row?.worldId)||typeof row.lastOpenedAt!=='string')continue;
  const ms=Date.parse(row.lastOpenedAt);
  if(!Number.isFinite(ms)||new Date(ms).toISOString()!==row.lastOpenedAt)continue;
  if(!byId.has(row.worldId)||byId.get(row.worldId).lastOpenedAt<row.lastOpenedAt)byId.set(row.worldId,{worldId:row.worldId,lastOpenedAt:row.lastOpenedAt});
 }
 return {version:1,favorites,recents:[...byId.values()].sort((a,b)=>b.lastOpenedAt.localeCompare(a.lastOpenedAt)).slice(0,12),recordJourneys:value.recordJourneys!==false};
}
export function createCompanionStore(storage,ids){
 function read(){
  try{
   const raw=storage().getItem(KEY);
   if(raw===null)return {state:empty(),status:'ok'};
   let parsed;try{parsed=JSON.parse(raw);}catch{return {state:empty(),status:'damaged'};}
   if(parsed?.version!==1)return {state:empty(),status:'unsupported'};
   return {state:normalize(parsed,ids),status:'ok'};
  }catch{return {state:empty(),status:'unavailable'};}
 }
 function change(fn){
  const current=read();
  if(!['ok','damaged'].includes(current.status))return current;
  const next=normalize(fn(current.state),ids);
  try{storage().setItem(KEY,JSON.stringify(next));return {state:next,status:'ok'};}
  catch{return {...current,status:'write-failed'};}
 }
 return {read,toggle(id){return change(s=>({...s,favorites:s.favorites.includes(id)?s.favorites.filter(x=>x!==id):[...s.favorites,id]}));},
  visit(id,now=new Date()){return change(s=>s.recordJourneys?({...s,recents:[{worldId:id,lastOpenedAt:now.toISOString()},...s.recents.filter(x=>x.worldId!==id)]}):s);},
  recording(enabled){return change(s=>({...s,recordJourneys:enabled===true}));},
  clearRecents(){return change(s=>({...s,recents:[]}));},clearFavorites(){return change(s=>({...s,favorites:[]}));}};
}
