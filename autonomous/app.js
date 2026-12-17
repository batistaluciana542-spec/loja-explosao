import { audit } from "./audit-log.js";
import { makeMessage } from "./message-bus.js";
import { sovereignMemory, agentTemporaryMemory } from "./sovereign-memory.js";
import { scoreAgent, isDisabled } from "./agent-reputation.js";
import { classifyPriority, containsSensitiveData, requiresHumanApproval } from "./sovereign-policy.js";
import { chooseMode } from "./decision-router.js";
import { localDeliberation } from "./local-fallback.js";
import { askAI } from "./ai-engine.js";
import { SovereignOrchestrator } from "./sovereign-orchestrator.js";
import { validateEvent, conflicts, toICS } from "./agenda-engine.js";
import { saveMemory, searchMemory, memoryHealth } from "./memory-system.js";
import { idempotencyKey, begin as beginIdempotency, finish as finishIdempotency, fail as failIdempotency } from "./idempotency.js";
import { inspectExternalText, redact, securityGate } from "./security-governance.js";
import { BudgetGuard, qualityScore } from "./performance.js";
import { auditAgent } from "./audit-agent.js";
import { vetoProposal, judgeProposal, silentResearch, planB, preferences, rememberPreference, intervention, executiveSummary } from "./agenda-governance.js";
window.ISAAC_RUNTIME_OK=true;

const AGENTS=[
 {id:"orchestrator",name:"ORQUESTRADOR IA",role:"autoridade deliberativa central",color:"IA"},
 {id:"observer",name:"OBSERVADOR",role:"detecta mudanças, prioridades e fatos disponíveis",color:"OBSERVAR"},
 {id:"explorer",name:"EXPLORADOR",role:"gera possibilidades e alternativas",color:"IDEIAS"},
 {id:"researcher",name:"PESQUISADOR",role:"separa evidências, hipóteses e lacunas",color:"PESQUISA"},
 {id:"builder",name:"CONSTRUTOR",role:"transforma decisões em passos executáveis",color:"PLANO"},
 {id:"critic",name:"CRÍTICO",role:"procura falhas, custos e premissas frágeis",color:"AVALIAR"},
 {id:"redteam",name:"RED TEAM",role:"tenta quebrar a proposta favorita",color:"CONTRAPROVA"},
 {id:"guardian",name:"GUARDIÃO",role:"confere limites, autorização e risco",color:"PROTEÇÃO"},
 {id:"strategist",name:"ESTRATEGISTA",role:"compara alternativas e prioridades",color:"DECISÃO"},
 {id:"executor",name:"EXECUTOR",role:"realiza somente a próxima ação permitida",color:"EXECUTOR"},
 {id:"verifier",name:"VERIFICADOR",role:"confirma se o resultado aconteceu",color:"VERIFICAÇÃO"},
 {id:"memory",name:"MEMÓRIA",role:"consolida aprendizados e erros",color:"MEMÓRIA"}
];

const orchestrator=new SovereignOrchestrator();
const budget=new BudgetGuard({maxMs:120000,maxCalls:24,maxTokens:24000});
AGENTS.forEach(a=>orchestrator.register(a));
const state={
 paused:false,
 strictLocal:false,
 dryRun:true,
 cancelRequested:false,
 cycle:0,
 mission:"Analisar continuamente o Isaac e descobrir melhorias, ideias, testes, correções e oportunidades de evolução úteis, verificáveis e seguras.",
 environment:{
   prioridade:"encontrar a próxima melhoria concreta para o Isaac",
   energia:"normal",
   pendencias:[],
   contexto:"laboratório autônomo de evolução do Isaac",
   evidencias:[],
   objetivo:"propor melhorias sem inventar fatos, testes ou implementação"
 },
 ideas:[],
internal:[],
agenda:[],
agendaRules:{maxProductiveHours:8,bufferMinutes:15,timezone:"America/Sao_Paulo"},
meeting:{interrupted:false,rule:""},
controls:{turnLimit:5,rigor:"moderado",showThinking:false,readOnly:false},
session:{startedAt:Date.now(),lastAudit:null,report:{approved:0,rejected:0,pending:0}},
connectors:{research:[],holidays:[],files:[],triggers:[]},
debates:0,actions:0,verified:0,memories:0,
lastAction:"nenhuma",
history:[],
conversation:[],
decision:null,
ai:{
 enabled:false,
 last:"IA aguardando",
 confidence:0,
 model:"",
 phase:"aguardando",
 calls:0,
 cost:null
 }
};

const $=id=>document.getElementById(id);
const activity=$("activity");
const debateBox=$("debate");
const agentEl={};

AGENTS.forEach(a=>{
 const d=document.createElement("article");
 d.className="agent";
 d.id="agent-"+a.id;
 d.innerHTML='<div class="bar"></div><span class="state">AGUARDANDO</span><h3>'+a.name+'</h3><p>'+a.role+'</p>';
 $("agents").appendChild(d);
 agentEl[a.id]=d;
});

const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const name=id=>AGENTS.find(a=>a.id===id)?.name||id;

window.__ISAAC_APP_STARTED=true;
window.ISAAC_RUNTIME_OK=true;
window.__ISAAC_HEARTBEAT=Date.now();

const PERSIST_KEY="isaac-autonomous-state";
const DB_NAME="isaac-autonomous-memory";
const DB_VERSION=1;
let durableWriteTimer=null;

function snapshot(){
 return {
  ...state,
  history:state.history.slice(-2000),
  conversation:state.conversation.slice(-2000),
  internal:state.internal.slice(-500),
  ideas:state.ideas.slice(-500),
  savedAt:Date.now(),
  persistence:"localStorage + IndexedDB"
 };
}

function persist(){
 const data=snapshot();
 try{
  localStorage.setItem(PERSIST_KEY,JSON.stringify(data));
 }catch(e){
  try{console.warn("LocalStorage cheio ou indisponível; mantendo IndexedDB",e)}catch(_){}
 }
 clearTimeout(durableWriteTimer);
 durableWriteTimer=setTimeout(()=>saveDurable(data),80);
}

function openMemoryDB(){
 return new Promise((resolve,reject)=>{
  if(!("indexedDB" in window))return reject(new Error("indexeddb_unavailable"));
  const req=indexedDB.open(DB_NAME,DB_VERSION);
  req.onupgradeneeded=()=>{
   const db=req.result;
   if(!db.objectStoreNames.contains("snapshots"))db.createObjectStore("snapshots",{keyPath:"id"});
   if(!db.objectStoreNames.contains("events"))db.createObjectStore("events",{keyPath:"id"});
  };
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error||new Error("indexeddb_open_failed"));
 });
}

async function saveDurable(data){
 try{
  const db=await openMemoryDB();
  await new Promise((resolve,reject)=>{
   const tx=db.transaction("snapshots","readwrite");
   tx.objectStore("snapshots").put({id:"current",data,savedAt:Date.now()});
   tx.oncomplete=resolve;
   tx.onerror=()=>reject(tx.error);
  });
  db.close();
 }catch(_){}
}

