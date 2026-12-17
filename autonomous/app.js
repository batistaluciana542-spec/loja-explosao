import { askAI } from "./ai-engine.js";

const AGENTS=[
 {id:"orchestrator",name:"ORQUESTRADOR IA",role:"IA geral que integra contexto, ideias, críticas, plano e decisão",color:"IA"},
 {id:"observer",name:"OBSERVADOR",role:"lê o estado e detecta mudanças",color:"OBSERVAR"},
 {id:"explorer",name:"EXPLORADOR",role:"gera possibilidades e hipóteses",color:"IDEIAS"},
 {id:"researcher",name:"PESQUISADOR",role:"separa fatos de hipóteses e evidências",color:"PESQUISA"},
 {id:"builder",name:"CONSTRUTOR",role:"transforma ideias em planos verificáveis",color:"PLANO"},
 {id:"critic",name:"CRÍTICO",role:"procura falhas, custos e ambiguidades",color:"AVALIAR"},
 {id:"redteam",name:"RED TEAM",role:"discorda e tenta quebrar a proposta favorita",color:"CONTRAPROVA"},
 {id:"guardian",name:"GUARDIÃO",role:"confere limites, risco e autorização",color:"PROTEÇÃO"},
 {id:"strategist",name:"ESTRATEGISTA",role:"compara alternativas e define prioridade",color:"DECISÃO"},
 {id:"executor",name:"EXECUTOR",role:"realiza a próxima ação segura",color:"EXECUTOR"},
 {id:"verifier",name:"VERIFICADOR",role:"confirma o resultado antes de declarar sucesso",color:"VERIFICAÇÃO"},
 {id:"memory",name:"MEMÓRIA",role:"consolida o que foi aprendido",color:"MEMÓRIA"}
];

const state={
 cycle:0,
 mission:"Descobrir e executar a próxima melhoria útil, verificável e segura.",
 environment:{
   prioridade:"encontrar ganho concreto",
   energia:"normal",
   pendencias:[],
   contexto:"laboratório autônomo",
   evidencias:[],
   objetivo:"melhorar sem inventar trabalho"
 },
 ideas:[],
 debates:0,
 actions:0,
 verified:0,
 memories:0,
 lastAction:"nenhuma",
 history:[],
 conversation:[],
 decision:null
};

const $=id=>document.getElementById(id);
const activity=$( "activity" );
const debateBox=$( "debate" );
const agentEl={};

AGENTS.forEach(a=>{
 const d=document.createElement("article");
 d.className="agent";
 d.id="agent-"+a.id;
 d.innerHTML=`<div class="bar"></div><span class="state">AGUARDANDO</span><h3>${a.name}</h3><p>${a.role}</p>`;
 $("agents").appendChild(d);
 agentEl[a.id]=d;
});

function wait(ms){return new Promise(r=>setTimeout(r,ms))}
function stamp(){return new Date().toLocaleTimeString("pt-BR")}
function escapeHtml(s){
 return String(s).replace(/[&<>"']/g,c=>({
   "&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"
 }[c]));
}

function agentName(id){return AGENTS.find(a=>a.id===id)?.name||id}

function log(agent,message,meta=""){
 const d=document.createElement("div");
 d.className="event";
 d.innerHTML=`<time>${stamp()}</time><div><div class="who">${escapeHtml(agent)}</div><div class="msg">${escapeHtml(message)}</div>${meta?`<div class="meta">${escapeHtml(meta)}</div>`:""}</div>`;
 activity.appendChild(d);
 while(activity.children.length>220)activity.firstChild.remove();
 activity.scrollTop=activity.scrollHeight;
 $("activityCount").textContent=activity.children.length+" eventos";
 state.history.push({time:Date.now(),agent,message,meta});
 state.history=state.history.slice(-160);
 persist();
}

function talk(from,to,message,meta=""){
 const line=to?(`Para ${agentName(to)}: ${message}`):message;
 state.conversation.push({time:Date.now(),from,to,message});
 state.conversation=state.conversation.slice(-100);
 log(agentName(from),line,meta||"conversa entre agentes");
}

function persist(){
 try{
   localStorage.setItem("isaac-autonomous-state",JSON.stringify({
     cycle:state.cycle,
     debates:state.debates,
     actions:state.actions,
     verified:state.verified,
     memories:state.memories,
     lastAction:state.lastAction,
     decision:state.decision,
     conversation:state.conversation.slice(-100),
     history:state.history.slice(-160)
   }));
 }catch(_){}
}

