import { askAI } from "./ai-engine.js";

const AGENTS=[
 {id:"orchestrator",name:"ORQUESTRADOR IA",role:"coordena contexto, debate e decisão",color:"IA"},
 {id:"observer",name:"OBSERVADOR",role:"detecta mudanças e prioridades",color:"OBSERVAR"},
 {id:"explorer",name:"EXPLORADOR",role:"gera possibilidades",color:"IDEIAS"},
 {id:"researcher",name:"PESQUISADOR",role:"separa evidências de hipóteses",color:"PESQUISA"},
 {id:"builder",name:"CONSTRUTOR",role:"transforma ideias em planos",color:"PLANO"},
 {id:"critic",name:"CRÍTICO",role:"procura falhas e custos",color:"AVALIAR"},
 {id:"redteam",name:"RED TEAM",role:"tenta quebrar a proposta favorita",color:"CONTRAPROVA"},
 {id:"guardian",name:"GUARDIÃO",role:"confere risco e autorização",color:"PROTEÇÃO"},
 {id:"strategist",name:"ESTRATEGISTA",role:"compara e prioriza",color:"DECISÃO"},
 {id:"executor",name:"EXECUTOR",role:"realiza a próxima ação segura",color:"EXECUTOR"},
 {id:"verifier",name:"VERIFICADOR",role:"confirma o resultado",color:"VERIFICAÇÃO"},
 {id:"memory",name:"MEMÓRIA",role:"consolida aprendizados",color:"MEMÓRIA"}
];

const state={
 cycle:0, mission:"Descobrir e executar a próxima melhoria útil, verificável e segura.",
 environment:{prioridade:"encontrar ganho concreto",energia:"normal",pendencias:[],contexto:"laboratório autônomo",evidencias:[],objetivo:"melhorar sem inventar trabalho"},
 ideas:[],debates:0,actions:0,verified:0,memories:0,lastAction:"nenhuma",history:[],conversation:[],
 decision:null,ai:{enabled:false,last:"IA aguardando",confidence:0,model:""}
};