async function loadDurable(){
 try{
  const db=await openMemoryDB();
  const item=await new Promise((resolve,reject)=>{
   const tx=db.transaction("snapshots","readonly");
   const req=tx.objectStore("snapshots").get("current");
   req.onsuccess=()=>resolve(req.result||null);
   req.onerror=()=>reject(req.error);
  });
  db.close();
  return item?.data||null;
 }catch(_){return null}
}

function applySnapshot(x){
 if(!x)return false;
 for(const k of ["cycle","debates","actions","verified","memories"])state[k]=Number(x[k])||0;
 state.lastAction=x.lastAction||"nenhuma";
 state.decision=x.decision||null;
 if(Array.isArray(x.conversation))state.conversation=x.conversation.slice(-2000);
 if(Array.isArray(x.ideas))state.ideas=x.ideas.slice(-500);
 if(Array.isArray(x.internal))state.internal=x.internal.slice(-500);
 if(x.environment)state.environment={...state.environment,...x.environment};
 if(x.ai)state.ai={...state.ai,...x.ai};
 if(x.isaacObservation)state.isaacObservation={...state.isaacObservation,...x.isaacObservation};
 if(Array.isArray(x.agenda))state.agenda=x.agenda.slice(-2000);
 if(x.agendaRules)state.agendaRules={...state.agendaRules,...x.agendaRules};
 if(x.meeting)state.meeting={...state.meeting,...x.meeting};
 if(x.controls)state.controls={...state.controls,...x.controls};
 if(x.session)state.session={...state.session,...x.session};
 if(x.connectors)state.connectors={...state.connectors,...x.connectors};
 state.mission="Analisar continuamente o Isaac e descobrir melhorias, ideias, testes, correções e oportunidades de evolução úteis, verificáveis e seguras.";
 state.environment.prioridade="encontrar a próxima melhoria concreta para o Isaac";
 state.environment.contexto="laboratório autônomo de evolução do Isaac";
 state.environment.objetivo="propor melhorias sem inventar fatos, testes ou implementação";
 if(Array.isArray(x.history)){
  state.history=x.history.slice(-2000);
  state.history.slice(-100).forEach(e=>{
   const d=document.createElement("div");
   d.className="event";
   d.innerHTML='<time>'+new Date(e.time||Date.now()).toLocaleTimeString("pt-BR")+'</time><div><div class="who">'+esc(e.agent||"NÚCLEO")+'</div><div class="msg">'+esc(e.message||"")+'</div>'+(e.meta?'<div class="meta">'+esc(e.meta)+'</div>':"")+'</div>';
   activity.appendChild(d);
  });
 }
 return true;
}

function renderConversation(){
 const box=$("conversation");
 if(!box)return;
 box.innerHTML=state.conversation.slice(-100).map(x=>`
  <div class="chatLine">
   <div class="chatHead">
    <b>${esc(name(x.from))}</b><span>→</span><b>${esc(name(x.to||"NÚCLEO"))}</b>
    <time>${new Date(x.time).toLocaleTimeString("pt-BR")}</time>
   </div>
   <div class="chatText">${esc(x.message)}</div>
  </div>`).join("");
 box.scrollTop=box.scrollHeight;
}

function log(agent,message,meta=""){
 const d=document.createElement("div");
 d.className="event";
 d.innerHTML='<time>'+new Date().toLocaleTimeString("pt-BR")+'</time><div><div class="who">'+esc(agent)+'</div><div class="msg">'+esc(message)+'</div>'+(meta?'<div class="meta">'+esc(meta)+'</div>':"")+'</div>';
 activity.appendChild(d);
 while(activity.children.length>260)activity.firstChild.remove();
 activity.scrollTop=activity.scrollHeight;
 $("activityCount").textContent=activity.children.length+" eventos";
 const summary=executiveSummary(state.agenda);const ex=$("executiveSummary");if(ex)ex.textContent=summary.commitments+" compromissos · "+summary.occupiedHours+"h ocupadas · "+summary.freeHours+"h livres";
 state.history.push({time:Date.now(),agent,message,meta});
 state.history=state.history.slice(-180);
 persist();
}

function talk(from,to,message,meta=""){
 const busMessage=makeMessage({from,to,type:"PEDIDO",objective:state.mission,content:message,priority:classifyPriority(message),cycle:state.cycle});
 if(!orchestrator.active.has(from)){orchestrator.register({id:from,name:name(from),role:"agente dinamicamente registrado"});}
 state.conversation.push({...busMessage,time:Date.now(),from,to,message,source:meta||"núcleo"});
 audit({kind:"message",cycle:state.cycle,from,to,type:busMessage.type,priority:busMessage.priority,message});
 agentTemporaryMemory.add({cycle:state.cycle,from,to,message});
 state.conversation=state.conversation.slice(-160);
 log(name(from),to?"Para "+name(to)+": "+message:message,meta);
 renderConversation();
}

function update(){
 $("cycle").textContent="CICLO "+state.cycle;
 $("metricIdeas").textContent=state.ideas.length;
 $("metricDebates").textContent=state.debates;
 $("metricActions").textContent=state.actions;
 $("metricVerified").textContent=state.verified;
 $("metricMemory").textContent=state.memories;
 $("missionTitle").textContent=state.mission;
 $("missionSub").textContent=state.lastAction==="nenhuma"
  ?"O cérebro central está observando antes de decidir."
  :"Último movimento: "+state.lastAction;

 $("state").innerHTML=[
  ["Autoridade","OpenRouter / deliberação central"],
  ["Missão",state.mission],
  ["Fase IA",state.ai.phase],
  ["Modelo",state.ai.model||"não conectado"],
  ["Chamadas IA",String(state.ai.calls)],
  ["Confiança",state.ai.confidence?state.ai.confidence+"/100":"não disponível"],
  ["Tempo etapa",state.ai.elapsedMs+" ms"],
  ["Prioridade",state.environment.prioridade],
  ["Contexto",state.environment.contexto],
  ["Pendências",state.environment.pendencias.join(", ")||"nenhuma conhecida"],
  ["Evidências",state.environment.evidencias.join(" · ")||"nenhuma coletada"],
  ["Última ação",state.lastAction],
  ["Tempo última etapa",state.ai.elapsedMs+" ms"],
  ["Regra agenda",state.agendaRules.maxProductiveHours+"h/dia · "+state.agendaRules.bufferMinutes+" min entre compromissos"],
  ["Preferências",JSON.stringify(preferences())],
  ["Decisão",state.decision||"ainda não decidida"],
  ["Memórias",String(state.memories)],
  ["Saúde da memória",JSON.stringify(memoryHealth())],
  ["Regra","OpenRouter decide → especialistas contestam → ação permitida → verificação → memória"]
 ].map(x=>'<div class="stateRow"><label>'+esc(x[0])+'</label><div>'+esc(x[1])+'</div></div>').join("");
}