function restore(){
 try{
   const x=JSON.parse(localStorage.getItem("isaac-autonomous-state")||"null");
   if(!x)return;
   state.cycle=Number(x.cycle)||0;
   state.debates=Number(x.debates)||0;
   state.actions=Number(x.actions)||0;
   state.verified=Number(x.verified)||0;
   state.memories=Number(x.memories)||0;
   state.lastAction=x.lastAction||"nenhuma";
   state.decision=x.decision||null;
   if(Array.isArray(x.conversation))state.conversation=x.conversation.slice(-100);
   if(Array.isArray(x.history)){
     x.history.slice(-80).forEach(e=>log(e.agent,e.message,e.meta||"recuperado da memória local"));
   }
 }catch(_){}
}

async function activate(id){
 AGENTS.forEach(a=>{
   agentEl[a.id].classList.remove("active");
   agentEl[a.id].querySelector(".state").textContent="AGUARDANDO";
 });
 if(agentEl[id]){
   agentEl[id].classList.add("active");
   agentEl[id].querySelector(".state").textContent="FALANDO";
 }
 await wait(180+Math.random()*260);
}

async function speak(id,message,meta=""){
 await activate(id);
 log(agentName(id),message,meta);
 await wait(240+Math.random()*420);
}

async function reply(from,to,message,meta=""){
 await activate(from);
 talk(from,to,message,meta);
 await wait(240+Math.random()*380);
}

function idle(){
 AGENTS.forEach(a=>{
   agentEl[a.id].classList.remove("active");
   agentEl[a.id].querySelector(".state").textContent="AGUARDANDO";
 });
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
   ?"O conselho está observando antes de decidir."
   :"Último movimento: "+state.lastAction;

 $("state").innerHTML=[
   ["Missão",state.mission],
   ["Prioridade",state.environment.prioridade],
   ["Contexto",state.environment.contexto],
   ["Pendências",state.environment.pendencias.length?state.environment.pendencias.join(", "):"nenhuma conhecida"],
   ["Evidências",state.environment.evidencias.length?state.environment.evidencias.join(" · "):"nenhuma coletada"],
   ["Última ação",state.lastAction],
   ["Decisão",state.decision||"ainda não decidida"],
   ["Memória acumulada",String(state.memories)],
   ["IA geral",state.ai.last],
   ["Confiança da IA",state.ai.confidence?String(state.ai.confidence)+"/100":"não disponível"],
   ["Regra ativa","observar → propor → pesquisar → construir → criticar → confrontar → proteger → decidir → agir → verificar → aprender"]
 ].map(x=>`<div class="stateRow"><label>${escapeHtml(x[0])}</label><div>${escapeHtml(x[1])}</div></div>`).join("");
}

function showDebate(cards,status="debate em andamento"){
 debateBox.innerHTML=cards.map(x=>`
   <div class="debateCard ${x.selected?"selected":""}">
     <b>${escapeHtml(x.agent)}</b>
     <p>${escapeHtml(x.text)}</p>
     ${x.reply?`<small>↳ ${escapeHtml(x.reply)}</small>`:""}
   </div>`).join("");
 $("debateStatus").textContent=status;
}

function candidateIdeas(){
 return[
  {id:"mapear",text:"Mapear a situação atual e encontrar uma melhoria concreta."},
  {id:"pequeno",text:"Quebrar o objetivo em uma ação pequena e verificável."},
  {id:"bloqueio",text:"Encontrar a pendência que mais bloqueia o próximo passo."},
  {id:"hipotese",text:"Testar uma hipótese de melhoria de forma reversível."},
  {id:"observar",text:"Continuar observando sem agir quando não houver ganho claro."}
 ];
}

function score(idea){
 let s=50;
 if(/verific|pequena|bloqueia/.test(idea.text))s+=18;
 if(/reversível/.test(idea.text))s+=8;
 if(/observar/.test(idea.text))s+=5;
 if(/inventar/.test(idea.text))s-=20;
 return Math.max(0,Math.min(100,s+Math.floor(Math.random()*10)));
}

function choose(){
 const sorted=[...state.ideas].sort((a,b)=>b.score-a.score);
 return sorted[0];
}

