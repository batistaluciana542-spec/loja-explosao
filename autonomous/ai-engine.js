const DEFAULT_MODEL="openrouter/auto";
const KEY="isaac-autonomous-openrouter-model";

function getModel(){
  try{return localStorage.getItem(KEY)||window.AUTONOMOUS_OPENROUTER_MODEL||DEFAULT_MODEL}catch(_){return DEFAULT_MODEL}
}

function cleanJson(text){
  const s=String(text||"").trim().replace(/^\`\`\`json\s*/i,"").replace(/^\`\`\`\s*/,"").replace(/\s*\`\`\`$/,"");
  try{return JSON.parse(s)}catch(_){
    const a=s.indexOf("{"),b=s.lastIndexOf("}");
    if(a>=0&&b>a){try{return JSON.parse(s.slice(a,b+1))}catch(__){}}
  }
  return null;
}

export async function askAI({mission,state,conversation,role="ORQUESTRADOR IA",timeoutMs=22000}){
  const endpoint=window.AUTONOMOUS_OPENROUTER_ENDPOINT||"/api/ai";
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeoutMs);
  const system=[
    "Você é o ORQUESTRADOR IA de um núcleo autônomo multiagente.",
    "Trabalhe em português do Brasil.",
    "Analise o estado, gere ideias novas, compare alternativas, critique riscos e proponha uma ação segura.",
    "Não invente fatos, ferramentas, resultados ou ações executadas.",
    "Não revele raciocínio privado passo a passo. Retorne somente conclusões, evidências resumidas, riscos, plano e decisão.",
    "A ação deve ser pequena, reversível e verificável. Se não houver ganho claro, recomende observar.",
    "Responda SOMENTE com JSON válido no formato: {"ideias":[],"evidencias":[],"riscos":[],"plano":[],"decisao":"","criterio_verificacao":"","confianca":0}"
  ].join("\n");
  try{
    const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
      model:getModel(),role,system,mission,state,conversation:conversation.slice(-20)
    }),signal:controller.signal});
    if(!r.ok) throw new Error("HTTP "+r.status);
    const raw=await r.text();
    const parsed=JSON.parse(raw||"{}");
    const candidate=parsed.result||parsed.response||parsed;
    const data=cleanJson(typeof candidate==="string"?candidate:JSON.stringify(candidate));
    if(!data) throw new Error("resposta_ia_invalida");
    return {ok:true,data,model:parsed.model||getModel(),usage:parsed.usage||null};
  }catch(e){
    return {ok:false,reason:e.name==="AbortError"?"timeout":e.message};
  }finally{clearTimeout(timer)}
}

export function setAIModel(model){
  try{
    if(model)localStorage.setItem(KEY,model);
    else localStorage.removeItem(KEY);
  }catch(_){}
}