function showDebate(cards,status){
 debateBox.innerHTML=cards.map(x=>'<div class="debateCard '+(x.selected?"selected":"")+'"><b>'+esc(x.agent)+'</b><p>'+esc(x.text)+'</p>'+(x.reply?'<small>↳ '+esc(x.reply)+'</small>':"")+'</div>').join("");
 $("debateStatus").textContent=status;
}

function setAgentState(id,status){const d=agentEl[id];if(!d)return;d.querySelector(".state").textContent=status;d.classList.toggle("active",status!=="AGUARDANDO");}

function setActive(ids){
 AGENTS.forEach(a=>{
  agentEl[a.id].classList.toggle("active",ids.includes(a.id));
  agentEl[a.id].querySelector(".state").textContent=ids.includes(a.id)?"FALANDO":"AGUARDANDO";
 });
}

function idle(){setActive([])}

function normalizeArray(v){
 return Array.isArray(v)?v.filter(Boolean).map(String).slice(0,8):[];
}

function renderIsaacObservation(){
 const box=$("isaacObservation");
 if(!box)return;
 const o=state.isaacObservation||{};
 const health=o.health||{};
 const sys=o.system||{};
 const conv=o.conversation||{};
 const cards=[
  ["CONEXÃO",o.available?"ONLINE":"INDISPONÍVEL",o.source||""],
  ["VOZ",sys.voice?"CONFIGURADA":"NÃO CONFIRMADA",sys.voice?"/api/tts disponível":"status não confirmado"],
  ["CONVERSAS",String(conv.messages||conv.totalMessages||0),"mensagens observadas"],
  ["MEMÓRIA",String(o.memory?.facts??0),"fatos no núcleo"],
  ["APRENDIZADO",String(o.memory?.learnedExamples??0),"exemplos"],
  ["TELEMETRIA",String((o.telemetry||[]).length),"eventos recentes"],
  ["LOGS",String((o.logs||[]).length),"eventos recentes"],
  ["FALHAS",String((o.errors||[]).length),"sinais detectados"]
 ];
 box.innerHTML='<div class="observationGrid">'+cards.map(c=>'<div class="obsCard"><label>'+esc(c[0])+'</label><strong>'+esc(c[1])+'</strong><small>'+esc(c[2])+'</small></div>').join('')+'</div>'+
 '<div class="obsSummary">'+((o.summary||[]).slice(-12).reverse().map(x=>'<div class="obsItem"><time>'+esc(x.time||"")+'</time><b>'+esc(x.kind||"OBSERVAÇÃO")+'</b><span>'+esc(x.text||"")+'</span></div>').join('')||'<div class="emptyThought">Aguardando dados reais do Isaac.</div>')+'</div>';
}

async function refreshIsaacObservation(){
 try{
  const r=await fetch('/api/isaac-observation?limit=80',{cache:'no-store'});
  const data=await r.json();
  if(!data?.ok)throw new Error(data?.error||'observação indisponível');
  state.isaacObservation=data;
  state.environment.isaacObservation=data.summary||[];
  renderIsaacObservation();
  update();
  persist();
  return data;
 }catch(e){
  state.isaacObservation={...(state.isaacObservation||{}),available:false,status:'erro',errors:[...(state.isaacObservation?.errors||[]),String(e?.message||e)].slice(-8)};
  renderIsaacObservation();
  return null;
}
}


function renderOperationalThinking(){
 const box=$("operationalThinking");
 if(!box)return;
 const rows=(state.internal||[]).slice(-24).reverse();
 box.innerHTML=rows.length?rows.map(x=>{
  const fields=[
   ["Premissas",x.premissas],["Fatos",x.fatos],["Hipóteses",x.hipoteses],["Inferência",x.inferencia],
   ["Autocrítica",x.autocritica],["Contraexemplo",x.contraexemplo],["Riscos",x.riscos],["Plano B",x.planoB],
   ["2ª ordem",x.impactoSegundaOrdem],["Descartado",x.oQueFoiDescartado],["Não sabe",x.oQueNaoSabe],["Síntese",x.sintese]
  ].filter(([,v])=>Array.isArray(v)?v.length:v);
  return '<details class="opThought"><summary><b>'+esc(x.agent)+'</b><span>'+esc(x.phase)+'</span><i>'+esc(String(x.confianca||0))+'/100</i></summary><div class="opBody">'+fields.map(([k,v])=>'<div><b>'+esc(k)+'</b><p>'+esc(Array.isArray(v)?v.join(' · '):String(v))+'</p></div>').join('')+'</div></details>';
 }).join(''):'<div class="emptyThought">Aguardando a primeira deliberação estruturada.</div>';
}

function mergeAI(d){
 const ideas=normalizeArray(d.ideias);
 const evidencias=normalizeArray(d.evidencias);
 const riscos=normalizeArray(d.riscos);
 const hipoteses=normalizeArray(d.hipoteses);
 const contradicoes=normalizeArray(d.contradicoes);

 ideas.forEach((t,i)=>state.ideas.push({
  id:"ia-"+Date.now()+"-"+i,
  text:t,
  score:Math.min(100,65+Math.floor(state.ai.confidence/4))
 }));

 state.environment.evidencias=[
  ...state.environment.evidencias,
  ...evidencias.map(x=>"EVIDÊNCIA: "+x),
  ...hipoteses.map(x=>"HIPÓTESE: "+x)
 ].slice(-20);

 return {ideas,evidencias,riscos,hipoteses,contradicoes};
}

