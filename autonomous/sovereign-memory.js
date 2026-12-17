const KEY="isaac-sovereign-memory-v1",TEMP="isaac-agent-temporary-v1";
function read(k){try{return JSON.parse(localStorage.getItem(k)||"[]")}catch{return[]}} function write(k,v){try{localStorage.setItem(k,JSON.stringify(v.slice(-500)))}catch{}}
export const sovereignMemory={add(e){write(KEY,[...read(KEY),{...e,time:e.time||new Date().toISOString(),source:"sovereign"}])},list(){return read(KEY)},clearExpired(days=30){const c=Date.now()-days*86400000;write(KEY,read(KEY).filter(x=>new Date(x.time).getTime()>=c))}};
export const agentTemporaryMemory={add(e){write(TEMP,[...read(TEMP),{...e,time:e.time||new Date().toISOString()}])},list(){return read(TEMP)},clear(){try{localStorage.removeItem(TEMP)}catch{}}};
