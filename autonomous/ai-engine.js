const DEFAULT_ENDPOINT="";
const KEY="isaac-autonomous-ai-endpoint";

export function getAIEndpoint(){
  try{return localStorage.getItem(KEY)||window.AUTONOMOUS_AI_ENDPOINT||DEFAULT_ENDPOINT}catch(_){return DEFAULT_ENDPOINT}
}

function cleanJson(text){
  const s=String(text||"").trim().replace(/^\`\`\`json\s*/i,"").replace(/^\`\`\`\s*/,"").replace(/\s*\`\`\`$/,"");
  try{return JSON.parse(s)}catch(_){
    const a=s.indexOf("{"),b=s.lastIndexOf("}");
    if(a>=0&&b>a){try{return JSON.parse(s.slice(a,b+1))}catch(__){}}
  }
  return null;
}

export async function askAI({mission,state,conversation,role="ORQUESTRADOR IA",timeoutMs=18000}){
  const endpoint=getAIEndpoint();
  if(!endpoint) return {ok:false,reason:"endpoint_nao_configurado"};
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeoutMs);
  const system=[
    "Você é o ORQUESTRADOR IA de um núcleo autônomo multiagente.",
    "Trabalhe em português do Brasil.",
    "Você pode analisar o estado, gerar ideias, comparar alternativas, planejar, criticar e sugerir uma ação segura.",
    "Não invente fatos, ferramentas, resultados ou ações executadas.",
    "Não revele raciocínio privado passo a passo. Retorne apenas conclusões, evidências resumidas, riscos, plano e decisão.",
    "A ação deve ser pequena, reversível e verificável. Se não houver ganho claro, recomende observar.",
    "Responda SOMENTE com JSON válido no formato: {"ideias":[],"evidencias":[],"riscos":[],"plano":[],"decisao":"","criterio_verificacao":"","confianca":0}"
  ].join("\n");
  const body={
    role,
    system,
    mission,
    state,
    conversation:conversation.slice(-20)
  };
  try{
    const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:controller.signal});
    if(!r.ok) throw new Error("HTTP "+r.status);
    const raw=await r.text();
    const data=cleanJson(raw)||cleanJson(JSON.stringify(JSON.parse(raw||"{}").result||JSON.parse(raw||"{}").response||JSON.parse(raw||"{}")));
    if(!data) throw new Error("resposta_ia_invalida");
    return {ok:true,data};
  }catch(e){
    return {ok:false,reason:e.name==="AbortError"?"timeout":e.message};
  }finally{clearTimeout(timer)}
}

export function setAIEndpoint(url){
  try{
    if(url)localStorage.setItem(KEY,url);
    else localStorage.removeItem(KEY);
  }catch(_){}
}