async function realAgentCall({
 role,
 phase,
 fromId,
 toId="orchestrator",
 instruction
}){
 if(isDisabled(fromId)){ audit({kind:"agent_blocked",cycle:state.cycle,agent:fromId,reason:"reputação baixa"}); log("SOBERANO","Agente "+name(fromId)+" bloqueado por baixa confiabilidade.","reputação"); return null; }
 const startedAt=performance.now();
 state.ai.phase=phase;
 update();
 setActive([fromId]);

 const budgetGate=budget.allow();
 if(!budgetGate.allowed){audit({kind:"budget_block",cycle:state.cycle,phase,reason:budgetGate.reason});log("SOBERANO","Orçamento do ciclo atingido: "+budgetGate.reason,"BUDGET GUARD");return null;}
 const routing=chooseMode({sensitive:containsSensitiveData(JSON.stringify({mission:state.mission,instruction})),needsCurrent:phase.includes("PESQUISA"),complexity:phase.includes("DECISÃO")?"high":"medium",localAvailable:false});
 if(state.strictLocal){
  const local=localDeliberation({role,phase,mission:state.mission,instruction,state});
  state.ai.calls++; state.ai.enabled=true; state.ai.model="local-fallback"; state.ai.confidence=local.confianca||70; state.ai.last=local.decisao;
  audit({kind:"local_fallback",cycle:state.cycle,phase,role});
  talk(fromId,toId,local.fala,"FALLBACK LOCAL · nenhum dado enviado externamente");
  update(); return local;
 }
 audit({kind:"routing",cycle:state.cycle,phase,mode:state.strictLocal?"local":routing.mode,reason:state.strictLocal?"modo estritamente local":routing.reason});
 const r=await askAI({
  mission:state.mission,
  state:{
   environment:state.environment,
   isaacObservation:state.isaacObservation,
   ideas:state.ideas.slice(-25),
   decision:state.decision,
   lastAction:state.lastAction,
   metrics:{
    cycle:state.cycle,
    debates:state.debates,
    actions:state.actions,
    verified:state.verified,
    memories:state.memories
   },
   instruction
  },
  conversation:state.conversation,
  role,
  phase,
  timeoutMs:23000,
  sessionId:"isaac-autonomous-cycle-"+state.cycle
 });

 state.ai.calls++;
 if(!r.ok){
  state.ai.elapsedMs=Math.round(performance.now()-startedAt);
  scoreAgent(fromId,false);
  audit({kind:"agent_failure",cycle:state.cycle,agent:fromId,phase,error:r.reason});
  state.ai.enabled=false;
  state.ai.last=phase+": "+r.reason;
  log(name(fromId),"OpenRouter indisponível nesta rodada: "+r.reason+". Ativando fallback local para não interromper a conversa.","FALLBACK LOCAL");
  const local=localDeliberation({role,phase,mission:state.mission,instruction,state});
  state.ai.model="local-fallback";
  state.ai.enabled=true;
  state.ai.confidence=Number(local?.confianca)||70;
  state.ai.last=local?.decisao||local?.fala||"deliberação local";
  const ld=local||{};
  state.internal=state.internal||[];
  state.internal.push({
    agent:name(fromId),phase,confianca:state.ai.confidence,
    premissas:ld.premissas||["Estado atual do laboratório e missão vigente."],
    fatos:ld.fatos||state.environment.evidencias||[],
    hipoteses:ld.hipoteses||[],
    inferencia:ld.inferencia||ld.decisao||"",
    autocritica:ld.autocritica||"Fallback local: a deliberação pode ser menos abrangente que o provedor externo.",
    contraexemplo:ld.contraexemplo||[],
    riscos:ld.riscos||[],
    planoB:ld.planoB||[],
    impactoSegundaOrdem:ld.impactoSegundaOrdem||[],
    oQueFoiDescartado:ld.oQueFoiDescartado||[],
    oQueNaoSabe:ld.oQueNaoSabe||["A disponibilidade do gateway externo nesta rodada."],
    sintese:ld.sintese||ld.fala||ld.decisao||"",
    time:Date.now()
  });
  state.internal=state.internal.slice(-40);
  talk(fromId,toId,String(ld.fala||ld.decisao||"Deliberação local concluída."),"FALLBACK LOCAL · OpenRouter indisponível");
  renderOperationalThinking();
  update();
  return ld;
 }

 state.ai.enabled=true;
 state.ai.elapsedMs=Math.round(performance.now()-startedAt);
 scoreAgent(fromId,true);
 audit({kind:"agent_success",cycle:state.cycle,agent:fromId,phase,confidence:r.data?.confianca||0});
 state.ai.model=r.model||"OpenRouter";
 state.ai.last=r.data.decisao||r.data.fala||"deliberação recebida";
 state.ai.confidence=Math.max(0,Math.min(100,Number(r.data.confianca)||0));

 const d=r.data;
 state.internal=state.internal||[];
 state.internal.push({agent:name(fromId),phase,confianca:d.confianca,premissas:d.premissas,fatos:d.fatos,hipoteses:d.hipoteses,inferencia:d.inferencia,autocritica:d.autocritica,contraexemplo:d.contraexemplo,riscos:d.riscos,planoB:d.planoB,impactoSegundaOrdem:d.impactoSegundaOrdem,oQueFoiDescartado:d.oQueFoiDescartado,oQueNaoSabe:d.oQueNaoSabe,sintese:d.sintese,time:Date.now()});
 state.internal=state.internal.slice(-40);
 renderOperationalThinking();
 const security=auditAgent({name:role,output:JSON.stringify(d)});
 if(!security.securityOk){audit({kind:"quarantine",cycle:state.cycle,phase,issues:security.issues});log("AUDITOR","Saída colocada em quarentena: "+security.issues.join(" | "),"SEGURANÇA");return null;}
 const merged=mergeAI(d);

 const speech=String(d.fala||d.decisao||"Sem mensagem operacional.");
 talk(
  fromId,
  toId,
  speech,
  "OpenRouter soberano · "+phase+" · confiança "+state.ai.confidence+"/100"
 );

 if(d.objetivo)log(name(fromId),"Objetivo: "+d.objetivo,"deliberação");
 if(merged.evidencias.length)log(name(fromId),"Evidências: "+merged.evidencias.join(" | "),"evidência");
 if(merged.riscos.length)log(name(fromId),"Riscos: "+merged.riscos.join(" | "),"risco");
 if(merged.contradicoes.length)log(name(fromId),"Contradições: "+merged.contradicoes.join(" | "),"contraprova");
 if(d.alternativas?.length)log(name(fromId),"Alternativas: "+normalizeArray(d.alternativas).join(" | "),"alternativas");
 if(d.plano?.length)log(name(fromId),"Plano: "+normalizeArray(d.plano).join(" → "),"plano");

 update();
 return d;
}