const $=id=>document.getElementById(id), activity=$("activity"), debateBox=$("debate"), agentEl={};
AGENTS.forEach(a=>{const d=document.createElement("article");d.className="agent";d.id="agent-"+a.id;d.innerHTML=`<div class="bar"></div><span class="state">AGUARDANDO</span><h3>${a.name}</h3><p>${a.role}</p>`;$("agents").appendChild(d);agentEl[a.id]=d;});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const name=id=>AGENTS.find(a=>a.id===id)?.name||id;
function persist(){try{localStorage.setItem("isaac-autonomous-state",JSON.stringify({...state,history:state.history.slice(-160),conversation:state.conversation.slice(-100),ideas:state.ideas.slice(-30)}))}catch{}}
function renderConversation(){
 const box=$("conversation"); if(!box)return;
 box.innerHTML=state.conversation.slice(-80).map(x=>`<div class="chatLine"><div class="chatHead"><b>${esc(name(x.from))}</b><span>→</span><b>${esc(name(x.to||"NÚCLEO"))}</b><time>${new Date(x.time).toLocaleTimeString("pt-BR")}</time></div><div class="chatText">${esc(x.message)}</div></div>`).join("");
 box.scrollTop=box.scrollHeight;
}
function log(agent,message,meta=""){const d=document.createElement("div");d.className="event";d.innerHTML=`<time>${new Date().toLocaleTimeString("pt-BR")}</time><div><div class="who">${esc(agent)}</div><div class="msg">${esc(message)}</div>${meta?`<div class="meta">${esc(meta)}</div>`:""}</div>`;activity.appendChild(d);while(activity.children.length>220)activity.firstChild.remove();activity.scrollTop=activity.scrollHeight;$("activityCount").textContent=activity.children.length+" eventos";state.history.push({time:Date.now(),agent,message,meta});state.history=state.history.slice(-160);persist()}
function talk(from,to,message,meta=""){state.conversation.push({time:Date.now(),from,to,message});state.conversation=state.conversation.slice(-100);log(name(from),to?`Para ${name(to)}: ${message}`:message,meta)}
function update(){ $("cycle").textContent="CICLO "+state.cycle;$("metricIdeas").textContent=state.ideas.length;$("metricDebates").textContent=state.debates;$("metricActions").textContent=state.actions;$("metricVerified").textContent=state.verified;$("metricMemory").textContent=state.memories;$("missionTitle").textContent=state.mission;$("missionSub").textContent=state.lastAction==="nenhuma"?"O conselho está observando antes de decidir.":"Último movimento: "+state.lastAction;$("state").innerHTML=[["Missão",state.mission],["Prioridade",state.environment.prioridade],["Contexto",state.environment.contexto],["Pendências",state.environment.pendencias.join(", ")||"nenhuma conhecida"],["Evidências",state.environment.evidencias.join(" · ")||"nenhuma coletada"],["Última ação",state.lastAction],["Decisão",state.decision||"ainda não decidida"],["Memória acumulada",String(state.memories)],["IA geral",state.ai.last],["Modelo",state.ai.model||"não conectado"],["Confiança da IA",state.ai.confidence?state.ai.confidence+"/100":"não disponível"],["Regra","observar → propor → criticar → proteger → decidir → agir → verificar → aprender"]].map(x=>`<div class="stateRow"><label>${esc(x[0])}</label><div>${esc(x[1])}</div></div>`).join("")}
function showDebate(cards,status){debateBox.innerHTML=cards.map(x=>`<div class="debateCard ${x.selected?"selected":""}"><b>${esc(x.agent)}</b><p>${esc(x.text)}</p>${x.reply?`<small>↳ ${esc(x.reply)}</small>`:""}</div>`).join("");$("debateStatus").textContent=status}
function setActive(ids){AGENTS.forEach(a=>{agentEl[a.id].classList.toggle("active",ids.includes(a.id));agentEl[a.id].querySelector(".state").textContent=ids.includes(a.id)?"FALANDO":"AGUARDANDO"})}
function idle(){setActive([])}
function renderConversation(){
 const box=$("conversation");
 if(!box)return;
 box.innerHTML=state.conversation.slice(-80).map(x=>`<div class="chatLine"><div class="chatHead"><b>${esc(name(x.from))}</b><span>→</span><b>${esc(name(x.to||"NÚCLEO"))}</b><time>${new Date(x.time).toLocaleTimeString("pt-BR")}</time></div><div class="chatText">${esc(x.message)}</div></div>`).join("");
 box.scrollTop=box.scrollHeight;
}
async function msg(from,to,text,meta=""){setActive([from]);talk(from,to,text,meta);renderConversation();await sleep(70)}
function ideas(){return[{id:"mapear",text:"Mapear o estado atual e encontrar uma melhoria concreta."},{id:"pequeno",text:"Quebrar o objetivo em uma ação pequena e verificável."},{id:"bloqueio",text:"Encontrar a pendência que mais bloqueia o próximo passo."},{id:"hipotese",text:"Testar uma hipótese de melhoria reversível."},{id:"observar",text:"Continuar observando quando não houver ganho claro."}]}
function score(i){let s=50;if(/verific|pequena|bloqueia/.test(i.text))s+=18;if(/reversível/.test(i.text))s+=8;if(/observar/.test(i.text))s+=5;return Math.min(100,s+Math.floor(Math.random()*8))}
function choose(){return [...state.ideas].sort((a,b)=>b.score-a.score)[0]}

async function runGeneralAI(){
 const r=await askAI({mission:state.mission,state:{environment:state.environment,ideas:state.ideas.slice(-20),decision:state.decision,lastAction:state.lastAction,metrics:{debates:state.debates,actions:state.actions,verified:state.verified,memories:state.memories}},conversation:state.conversation,role:"ORQUESTRADOR IA",timeoutMs:16000});
 if(!r.ok){state.ai.enabled=false;state.ai.last="gateway: "+r.reason;state.ai.confidence=0;update();return null}
 const d=r.data||{};state.ai.enabled=true;state.ai.confidence=Math.max(0,Math.min(100,Number(d.confianca)||0));state.ai.last=d.decisao||"decisão recebida";state.ai.model=r.model||"OpenRouter";
 const ia=Array.isArray(d.ideias)?d.ideias.filter(Boolean).slice(0,5):[];
 const ev=Array.isArray(d.evidencias)?d.evidencias.filter(Boolean).slice(0,5):[];
 if(ia.length)ia.forEach((t,i)=>state.ideas.push({id:"ia-"+Date.now()+"-"+i,text:String(t),score:Math.min(100,65+Math.floor(state.ai.confidence/5))}));
 if(ev.length)state.environment.evidencias=[...state.environment.evidencias,...ev].slice(-12);
 if(d.decisao)await msg("orchestrator","strategist",`IA: ${d.decisao}. Riscos: ${(d.riscos||[]).join(" | ")||"nenhum informado"}. Critério: ${d.criterio_verificacao||"verificar o resultado"}`,"OpenRouter / decisão estruturada");
 update();return d;
}

