const CACHE_KEY="isaac-research-cache-v2";
const CACHE_TTL=10*60*1000;
const SOURCES=[
 {id:"wiki-pt",type:"documentação/enciclopédia",url:q=>"https://pt.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch="+encodeURIComponent(q)+"&gsrlimit=4&prop=extracts&exintro=1&explaintext=1"},
 {id:"wiki-en",type:"enciclopédia internacional",url:q=>"https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch="+encodeURIComponent(q)+"&gsrlimit=4&prop=extracts&exintro=1&explaintext=1"}
];
function read(){try{return JSON.parse(localStorage.getItem(CACHE_KEY)||"{}")}catch{return{}}}
function write(x){try{localStorage.setItem(CACHE_KEY,JSON.stringify(x))}catch{}}
function clean(s,n=3000){return String(s??"").replace(/[\u0000-\u001f\u007f]/g," ").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim().slice(0,n)}
function classify(id){return id.includes("wiki")?"enciclopédia":"desconhecida"}
function queries(topic){
 const q=clean(topic,180);
 return [q, q+" limitações críticas", q+" versão atual"] ;
}
async function fetchJSON(url){
 const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),8000);
 try{const r=await fetch(url,{signal:controller.signal});if(!r.ok)throw new Error("HTTP "+r.status);return await r.json()}
 finally{clearTimeout(timer)}
}
async function sourceSearch(source,q){
 const data=await fetchJSON(source.url(q));
 return Object.values(data?.query?.pages||{}).map(p=>({source:source.id,sourceType:classify(source.id),title:clean(p.title,180),text:clean(p.extract,3000),retrievedAt:new Date().toISOString(),publishedAt:null})).filter(x=>x.text)
}
function dedupe(rows){
 const seen=new Set();
 return rows.filter(x=>{const k=(x.title+"|"+x.text.slice(0,180)).toLowerCase();if(seen.has(k))return false;seen.add(k);return true})
}
function contradictions(rows){
 const nums=rows.flatMap(r=>[...r.text.matchAll(/\b\d+(?:[.,]\d+)?(?:\s?%|\s?(?:ms|s|min|h|dias|anos|GB|MB|USD|BRL|R\$))?/gi)].map(m=>m[0]));
 const unique=[...new Set(nums.map(x=>x.toLowerCase()))];
 return unique.length>1?["Números diferentes foram encontrados; exigir checagem contextual antes de consolidar."]:[] 
}
export async function deepResearch(topic,{mode="deep",force=false}={}){
 const key=clean(topic,180).toLowerCase()+"|"+mode;
 const cache=read(), now=Date.now();
 if(!force&&cache[key]&&now-cache[key].savedAt<CACHE_TTL)return {...cache[key].packet,cacheHit:true};
 const qs=mode==="quick"?[queries(topic)[0]]:queries(topic);
 const settled=[];
 for(const source of SOURCES){
  for(const q of qs){
   try{const rows=await sourceSearch(source,q);settled.push(...rows)}catch{}
  }
 }
 const rows=dedupe(settled);
 const sourceCount=new Set(rows.map(x=>x.source)).size;
 const packet={
  query:clean(topic,180),mode,sourceCount,minimumSources:2,
  enoughSources:sourceCount>=2,
  facts:rows.slice(0,12),
  hypotheses:[],
  estimates:[],
  unknowns:sourceCount<2?["Não foi possível cruzar duas fontes independentes."]:[],
  contradictions:contradictions(rows),
  sourceTypes:[...new Set(rows.map(x=>x.sourceType))],
  generatedQueries:qs,
  currentAt:new Date().toISOString(),
  confidence:sourceCount>=2?"alto":sourceCount===1?"médio":"baixo",
  cacheHit:false
 };
 cache[key]={savedAt:now,packet};write(cache);return packet;
}
export function clearResearchCache(){localStorage.removeItem(CACHE_KEY)}
export function researchHealth(){const c=read();return{entries:Object.keys(c).length,ttlMs:CACHE_TTL}}