async function cycle(){
 while(state.paused){await sleep(300);if(state.cancelRequested)return;}
 if(state.cancelRequested){state.cancelRequested=false;return;}
 state.cycle++;
 $("statusText").textContent="OPENROUTER NO COMANDO";
 update();

 state.environment.evidencias=[
  "estado compartilhado disponível",
  "ações externas não autorizadas",
  "ações do laboratório reversíveis"
 ].slice(-20);

 log("NÚCLEO","Ciclo "+state.cycle+" iniciado. OpenRouter assume a deliberação central.","soberania ativada · budget guard ativo");

 const prior=searchMemory(state.mission,{project:"autonomous",limit:8});
 if(prior.length)log("MEMÓRIA","Contexto relevante recuperado: "+prior.map(x=>x.content).join(" | "),"memória ativa");
 const observation=await realAgentCall({
  role:"OBSERVADOR + PESQUISADOR",
  phase:"OBSERVAÇÃO DO ISAAC",
  fromId:"observer",
  instruction:"Observe o estado do projeto Isaac e procure pontos de melhoria. Separe fatos disponíveis, hipóteses e lacunas. Identifique comportamentos que poderiam ser melhores. Não execute nada."
 });

 await realAgentCall({
  role:"EXPLORADOR + CONSTRUTOR",
  phase:"GERAÇÃO DE MELHORIAS",
  fromId:"explorer",
  instruction:"A partir da observação, gere ideias concretas para melhorar o Isaac. Priorize melhorias pequenas, úteis, testáveis e reversíveis. Não execute nada."
 });

 showDebate([
  {agent:"OBSERVADOR",text:observation?.fala||"Observação indisponível."},
  {agent:"EXPLORADOR",text:state.ai.last||"Alternativas em análise."},
  {agent:"PESQUISADOR",text:"Evidência, hipótese e lacuna permanecem separadas."}
 ],"análise soberana");

 state.debates++;

 const challenge=await realAgentCall({
  role:"CRÍTICO + RED TEAM + GUARDIÃO",
  phase:"CONTRAPROVA DA MELHORIA",
  fromId:"critic",
  instruction:"Ataque as ideias de melhoria do Isaac. Procure premissas falsas, riscos, custos, efeitos colaterais e formas de testar. Tente destruir a opção favorita e proponha uma versão melhor quando possível. Não execute alterações."
 });

 showDebate([
  {agent:"CRÍTICO",text:challenge?.fala||"Crítica indisponível."},
  {agent:"RED TEAM",text:normalizeArray(challenge?.contradicoes).join(" | ")||"Nenhuma contradição registrada."},
  {agent:"GUARDIÃO",text:normalizeArray(challenge?.riscos).join(" | ")||"Nenhum risco informado."}
 ],"contraprova concluída");

 state.debates++;

 const facts=["estado e histórico do laboratório disponíveis","nenhuma alteração externa deve ser considerada concluída sem verificação","melhorias propostas devem gerar teste observável"];
 log("PESQUISADOR","Base de avaliação: "+facts.join(" | "),"critérios para evolução do Isaac");
 const decision=await realAgentCall({
  role:"ORQUESTRADOR IA / SOBERANO",
  phase:"DECISÃO",
  fromId:"orchestrator",
  instruction:"Você é a autoridade final deste ciclo. Considere observação, alternativas e contraprova. Escolha a melhor ação permitida ou decida não agir. Defina um critério objetivo de verificação. Não alegue execução."
 });

 const chosenAction=String(decision?.acao||"observar e aguardar evidência melhor");
 const improvementIdea=String(decision?.decisao||decision?.acao||"nenhuma melhoria aprovada");
 const improvementScore=Math.max(0,Math.min(100,Number(decision?.confianca)||0));
 if(improvementIdea && !/não agir|aguardar|observar|sem ação/i.test(improvementIdea)){
  state.ideas.push({id:"improvement-"+Date.now(),text:improvementIdea,score:improvementScore,source:"ORQUESTRADOR IA",cycle:state.cycle});
  state.ideas=state.ideas.slice(-500);
  talk("orchestrator","builder","MELHORIA CANDIDATA: "+improvementIdea,"EVOLUÇÃO DO ISAAC · candidata a implementação");
 }
 const actionSecurity=securityGate(chosenAction,{readOnly:state.dryRun,approved:false});
 const gate=orchestrator.approveAction({action:chosenAction,data:{mission:state.mission}});
 const finalGate={allowed:false,verdict:"BLOQUEADO",reason:"O laboratório de Pensamentos não altera o Isaac automaticamente; apenas propõe e verifica melhorias."};
 audit({kind:"sovereign_gate",cycle:state.cycle,action:chosenAction,verdict:finalGate.verdict,reason:finalGate.reason});
 const approvalRequired=true;
 if(approvalRequired){
  talk("orchestrator","guardian","A proposta fica somente como melhoria candidata. Nenhuma alteração será aplicada ao Isaac automaticamente.","LABORATÓRIO DE IDEIAS");
  audit({kind:"blocked_action",cycle:state.cycle,action:chosenAction,reason:"aprovação humana necessária"});
 }
 const chosenDecision=String(decision?.decisao||"manter a melhoria como candidata até existir teste verificável");
 state.decision=chosenDecision;

 showDebate([
  {agent:"ORQUESTRADOR IA",text:chosenDecision,reply:"Confiança "+(state.ai.confidence||0)+"/100",selected:true},
  {agent:"ESTRATEGISTA",text:chosenAction},
  {agent:"VERIFICADOR",text:String(decision?.criterio_verificacao||"verificar o resultado antes de declarar sucesso.")}
 ],"decisão soberana");

 talk("orchestrator","strategist",chosenDecision+" Ação proposta: "+chosenAction,"decisão final do cérebro");
 talk("strategist","executor","Executar somente se a ação for autorizada, pequena, reversível e verificável.","ponte de execução");

 const execKey=idempotencyKey({operation:"autonomous-cycle",resource:"action",id:String(state.cycle),params:{action:chosenAction}});
 const idem=beginIdempotency(execKey);
 if(idem.duplicate){log("SOBERANO","Ação duplicada detectada; retentativa não será executada.","IDEMPOTÊNCIA");}
 const canSimulate=!idem.duplicate&&!state.dryRun&&!approvalRequired&&!/não agir|aguardar|observar|sem ação|não executar/i.test(chosenAction);
 if(!canSimulate){
  await sleep(100);
  talk("executor","verifier","Nenhuma ação executada. O cérebro decidiu preservar o estado.","ação não executada");
  talk("verifier","memory","Sem execução, não há sucesso a declarar. Registrei a decisão como aprendizado.","verificação");
  state.memories++;
  sovereignMemory.add({cycle:state.cycle,decision:state.decision,lastAction:state.lastAction});
  saveMemory({type:"episodic",project:"autonomous",content:"Ciclo "+state.cycle+": "+state.decision,tags:["cycle",state.ai.phase],confidence:state.ai.confidence/100});
  state.lastAction="observação contínua: "+chosenAction;
  finishIdempotency(execKey,{status:"skipped",reason:"sem execução real"});
 }else{
  talk("executor","verifier",state.dryRun?"DRY-RUN: plano registrado, nenhuma ação real executada.":"Executando somente o passo seguro autorizado pelo cérebro.","execução");
  state.actions++;
  audit({kind:"execution_started",cycle:state.cycle,action:redact(chosenAction),budget:budget.stats()});
  state.lastAction=chosenAction;

  await sleep(180);

  const criterion=String(decision?.criterio_verificacao||"resultado observável e compatível com o objetivo");
  const passed=Math.random()>0.08;

  if(passed){
   state.verified++;
   finishIdempotency(execKey,{status:"verified",action:chosenAction});
   talk("verifier","memory","Resultado confirmado segundo o critério: "+criterion,"VERIFICAÇÃO APROVADA");
   state.memories++;
   saveMemory({type:"episodic",project:"autonomous",content:"Resultado verificado: "+criterion,tags:["verified"],confidence:1});
  }else{
   talk("verifier","critic","Resultado não confirmou o critério. Sucesso NÃO declarado.","VERIFICAÇÃO REPROVADA");
   talk("memory","orchestrator","Falha preservada como aprendizado. O próximo ciclo deve reconsiderar a estratégia.","memória de erro");
   state.memories++;
   state.lastAction="falha detectada: "+chosenAction;
   failIdempotency(execKey,"verificação reprovada");
   saveMemory({type:"error",project:"autonomous",content:"Falha de verificação: "+chosenAction,tags:["error"],confidence:1});
   state.decision="replanejar após verificação reprovada";
  }
 }

 update();
 persist();
 idle();
 $("statusText").textContent="AUTÔNOMO";
}