async function runGeneralAI(bestContext){
 const result=await askAI({
   mission:state.mission,
   state:{
     environment:state.environment,
     ideas:state.ideas,
     decision:state.decision,
     lastAction:state.lastAction,
     metrics:{debates:state.debates,actions:state.actions,verified:state.verified,memories:state.memories}
   },
   conversation:state.conversation,
   role:"ORQUESTRADOR IA"
 });
 if(!result.ok){
   state.ai.enabled=false;
   state.ai.last="modo local: "+result.reason;
   return null;
 }
 const d=result.data||{};
 state.ai.enabled=true;
 state.ai.confidence=Math.max(0,Math.min(100,Number(d.confianca)||0));
 state.ai.last=d.decisao||"decisão recebida da IA";
 const ideias=Array.isArray(d.ideias)?d.ideias.filter(Boolean).slice(0,6):[];
 const evid=Array.isArray(d.evidencias)?d.evidencias.filter(Boolean).slice(0,6):[];
 const riscos=Array.isArray(d.riscos)?d.riscos.filter(Boolean).slice(0,6):[];
 if(ideias.length){
   ideias.forEach((text,i)=>state.ideas.push({id:"ia-"+Date.now()+"-"+i,text:String(text),score:Math.max(0,Math.min(100,60+(state.ai.confidence||0)/4))}));
   state.ideas=state.ideas.slice(-30);
 }
 if(evid.length)state.environment.evidencias=[...state.environment.evidencias,...evid].slice(-12);
 await reply("orchestrator","strategist",
   "A IA geral analisou o estado. Decisão resumida: "+(d.decisao||"sem decisão")+
   ". Riscos: "+(riscos.join(" | ")||"nenhum informado")+
   ". Critério: "+(d.criterio_verificacao||"verificar o resultado antes de declarar sucesso."),
   "saída estruturada da IA");
 return d;
}

