const DEFAULT_MODEL="openrouter/auto";
const KEY="isaac-autonomous-openrouter-model";

function getModel(){
  try{return localStorage.getItem(KEY)||window.AUTONOMOUS_OPENROUTER_MODEL||DEFAULT_MODEL}catch(_){return DEFAULT_MODEL}
}

export async function askAI({
  mission,
  state,
  conversation,
  role="ORQUESTRADOR IA",
  phase="deliberacao",
  timeoutMs=23000,
  sessionId=""
}){
  const endpoint=window.AUTONOMOUS_OPENROUTER_ENDPOINT||"/api/ai";
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
    const r=await fetch(endpoint,{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({
        model:getModel(),
        role,
        phase,
        mission,
        state,
        sessionId:sessionId||"isaac-autonomous-"+Date.now(),
        conversation:Array.isArray(conversation)?conversation.slice(-80):[]
      }),
      signal:controller.signal
    });
    const raw=await r.text();
    let parsed={};
    try{parsed=JSON.parse(raw||"{}")}catch(_){throw new Error("gateway_json_invalido")}
    if(!r.ok)throw new Error(parsed.error||("HTTP "+r.status));
    if(!parsed.result||typeof parsed.result!=="object")throw new Error("resposta_ia_invalida");
    return {
      ok:true,
      data:parsed.result,
      model:parsed.model||getModel(),
      usage:parsed.usage||null,
      phase:parsed.phase||phase,
      role:parsed.role||role,
      sessionId:parsed.sessionId||sessionId
    };
  }catch(e){
    return {ok:false,reason:e.name==="AbortError"?"timeout":e.message,phase,role};
  }finally{clearTimeout(timer)}
}

export function setAIModel(model){
  try{
    if(model)localStorage.setItem(KEY,model);
    else localStorage.removeItem(KEY);
  }catch(_){}
}