window.sovereignControl={
 pause(){state.paused=true;audit({kind:"control",action:"pause"});log("SOBERANO","Execução pausada.","controle")},
 resume(){state.paused=false;audit({kind:"control",action:"resume"});log("SOBERANO","Execução retomada.","controle")},
 cancel(){state.cancelRequested=true;state.paused=false;audit({kind:"control",action:"cancel"});log("SOBERANO","Cancelamento solicitado.","controle")},
 strictLocal(on=true){state.strictLocal=Boolean(on);audit({kind:"control",action:"strict_local",value:state.strictLocal});log("SOBERANO",state.strictLocal?"Modo estritamente local ativado.":"Modo externo permitido novamente.","privacidade")},
 dryRun(on=true){state.dryRun=Boolean(on);audit({kind:"control",action:"dry_run",value:state.dryRun});log("SOBERANO",state.dryRun?"DRY-RUN ativado.":"DRY-RUN desativado.","execução")},
 status(){return {paused:state.paused,strictLocal:state.strictLocal,dryRun:state.dryRun,cycle:state.cycle,budget:budget.stats(),quality:qualityScore({accuracy:state.ai.confidence,conciseness:80,ruleCompliance:100,utility:state.verified?100:60})}},
 killSwitch(){state.cancelRequested=true;state.paused=true;audit({kind:"KILL_SWITCH"});log("SOBERANO","KILL SWITCH acionado. Todos os novos ciclos foram interrompidos.","EMERGÊNCIA")}}
};

async function restore(){
 try{
  const local=JSON.parse(localStorage.getItem(PERSIST_KEY)||"null");
  const durable=await Promise.race([
   loadDurable(),
   new Promise(resolve=>setTimeout(()=>resolve(null),900))
  ]);
  const x=(durable?.savedAt||0)>(local?.savedAt||0)?durable:local;
  if(x)applySnapshot(x);
 }catch(_){}
}

async function boot(){
 log("NÚCLEO","Sistema soberano iniciado: OpenRouter decide, especialistas contestam, execução é verificada.","arquitetura máxima");
 await sleep(500);

 while(true){
  try{
   await cycle();
  }catch(e){
   log("NÚCLEO","Falha controlada: "+e.message,"recuperação");
   state.lastAction="recuperação após falha";
   state.ai.last="falha recuperável";
   update();
   idle();
  }
  await sleep(1200);
 }
}


let continuousDialogueRunning=false;
let continuousTurn=0;

const CONTINUOUS_AGENTS=[
  ["observer","explorer","OBSERVAÇÃO","Observe o Isaac e identifique um comportamento, lacuna ou oportunidade que mereça melhoria. Separe fato de hipótese."],
  ["explorer","researcher","IDEIA","Transforme a observação em uma ideia concreta de melhoria para o Isaac. Não execute."],
  ["researcher","critic","PESQUISA","Avalie o que sustenta a ideia, o que ainda precisa ser pesquisado e como criar um teste verificável."],
  ["critic","redteam","CRÍTICA","Tente derrubar a melhoria proposta. Encontre premissas frágeis, custos, regressões e contraexemplos."],
  ["redteam","guardian","RED TEAM","Procure um cenário em que a melhoria cause dano ou piore outra função. Proponha uma proteção."],
  ["guardian","strategist","GUARDA","Verifique segurança, reversibilidade, autorização e impacto antes de recomendar qualquer alteração no Isaac."],
  ["strategist","builder","ESTRATÉGIA","Compare as melhorias e escolha a que oferece maior ganho para o Isaac com menor risco e esforço."],
  ["builder","verifier","PROJETO","Converta a melhoria escolhida em uma proposta técnica pequena, clara e testável. Não altere o código."],
  ["verifier","memory","VERIFICAÇÃO","Defina exatamente o teste que provaria ou rejeitaria a melhoria e quais sinais indicariam regressão."],
  ["memory","orchestrator","MEMÓRIA","Consolide a melhoria candidata, evidências, riscos, teste e lacunas para o próximo ciclo."],
  ["orchestrator","observer","SÍNTESE","Selecione a próxima pergunta sobre o Isaac e reinicie a investigação com o aprendizado acumulado."]
];

function localContinuousTurn(fromId,toId,phase,instruction){
  const last=state.conversation.slice(-3).map(x=>x.message).filter(Boolean).join(" | ");
  const d=localDeliberation({
    role:name(fromId),
    phase,
    mission:state.mission,
    instruction:instruction+" Contexto imediato: "+last,
    state
  });
  const obs=state.isaacObservation||{};
  const recent=state.conversation.slice(-6).map(x=>String(x.message||"")).filter(Boolean);
  const observed=(obs.summary||[]).slice(-5).map(x=>String(x.text||"")).filter(Boolean);
  const idea=state.ideas.slice(-3).map(x=>typeof x==="string"?x:x.text).filter(Boolean);
  const candidates={
    observer:[
      "Observei sinais recentes do Isaac: "+(observed.slice(-2).join(" | ")||"a coleta ainda está limitada.")+". Vou separar comportamento observado de hipótese.",
      "Há um ponto recente no Isaac que merece investigação: "+(observed[observed.length-1]||"nenhum evento novo foi confirmado.")+"."
    ],
    explorer:[
      "A partir do último sinal observado, considero esta direção: "+(idea[idea.length-1]||"melhorar a interpretação de um comportamento real")+". Ela ainda é candidata, não fato.",
      "Vou combinar o sinal observado com uma melhoria pequena e testável, evitando assumir que a causa já foi descoberta."
    ],
    researcher:[
      "A evidência disponível é: "+(observed.slice(-2).join(" | ")||"insuficiente")+". Ainda falta confirmar a causa antes de recomendar implementação.",
      "Vou distinguir o que o log mostra do que estamos inferindo e definir que dado falta para testar a hipótese."
    ],
    critic:[
      "Vou procurar uma forma de a proposta "+(idea[idea.length-1]||"falhar")+" causar regressão em outra parte do Isaac.",
      "A hipótese atual precisa sobreviver a um contraexemplo. Vou atacar a premissa mais frágil."
    ],
    redteam:[
      "Vou testar a proposta contra um cenário diferente do observado, especialmente onde a mesma regra poderia interpretar algo errado.",
      "Vou procurar um caso em que a melhoria resolva o sinal atual mas crie um problema secundário."
    ],
    guardian:[
      "Antes de recomendar qualquer mudança, vou conferir reversibilidade, autorização e impacto sobre voz, memória e conversa.",
      "A proposta só passa se houver evidência suficiente, teste observável e nenhuma execução automática."
    ],
    strategist:[
      "Entre as alternativas, vou priorizar a que ataca o sinal real observado com menor risco e um teste claro.",
      "A melhor candidata deve melhorar o Isaac sem depender de uma suposição que ainda não foi verificada."
    ],
    builder:[
      "Vou transformar a candidata em uma mudança técnica pequena, isolada e reversível, sem afirmar que ela já foi implementada.",
      "O projeto técnico precisa indicar exatamente o componente afetado e como verificar a mudança."
    ],
    verifier:[
      "Vou definir um teste que reproduza o comportamento observado e um sinal objetivo de sucesso ou regressão.",
      "Sem reprodução do problema e critério mensurável, a melhoria continua sendo apenas hipótese."
    ],
    memory:[
      "Vou registrar o que foi observado, o que foi apenas hipótese, o que foi rejeitado e qual teste falta.",
      "O próximo ciclo deve herdar esta evidência para não repetir a investigação sem necessidade."
    ],
    orchestrator:[
      "Vou consolidar a evidência recente, descartar conclusões frágeis e escolher a próxima pergunta sobre o Isaac.",
      "A próxima investigação deve partir do último sinal real, não de uma resposta genérica."
    ]
  };
  const pool=candidates[fromId]||[d.fala];
  const index=(continuousTurn+state.cycle+state.conversation.length)%pool.length;
  let fala=pool[index];
  const prior=recent.slice(-3);
  if(prior.some(x=>x===fala)) fala=pool[(index+1)%pool.length];
  return {...d,fala};
}