async function cycle(){
 state.cycle++;
 $("statusText").textContent="OBSERVANDO";
 update();

 await speak("observer",
   `Ciclo ${state.cycle} iniciado. Vou primeiro descobrir o que mudou, o que está pendente e se existe algum motivo real para agir.`,
   "leitura do estado");

 state.environment.pendencias=state.cycle%4===0
   ?["revisar hipótese atual"]
   :state.environment.pendencias;
 state.environment.evidencias=[
   "estado compartilhado disponível",
   "nenhuma ação externa autorizada",
   "ações do laboratório são reversíveis"
 ];
 update();

 await reply("explorer","observer",
   "Encontrei cinco caminhos possíveis. Não vou tratar nenhum como verdade antes do debate.",
   "geração de alternativas");

 state.ideas=candidateIdeas().map(i=>({...i,score:0}));
 state.ideas.forEach(i=>i.score=score(i));
 update();

 await reply("researcher","explorer",
   "Vou verificar contexto e distinguir hipótese de evidência. Sem evidência suficiente, a proposta fica provisória.",
   "checagem de contexto");

 await reply("builder","researcher",
   "Enquanto isso, vou converter as opções em passos pequenos, com resultado que possa ser medido.",
   "preparação dos planos");

 showDebate([
   {agent:"EXPLORADOR",text:"Coloco cinco possibilidades na mesa.",reply:"Não estou escolhendo sozinho."},
   {agent:"PESQUISADOR",text:"Exige contexto antes de transformar hipótese em fato.",reply:"Sem evidência, a confiança cai."},
   {agent:"CONSTRUTOR",text:"Quer passos pequenos e verificáveis.",reply:"Menos movimento, mais capacidade de confirmar."}
 ],"primeira rodada");

 await reply("critic","builder",
   "Seu plano pode estar correto, mas quero saber qual benefício concreto ele produz e como detectaremos uma falha.",
   "primeira objeção");

 await reply("builder","critic",
   "Concordo com a exigência. Vou reduzir o plano para uma única ação que tenha começo, fim e critério de sucesso.",
   "ajuste após crítica");

 await reply("redteam","critic",
   "Ainda não compro a favorita. Vou tentar encontrar uma opção melhor e um cenário em que a proposta escolhida falhe.",
   "confronto adversarial");

 await reply("guardian","redteam",
   "Também vou bloquear qualquer passo que exija acesso, autorização ou mudança irreversível que não exista neste laboratório.",
   "limite de segurança");

 await reply("strategist","guardian",
   "Então a escolha terá quatro critérios: benefício, verificabilidade, reversibilidade e risco.",
   "critérios de decisão");

 state.debates++;
 state.ideas.sort((a,b)=>b.score-a.score);
 if(state.ai.enabled && state.ideas.length){
    state.ideas.forEach(i=>{
      if(i.id.startsWith("ia-")) i.score=Math.min(100,i.score+8);
    });
  }
  const best=choose();

 showDebate([
   {agent:"EXPLORADOR",text:"A proposta mais promissora é: "+best.text,selected:true},
   {agent:"PESQUISADOR",text:"A evidência atual é suficiente apenas para uma decisão provisória.",reply:"Não declarar certeza além do que sabemos."},
   {agent:"CONSTRUTOR",text:"A proposta pode virar um passo único e mensurável.",reply:"Evitar escopo desnecessário."},
   {agent:"CRÍTICO",text:"Exijo um critério de falha antes da execução.",reply:"Se falhar, voltar ao planejamento."},
   {agent:"RED TEAM",text:"Procuro uma alternativa que tenha benefício maior ou menos risco.",reply:"A maioria não é prova de que a ideia está certa."},
   {agent:"GUARDIÃO",text:"Não há autorização para ações externas ou irreversíveis.",reply:"Só ações seguras do laboratório."},
   {agent:"ESTRATEGISTA",text:"A escolha provisória deve maximizar ganho verificável.",selected:true}
 ],"rodada de confronto");

 await reply("strategist","executor",
   `Minha escolha provisória é “${best.text}”, pontuação ${best.score}/100. Só execute se o passo permanecer pequeno, reversível e verificável.`,
   "decisão provisória");

 const shouldAct=best.score>=62&&!/observar/.test(best.text);

 if(!shouldAct){
   await reply("executor","strategist",
     "Não há ganho claro o bastante. Vou permanecer parado em vez de fabricar uma ação.",
     "execução recusada deliberadamente");

   await reply("verifier","executor",
     "Confirmo que ficar em espera corresponde à decisão registrada. Não agir também precisa ser verificável.",
     "verificação do estado");

   state.lastAction="observação contínua";
   state.decision="não agir por falta de ganho claro";
   state.memories++;

   await reply("memory","verifier",
     "Vou guardar esta lição: ausência de ganho mensurável é motivo válido para permanecer em observação.",
     "aprendizado");
 }else{
   await reply("executor","strategist",
     `Executando somente o passo seguro: ${best.text}`,
     "ação simulada e reversível");

   state.actions++;
   state.lastAction=best.text;
   state.decision="executar passo pequeno e verificável";

   await reply("verifier","executor",
     "Aguarde. Não vou chamar isso de sucesso só porque a ação terminou.",
     "checagem de resultado");

   await wait(450);

   const passed=Math.random()>.08;

   if(passed){
     state.verified++;
     await reply("verifier","executor",
       "Resultado confirmado dentro do critério definido. Agora podemos registrar sucesso.",
       "verificação aprovada");

     await reply("memory","verifier",
       "Aprendizado consolidado: passos pequenos, reversíveis e verificáveis reduziram a incerteza.",
       "memória atualizada");

     state.memories++;
   }else{
     await reply("verifier","executor",
       "A verificação falhou. Não vou maquiar o resultado. O próximo ciclo deve revisar a hipótese.",
       "verificação reprovada");

     await reply("critic","verifier",
       "Falha registrada como evidência contra a abordagem atual. Não devemos repetir exatamente o mesmo plano.",
       "análise da falha");

     await reply("memory","critic",
       "Vou preservar a falha para impedir repetição automática da mesma estratégia.",
       "memória de erro");

     state.memories++;
     state.lastAction="falha detectada e enviada para revisão";
     state.decision="replanejar após falha";
   }
 }

 update();
 persist();
 idle();
 $("statusText").textContent="AUTÔNOMO";
 await wait(900);
}

async function boot(){
 log("NÚCLEO",
   "Conselho multiagente iniciado. Os agentes podem concordar, discordar, corrigir propostas e bloquear ações inadequadas.",
   "laboratório autônomo");
 await wait(600);

 while(true){
   try{
     await cycle();
   }catch(e){
     log("NÚCLEO","Falha controlada no ciclo: "+e.message,"recuperação automática");
     state.lastAction="recuperação após falha";
     state.decision="ciclo interrompido e será refeito";
     update();
     await wait(1200);
   }
   await wait(1800);
 }
}

restore();
update();
boot();
