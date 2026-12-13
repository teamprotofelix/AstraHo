export const CANON=['CANON','WORLD','BRANCH','SIMULATION','UNKNOWN'];
export const EXPLORATION=['VISITED','OBSERVED','CANDIDATE','UNEXPLORED','UNKNOWN'];
export const ACCESS=['OPEN','INVITATION_REQUIRED','OBSERVATION_ONLY','RESTRICTED','UNKNOWN'];
export function validateAtlas(graph,worlds){
 const ids=new Set(),sources=new Set(),official=new Set(worlds.map(w=>w.id)),mapped=new Set();
 const add=(set,id)=>{if(typeof id!=='string'||!/^[a-z][a-z0-9-]*$/.test(id)||set.has(id))throw Error('Invalid or duplicate atlas ID');set.add(id);};
 const publicRow=r=>{if(r.publicationStatus!=='PUBLIC')throw Error('Non-public atlas record');};
 for(const s of graph.sources){publicRow(s);add(sources,s.id);const u=new URL(s.url);if(u.protocol!=='https:'||u.username||u.password||!s.edition)throw Error('Invalid source');}
 const localized=v=>['ko','en','ja'].every(k=>typeof v?.[k]==='string'&&v[k].trim());
 const proof=r=>{publicRow(r);if(!Array.isArray(r.sourceRefs)||!r.sourceRefs.length||r.sourceRefs.some(x=>!sources.has(x)))throw Error('Missing public source');if(!CANON.includes(r.canonClass))throw Error('Invalid canon');};
 for(const r of graph.realms){add(ids,r.id);proof(r);if(!EXPLORATION.includes(r.explorationStatus))throw Error('Invalid exploration');if(r.entityType==='OFFICIAL_LINK'){if(!official.has(r.worldRef)||mapped.has(r.worldRef)||r.localizedName||r.localizedSummary)throw Error('Invalid official ref');mapped.add(r.worldRef);}else if(!localized(r.localizedName)||!localized(r.localizedSummary)||r.worldRef)throw Error('Invalid localized realm');}
 if(mapped.size!==official.size)throw Error('Official realm coverage');
 const all=new Set(ids);
 for(const group of [graph.relations,graph.portals,graph.expeditions])for(const r of group){add(all,r.id);proof(r);const from=r.from??r.originRealmId,to=r.to??r.destinationRealmId;if(!ids.has(from)||!ids.has(to))throw Error('Invalid realm reference');if(r.direction&&!['DIRECTED','BIDIRECTIONAL'].includes(r.direction))throw Error('Invalid direction');if(group===graph.portals&&!ACCESS.includes(r.access))throw Error('Invalid access');}
 return graph;
}
// A public catalog connection is never an inferred travel route.
export function findRoute(graph,from,to,{allowInvitation=false}={}){
 const ids=new Set(graph.realms.map(r=>r.id));
 if(!ids.has(from)||!ids.has(to))return null;
 if(from===to)return {realms:[from],portals:[],requiresInvitation:false};
 const edges=new Map([...ids].map(id=>[id,[]]));
 for(const p of graph.portals){if(!ids.has(p.from)||!ids.has(p.to)||p.type==='OBSERVATION_WINDOW'||!(p.access==='OPEN'||(allowInvitation&&p.access==='INVITATION_REQUIRED')))continue;edges.get(p.from).push([p.to,p]);if(p.direction==='BIDIRECTIONAL')edges.get(p.to).push([p.from,p]);}
 const seen=new Set([from]),queue=[{realms:[from],portals:[],requiresInvitation:false}];
 for(let i=0;i<queue.length;i++){const route=queue[i];for(const [next,p] of edges.get(route.realms.at(-1))){if(seen.has(next))continue;seen.add(next);const candidate={realms:[...route.realms,next],portals:[...route.portals,p.id],requiresInvitation:route.requiresInvitation||p.access==='INVITATION_REQUIRED'};if(next===to)return candidate;queue.push(candidate);}}
 return null;
}
export function filterRealms(realms,{query='',canon='',exploration='',favoritesOnly=false,favorites=[]}={}){
 const q=String(query).normalize('NFKC').toLocaleLowerCase().trim();
 return realms.filter(r=>(!canon||r.canonClass===canon)&&(!exploration||r.explorationStatus===exploration)&&(!favoritesOnly||favorites.includes(r.worldRef??r.id))&&(!q||r.searchText.normalize('NFKC').toLocaleLowerCase().includes(q)));
}