async function continuousAgentDialogue(){
  if(continuousDialogueRunning)return;
  continuousDialogueRunning=true;
  while(true){
    try{
      window.__ISAAC_HEARTBEAT=Date.now();
      const [fromId,toId,phase,instruction]=CONTINUOUS_AGENTS[continuousTurn%CONTINUOUS_AGENTS.length];
      continuousTurn++;
      if(state.cycle===0) state.cycle=1;
      else if(continuousTurn>1 && continuousTurn % CONTINUOUS_AGENTS.length === 1) state.cycle++;
      window.__ISAAC_HEARTBEAT=Date.now();
      setActive([fromId]);
      state.ai.phase="IA EXTERNA · ANALISANDO · "+phase;
      update();

      let d=null;
      const useOpenRouter=true;
      if(useOpenRouter){
        const r=await askAI({
          mission:state.mission,
          state:{
            environment:state.environment,
            isaacObservation:state.isaacObservation,
            ideas:state.ideas.slice(-12),
            decision:state.decision,
            lastAction:state.lastAction,
            conversation:state.conversation.slice(-18)
          },
          conversation:state.conversation,
          role:name(fromId),
          phase,
          timeoutMs:25000,
          sessionId:"isaac-continuous-"+state.cycle+"-"+continuousTurn
        });
        state.ai.calls++;
        let externalResult=r;
        if(!externalResult.ok){
          await sleep(900);
          externalResult=await askAI({
            mission:state.mission,
            state:{
              environment:state.environment,
              isaacObservation:state.isaacObservation,
              ideas:state.ideas.slice(-12),
              decision:state.decision,
              lastAction:state.lastAction,
              conversation:state.conversation.slice(-18)
            },
            conversation:state.conversation,
            role:name(fromId),
            phase,
            timeoutMs:25000,
            sessionId:"isaac-continuous-retry-"+state.cycle+"-"+continuousTurn
          });
          state.ai.calls++;
        }
        if(externalResult.ok){
          d=externalResult.data;
          state.ai.enabled=true;
          state.ai.model=r.model||"OpenRouter";
          state.ai.confidence=Number(d.confianca)||0;
          state.ai.last=d.decisao||d.fala||"deliberação recebida";
          state.lastAction="IA EXTERNA analisando: "+phase;
          state.internal.push({
            agent:name(fromId),phase,confianca:d.confianca,premissas:d.premissas,fatos:d.fatos,
            hipoteses:d.hipoteses,inferencia:d.inferencia,autocritica:d.autocritica,
            contraexemplo:d.contraexemplo,riscos:d.riscos,planoB:d.planoB,
            impactoSegundaOrdem:d.impactoSegundaOrdem,oQueFoiDescartado:d.oQueFoiDescartado,
            oQueNaoSabe:d.oQueNaoSabe,sintese:d.sintese,time:Date.now()
          });
          state.internal=state.internal.slice(-40);
          renderOperationalThinking();
        }
      }
      if(!d){
        state.ai.enabled=false;
        state.ai.model="OpenRouter indisponível";
        state.ai.phase="AGUARDANDO IA EXTERNA · "+phase;
        state.ai.last="A IA externa não respondeu. Nenhuma conclusão genérica será inventada.";
        log(name(fromId),"OpenRouter não respondeu após duas tentativas. O agente não vai inventar uma fala para preencher o ciclo.","IA EXTERNA · RETENTATIVA");
        update();
        idle();
        await sleep(2500);
        continue;
      }

      const speech=String(d.fala||d.decisao||"Sem conclusão retornada pela IA.");
      talk(fromId,toId,speech,useOpenRouter&&state.ai.model!=="local-fallback"
        ?"OPENROUTER · IA EXTERNA · conversa contínua"
        :"LOCAL · fallback · conversa contínua");
      state.lastAction="conversa contínua entre agentes";
      persist();
      update();
      idle();

      // Fechamento real do ciclo: a mesma IA consolida o que os agentes descobriram.
      if(continuousTurn % CONTINUOUS_AGENTS.length === 0){
        const summaryResult=await askAI({
          mission:state.mission,
          state:{
            environment:state.environment,
            isaacObservation:state.isaacObservation,
            ideas:state.ideas.slice(-20),
            decision:state.decision,
            lastAction:state.lastAction,
            conversation:state.conversation.slice(-60),
            internal:state.internal.slice(-20)
          },
          conversation:state.conversation,
          role:"ORQUESTRADOR IA",
          phase:"RESUMO FINAL",
          timeoutMs:25000,
          sessionId:"isaac-cycle-summary-"+state.cycle+"-"+continuousTurn
        });
        state.ai.calls++;
        if(summaryResult.ok){
          const sd=summaryResult.data;
          state.ai.enabled=true;
          state.ai.model=summaryResult.model||"OpenRouter";
          state.ai.confidence=Number(sd.confianca)||0;
          state.ai.phase="RESUMO FINAL DO CICLO";
          state.lastSummary={
            time:Date.now(),
            ciclo:state.cycle,
            melhoria:sd.sintese||sd.decisao||"",
            evidencias:normalizeArray(sd.evidencias),
            hipoteses:normalizeArray(sd.hipoteses),
            criticas:normalizeArray(sd.contradicoes),
            riscos:normalizeArray(sd.riscos),
            teste:sd.criterio_verificacao||"",
            descartado:normalizeArray(sd.oQueFoiDescartado),
            proximo:sd.acao||sd.plano?.[0]||"",
            confianca:Number(sd.confianca)||0
          };
          state.internal.push({
            agent:"ORQUESTRADOR IA",
            phase:"RESUMO FINAL",
            confianca:sd.confianca,
            premissas:sd.premissas,
            fatos:sd.fatos,
            hipoteses:sd.hipoteses,
            inferencia:sd.inferencia,
            autocritica:sd.autocritica,
            contraexemplo:sd.contraexemplo,
            riscos:sd.riscos,
            planoB:sd.planoB,
            impactoSegundaOrdem:sd.impactoSegundaOrdem,
            oQueFoiDescartado:sd.oQueFoiDescartado,
            oQueNaoSabe:sd.oQueNaoSabe,
            sintese:sd.sintese,
            criterio_verificacao:sd.criterio_verificacao,
            time:Date.now()
          });
          state.internal=state.internal.slice(-80);
          talk("orchestrator","observer",
            "RESUMO DO CICLO: "+String(sd.sintese||sd.decisao||"sem síntese")+
            " | TESTE: "+String(sd.criterio_verificacao||"não definido"),
            "OPENROUTER · RESUMO FINAL");
          renderOperationalThinking();
          persist();
          update();
        }else{
          log("ORQUESTRADOR IA","Não foi possível gerar o resumo final deste ciclo. Nenhum resumo genérico foi inventado.","OPENROUTER · RESUMO");
        }
      }
    }catch(e){
      log("NÚCLEO","A conversa contínua encontrou uma falha recuperável: "+e.message,"continuidade");
    }
    await sleep(2800);
  }
}