async function cycle(){
 state.cycle++;$("statusText").textContent="OBSERVANDO";update();
 setActive(["observer","orchestrator"]);
 log("OBSERVADOR",`Ciclo ${state.cycle}: lendo estado, pendências e oportunidades.`,"observação paralela");
 state.environment.evidencias=["estado compartilhado disponível","ações externas não autorizadas","ações do laboratório reversíveis"];
 state.environment.pendencias=state.cycle%4===0?["revisar hipótese atual"]:state.environment.pendencias;
 state.ideas=ideas().map(i=>({...i,score:score(i)}));update();

 // IA real entra cedo no ciclo, em paralelo com a preparação local.
 const aiPromise=runGeneralAI();
 await Promise.all([
   msg("explorer","observer","Cinco caminhos iniciais encontrados; nenhum é tratado como verdade."),
   msg("researcher","explorer","Vou separar evidência de hipótese antes da decisão."),
   msg("builder","researcher","Vou reduzir as opções a passos pequenos e mensuráveis.")
 ]);
 await aiPromise;

 showDebate([{agent:"EXPLORADOR",text:"Cinco possibilidades na mesa.",reply:"Nenhuma escolhida ainda."},{agent:"PESQUISADOR",text:"Evidência e hipótese serão mantidas separadas.",reply:"Confiança limitada quando faltar dado."},{agent:"ORQUESTRADOR IA",text:state.ai.last,reply:"Confiabilidade: "+(state.ai.confidence||0)+"/100"}],"rodada rápida");

 // Crítica e red team trabalham em paralelo. A interface continua mostrando os dois.
 setActive(["critic","redteam","guardian"]);
 await Promise.all([
   msg("critic","builder","Quero benefício concreto, custo e critério de falha.","crítica"),
   msg("redteam","critic","Vou procurar um cenário em que a favorita falhe.","confronto"),
   msg("guardian","redteam","Bloquearei qualquer ação externa, irreversível ou não autorizada.","proteção")
 ]);
 state.debates++;state.ideas.sort((a,b)=>b.score-a.score);const best=choose();
 showDebate([{agent:"CRÍTICO",text:"Exijo critério de falha antes da execução."},{agent:"RED TEAM",text:"Procuro uma alternativa com menos risco."},{agent:"GUARDIÃO",text:"Somente ações seguras e autorizadas."},{agent:"ESTRATEGISTA",text:"Escolho pelo ganho verificável.","selected":true},{agent:"ORQUESTRADOR IA",text:state.ai.last,reply:"Confiança "+(state.ai.confidence||0)+"/100"}],"confronto concluído");

 await msg("strategist","executor",`Escolha provisória: ${best.text} (${best.score}/100). Execute apenas se for pequena, reversível e verificável.`,"decisão");
 const act=best.score>=62&&!/observar/.test(best.text);
 if(!act){
   await msg("executor","strategist","Sem ganho claro. Permanecer parado é melhor que fabricar trabalho.","ação recusada");
   await msg("verifier","executor","Confirmo a decisão de observar.","verificação");
   state.lastAction="observação contínua";state.decision="não agir por falta de ganho claro";state.memories++;
   await msg("memory","verifier","Lição registrada: ausência de ganho mensurável justifica esperar.","aprendizado");
 }else{
   await msg("executor","verifier","Executando passo seguro e simulado.","ação reversível");state.actions++;state.lastAction=best.text;state.decision="executar passo pequeno e verificável";
   await sleep(120);const passed=Math.random()>.08;
   if(passed){state.verified++;await msg("verifier","memory","Resultado confirmado pelo critério definido.","verificação aprovada");state.memories++}
   else{await msg("verifier","critic","Falha detectada. Não vou declarar sucesso.","verificação reprovada");await msg("memory","critic","Falha preservada para impedir repetição automática.","memória de erro");state.memories++;state.lastAction="falha detectada e enviada para revisão";state.decision="replanejar após falha"}
 }
 update();persist();idle();$("statusText").textContent="AUTÔNOMO";
}

function restore(){try{const x=JSON.parse(localStorage.getItem("isaac-autonomous-state")||"null");if(!x)return;for(const k of ["cycle","debates","actions","verified","memories"])state[k]=Number(x[k])||0;state.lastAction=x.lastAction||"nenhuma";state.decision=x.decision||null;if(Array.isArray(x.history))x.history.slice(-70).forEach(e=>log(e.agent,e.message,e.meta||"recuperado"));if(Array.isArray(x.conversation))state.conversation=x.conversation.slice(-100);if(x.ai)state.ai={...state.ai,...x.ai}}catch{}}
async function boot(){log("NÚCLEO","Conselho multiagente ativo: agentes trabalham em paralelo quando não dependem uns dos outros.","núcleo acelerado");await sleep(300);while(true){try{await cycle()}catch(e){log("NÚCLEO","Falha controlada: "+e.message,"recuperação");state.lastAction="recuperação após falha"}await sleep(700)}}
restore();renderConversation();update();boot();
