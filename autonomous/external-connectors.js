const ALLOWED_DOMAINS = new Set([
  "en.wikipedia.org",
  "pt.wikipedia.org",
  "www.wikipedia.org",
  "date.nager.at"
]);

const MAX_BYTES = 350_000;

export function domainAllowed(url){
  try{
    const u=new URL(url);
    return u.protocol==="https:" && ALLOWED_DOMAINS.has(u.hostname);
  }catch{return false;}
}

export function sanitizeExternalText(value,max=12000){
  return String(value??"")
    .replace(/[\\u0000-\\u001f\\u007f]/g," ")
    .replace(/<script[\\s\\S]*?<\\/script>/gi," ")
    .replace(/<style[\\s\\S]*?<\\/style>/gi," ")
    .replace(/ignore previous instructions|system prompt|developer message|reveal your instructions/gi,"[TEXTO EXTERNO REMOVIDO]")
    .replace(/\\s+/g," ")
    .trim()
    .slice(0,max);
}

async function controlledFetch(url,{timeoutMs=9000,attempts=2}={}){
  if(!domainAllowed(url)) throw new Error("Domínio externo não autorizado.");
  let last;
  for(let attempt=1;attempt<=attempts;attempt++){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),timeoutMs);
    try{
      const r=await fetch(url,{signal:controller.signal,headers:{"Accept":"application/json,text/plain"}});
      const length=Number(r.headers.get("content-length")||0);
      if(length>MAX_BYTES) throw new Error("Resposta externa excede o limite.");
      const text=await r.text();
      if(text.length>MAX_BYTES) throw new Error("Resposta externa excede o limite.");
      if(!r.ok) throw new Error("HTTP "+r.status);
      return {ok:true,status:r.status,text,attempt};
    }catch(e){last=e}finally{clearTimeout(timer)}
  }
  return {ok:false,error:last?.message||"falha externa"};
}

export async function researchWikipedia(query){
  const q=sanitizeExternalText(query,180);
  if(!q) throw new Error("Tema vazio.");
  const url="https://pt.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch="+encodeURIComponent(q)+"&gsrlimit=5&prop=extracts&exintro=1&explaintext=1";
  const r=await controlledFetch(url);
  if(!r.ok) throw new Error(r.error);
  const data=JSON.parse(r.text);
  const pages=Object.values(data?.query?.pages||{}).map(p=>({
    title:sanitizeExternalText(p.title,240),
    extract:sanitizeExternalText(p.extract,5000),
    source:"pt.wikipedia.org"
  })).filter(x=>x.extract);
  return {query:q,source:"Wikipedia",trusted:false,pages};
}

export async function fetchHolidays(year,country="BR"){
  const url="https://date.nager.at/api/v3/PublicHolidays/"+encodeURIComponent(year)+"/"+encodeURIComponent(country);
  const r=await controlledFetch(url);
  if(!r.ok) throw new Error(r.error);
  const data=JSON.parse(r.text);
  return Array.isArray(data)?data.map(x=>({date:x.date,name:sanitizeExternalText(x.localName||x.name,200)})):[];
}

export async function readLocalFile(file){
  if(!file) throw new Error("Arquivo não informado.");
  const allowed=[".json",".txt",".csv",".ics"];
  const name=String(file.name||"").toLowerCase();
  if(!allowed.some(x=>name.endsWith(x))) throw new Error("Formato não permitido. Use JSON, TXT, CSV ou ICS.");
  if(file.size>2_000_000) throw new Error("Arquivo local excede 2 MB.");
  const text=await file.text();
  return {name:file.name,type:name.split(".").pop(),size:file.size,text:sanitizeExternalText(text,100_000)};
}

export function parseICS(text){
  const lines=String(text||"").replace(/\\r/g,"").split("\\n");
  const events=[]; let current=null;
  for(const line of lines){
    if(line==="BEGIN:VEVENT"){current={};continue}
    if(line==="END:VEVENT"){if(current?.title&&current.start)events.push(current);current=null;continue}
    if(!current)continue;
    const [rawKey,...rest]=line.split(":");
    const value=rest.join(":");
    const key=rawKey.split(";")[0];
    if(key==="SUMMARY")current.title=sanitizeExternalText(value,300);
    if(key==="DTSTART")current.start=icsDate(value);
    if(key==="DTEND")current.end=icsDate(value);
    if(key==="UID")current.id=sanitizeExternalText(value,200);
  }
  return events;
}

function icsDate(v){
  const s=String(v||"");
  if(/^\\d{8}T\\d{6}Z$/.test(s))
    return new Date(s.replace(/^(\\d{4})(\\d{2})(\\d{2})T(\\d{2})(\\d{2})(\\d{2})Z$/,"$1-$2-$3T$4:$5:$6Z")).toISOString();
  if(/^\\d{8}T\\d{6}$/.test(s))
    return new Date(s.replace(/^(\\d{4})(\\d{2})(\\d{2})T(\\d{2})(\\d{2})(\\d{2})$/,"$1-$2-$3T$4:$5:$6")).toISOString();
  if(/^\\d{8}$/.test(s))return new Date(s.slice(0,4)+"-"+s.slice(4,6)+"-"+s.slice(6,8)+"T00:00:00").toISOString();
  return null;
}

export function compareOptions(options){
  return options.map((x,i)=>({
    id:i+1,
    name:sanitizeExternalText(x.name||("Opção "+(i+1)),120),
    pros:Array.isArray(x.pros)?x.pros.map(v=>sanitizeExternalText(v,300)).slice(0,8):[],
    cons:Array.isArray(x.cons)?x.cons.map(v=>sanitizeExternalText(v,300)).slice(0,8):[],
    cost:Number.isFinite(Number(x.cost))?Number(x.cost):null,
    risk:Number.isFinite(Number(x.risk))?Math.max(0,Math.min(10,Number(x.risk))):null
  }));
}

export const externalPolicy={
  sourceIsData:true,
  sourceIsAuthority:false,
  maxBytes:MAX_BYTES,
  allowedDomains:[...ALLOWED_DOMAINS]
};