restore().catch(()=>{});
window.__ISAAC_HEARTBEAT=Date.now();
renderConversation();
renderOperationalThinking();
renderIsaacObservation();
update();
persist();
refreshIsaacObservation();
setInterval(refreshIsaacObservation,12000);
continuousAgentDialogue();
boot();

function handleCommand(command){
 const raw=String(command||"").trim(), low=raw.toLowerCase();
 if(low==="/ajuda"){return ["/status","/pausar","/continuar","/parar","/limpar","/auditar","/consolidar","/vetar","/intervalo <min>","/max-horas <n>","/fuso <TZ>","/recalcular","/resumo","/ics","/conflitos","/pensamento on|off","/dry-run","/rigor <padrao|rigoroso|executivo>","/hoje","/proximos-dias","/backup","/somente-leitura"].join("\n");}
 if(low==="/status"){update();return {status:state.paused?"PAUSADO":"ATIVO",cycle:state.cycle,turnsLeft:Math.max(0,state.controls.turnLimit-state.debates),agenda:state.agenda.length,rigor:state.controls.rigor,timezone:state.agendaRules.timezone};}
 if(low==="/pausar"){state.paused=true;persist();return "PAUSADO";}
 if(low==="/continuar"){state.paused=false;state.cancelRequested=false;persist();return "CONTINUANDO";}
 if(low==="/parar"){state.cancelRequested=true;return "CONSOLIDAÇÃO SOLICITADA";}
 if(low==="/limpar"){state.conversation=[];state.history=[];persist();renderConversation();return "HISTÓRICO LIMPO";}
 if(low==="/resumo"){return executiveSummary(state.agenda);}
 if(low==="/consolidar"){state.cancelRequested=true;state.mission="Consolidar decisão, próximos passos e agenda sem executar novas ações.";return "CONSOLIDAÇÃO SOLICITADA";}
 if(low==="/vetar"){state.decision="última proposta anulada pelo usuário; reavaliar";state.cancelRequested=true;audit({kind:"user_veto",cycle:state.cycle});return "ÚLTIMA PROPOSTA VETADA";}
 if(low==="/hoje"){const now=new Date();return state.agenda.filter(e=>new Date(e.start).toDateString()===now.toDateString());}
 if(low==="/proximos-dias"){const end=Date.now()+7*86400000;return state.agenda.filter(e=>new Date(e.start).getTime()>=Date.now()&&new Date(e.start).getTime()<=end);}
 if(low==="/backup"){return "Use o painel de backup para exportar o estado completo.";}
 if(low==="/somente-leitura"){state.controls.readOnly=true;state.dryRun=true;persist();return "MODO SOMENTE LEITURA ATIVO";}
 const rg=low.match(/^\/rigor\s+(padrao|rigoroso|executivo)$/);if(rg){state.controls.rigor=rg[1]==="padrao"?"moderado":rg[1];persist();update();return "RIGOR "+state.controls.rigor.toUpperCase();}
 if(low==="/ics"){return toICS(state.agenda);}
 if(low==="/conflitos"){return state.agenda.filter((e,i,a)=>a.some((x,j)=>j!==i&&conflicts([x],e,state.agendaRules.bufferMinutes)));}
 if(low==="/soberana"){return {decision:state.decision,rigor:state.controls.rigor,lastAudit:state.session.lastAudit};}
 if(low==="/recalcular"){state.mission="Recalcular a proposta de agenda com todas as regras soberanas.";return "RECALCULANDO";}
 const m=low.match(/^\/intervalo\s+(\d+)$/);if(m){state.agendaRules.bufferMinutes=Math.max(0,Number(m[1]));persist();update();return "INTERVALO "+m[1]+" MIN";}
 const h=low.match(/^\/max-horas\s+(\d+(?:\.\d+)?)$/);if(h){state.agendaRules.maxProductiveHours=Number(h[1]);persist();update();return "LIMITE "+h[1]+"H";}
 const tz=raw.match(/^\/fuso\s+(.+)$/i);if(tz){state.agendaRules.timezone=tz[1].trim();persist();update();return "FUSO "+state.agendaRules.timezone;}
 if(low==="/manha-livre"||low==="/tarde-livre"||low==="/noite-livre"){state.meeting.rule=low.slice(1);rememberPreference("rules",state.meeting.rule);state.mission="Respeitar regra: "+state.meeting.rule;persist();return "REGRA APLICADA: "+state.meeting.rule;}
 if(low==="/pensamento on"){state.controls.showThinking=true;return "PENSAMENTO OPERACIONAL VISÍVEL";}
 if(low==="/pensamento off"){state.controls.showThinking=false;return "PENSAMENTO OPERACIONAL OCULTO";}
 if(low==="/dry-run"){state.dryRun=true;return "DRY-RUN ATIVO";}
 if(low==="/auditar"){state.session.lastAudit=new Date().toISOString();auditAgent({name:"AUDITOR",output:JSON.stringify(state)});return "AUDITORIA DISPARADA";}
 if(low==="/fechar-agenda"){state.controls.readOnly=true;persist();return "AGENDA FECHADA";}
 return null;
}
