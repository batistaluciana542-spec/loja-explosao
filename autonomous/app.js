const AGENTS=[
 {id:"observer",name:"OBSERVADOR",role:"lê o estado",color:"OBSERVAR"},
 {id:"explorer",name:"EXPLORADOR",role:"gera possibilidades",color:"IDEIAS"},
 {id:"researcher",name:"PESQUISADOR",role:"verifica contexto e evidências",color:"PESQUISA"},
 {id:"builder",name:"CONSTRUTOR",role:"transforma ideias em planos",color:"PLANO"},
 {id:"critic",name:"CRÍTICO",role:"procura falhas",color:"AVALIAR"},
 {id:"redteam",name:"RED TEAM",role:"discorda e tenta quebrar o plano",color:"CONTRAPROVA"},
 {id:"guardian",name:"GUARDIÃO",role:"confere limites e segurança",color:"PROTEÇÃO"},
 {id:"strategist",name:"ESTRATEGISTA",role:"define prioridade",color:"DECISÃO"},
 {id:"executor",name:"EXECUTOR",role:"realiza a próxima ação",color:"EXECUTOR"},
 {id:"verifier",name:"VERIFICADOR",role:"confirma o resultado",color:"VERIFICAÇÃO"},
 {id:"memory",name:"MEMÓRIA",role:"consolida aprendizado",color:"MEMÓRIA"}
];
const state={cycle:0,mission:"Construir um plano útil sem inventar trabalho.",environment:{prioridade:"explorar oportunidades",energia:"normal",pendencias:[],contexto:"laboratório autônomo"},ideas:[],debates:0,actions:0,verified:0,memories:0,lastAction:"nenhuma",history:[]};
const $=id=>document.getElementById(id);
const activity=$("activity");
const debateBox=$("debate");
const agentEl={};
AGENTS.forEach(a=>{const d=document.createElement("article");d.className="agent";d.id="agent-"+a.id;d.innerHTML=`<div class="bar"></div><span class="state">AGUARDANDO</span><h3>${a.name}</h3><p>${a.role}</p>`;$("agents").appendChild(d);agentEl[a.id]=d});
function wait(ms){return new Promise(r=>setTimeout(r,ms))}
function stamp(){return new Date().toLocaleTimeString("pt-BR")}
function log(agent,message,meta=""){const d=document.createElement("div");d.className="event";d.innerHTML=`<time>${stamp()}</time><div><div class="who">${agent}</div><div class="msg">${escapeHtml(message)}</div>${meta?`<div class="meta">${escapeHtml(meta)}</div>`:""}</div>`;activity.appendChild(d);while(activity.children.length>180)activity.firstChild.remove();activity.scrollTop=activity.scrollHeight;$("activityCount").textContent=activity.children.length+" eventos";state.history.push({time:Date.now(),agent,message});persist();}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]))}
function persist(){try{localStorage.setItem("isaac-autonomous-state",JSON.stringify({cycle:state.cycle,debates:state.debates,actions:state.actions,verified:state.verified,memories:state.memories,lastAction:state.lastAction,history:state.history.slice(-120)}))}catch(_){}}
function restore(){try{const x=JSON.parse(localStorage.getItem("isaac-autonomous-state")||"null");if(x){state.cycle=Number(x.cycle)||0;state.debates=Number(x.debates)||0;state.actions=Number(x.actions)||0;state.verified=Number(x.verified)||0;state.memories=Number(x.memories)||0;state.lastAction=x.lastAction||"nenhuma";if(Array.isArray(x.history))x.history.slice(-60).forEach(e=>log(e.agent,e.message,"recuperado da memória local"))}}catch(_){}}
async function speak(agent,message,meta){AGENTS.forEach(a=>agentEl[a.id].classList.remove("active"));agentEl[agent.toLowerCase()]?.classList.add("active");agentEl[agent.toLowerCase()]?.querySelector(".state")&&(agentEl[agent.toLowerCase()].querySelector(".state").textContent="TRABALHANDO");log(AGENTS.find(a=>a.id===agent)?.name||agent,message,meta);await wait(280+Math.random()*420)}
function idle(){AGENTS.forEach(a=>{agentEl[a.id].classList.remove("active");agentEl[a.id].querySelector(".state").textContent="AGUARDANDO"})}
function update(){ $("cycle").textContent="CICLO "+state.cycle;$("metricIdeas").textContent=state.ideas.length;$("metricDebates").textContent=state.debates;$("metricActions").textContent=state.actions;$("metricVerified").textContent=state.verified;$("metricMemory").textContent=state.memories;$("missionTitle").textContent=state.mission;$("missionSub").textContent=state.lastAction==="nenhuma"?"O núcleo está avaliando o ambiente antes de decidir.":"Último movimento: "+state.lastAction;$("state").innerHTML=[["Missão",state.mission],["Prioridade",state.environment.prioridade],["Contexto",state.environment.contexto],["Pendências",state.environment.pendencias.length?state.environment.pendencias.join(", "):"nenhuma conhecida"],["Última ação",state.lastAction],["Memória acumulada",String(state.memories)],["Regra ativa","observar → propor → criticar → decidir → agir → verificar → aprender"]].map(x=>`<div class="stateRow"><label>${escapeHtml(x[0])}</label><div>${escapeHtml(x[1])}</div></div>`).join("")}
function showDebate(cards){debateBox.innerHTML=cards.map(x=>`<div class="debateCard ${x.selected?"selected":""}"><b>${escapeHtml(x.agent)}</b><p>${escapeHtml(x.text)}</p></div>`).join("");$("debateStatus").textContent="debate concluído"}
function candidateIdeas(){return[
 "Mapear a situação atual e procurar uma melhoria concreta.",
 "Quebrar o objetivo em uma ação pequena que possa ser verificada.",
 "Procurar uma pendência que esteja bloqueando o próximo passo.",
 "Testar uma hipótese de melhoria sem alterar nada irreversível.",
 "Não agir agora e continuar observando se não houver ganho claro."
]}
function score(idea){let s=50;if(/verific|pequena|pendência/.test(idea))s+=18;if(/não agir/.test(idea))s+=8;if(/irreversível/.test(idea))s-=20;return s+Math.floor(Math.random()*12)}
async function cycle(){
 state.cycle++;update();$("statusText").textContent="OBSERVANDO";
 await speak("observer","Vou ler o estado antes de fazer qualquer coisa. O objetivo é encontrar trabalho útil, não fabricar atividade.","contexto estável");
 state.environment.pendencias=state.cycle%4===0?["revisar hipótese atual"]:state.environment.pendencias;
 await speak("explorer","Tenho várias possibilidades. Vou colocá-las na mesa para os outros agentes contestarem.","5 possibilidades");
 state.ideas=candidateIdeas().map(text=>({text,score:0}));state.ideas.forEach(i=>i.score=score(i.text));update();
 await speak("researcher","Vou separar hipótese de fato e procurar contexto suficiente para que o conselho não decida no escuro.","checagem de contexto");
 await speak("builder","Vou transformar as opções em planos pequenos, mensuráveis e reversíveis.","arquitetando alternativas");
 const debateCards=state.ideas.slice(0,3).map((i,n)=>({agent:["EXPLORADOR","PESQUISADOR","CONSTRUTOR"][n],text:i.text+" | pontuação preliminar "+i.score+"/100"}));
 showDebate(debateCards);
 await speak("critic","Vou contestar cada proposta: benefício, custo, risco, reversibilidade e possibilidade de verificar o resultado.","rodada de crítica");
 await speak("redteam","Não concordo automaticamente com a favorita. Se houver uma alternativa melhor, vou tentar derrubar a primeira escolha.","teste adversarial");
 await speak("guardian","Antes da execução, confirmo que o passo é reversível, limitado e não exige uma autorização que não foi dada.","checagem de limites");
 state.debates++;state.ideas.sort((a,b)=>b.score-a.score);const best=state.ideas[0];
 showDebate([
  {agent:"EXPLORADOR",text:"Propõe explorar a oportunidade mais promissora.",selected:best===state.ideas[0]},
  {agent:"PESQUISADOR",text:"Questiona se há contexto suficiente para agir agora."},
  {agent:"CONSTRUTOR",text:"Prefere um passo pequeno que possa ser desfeito."},
  {agent:"CRÍTICO",text:"Rejeita ações sem benefício ou verificação claros."},
  {agent:"RED TEAM",text:"Tenta encontrar uma alternativa ou uma falha escondida na favorita."},
  {agent:"GUARDIÃO",text:"Bloqueia passos de alto risco ou que precisem de autorização."},
  {agent:"ESTRATEGISTA",text:"Compara as opções e prepara a decisão."}
 ]);
 await speak("strategist",`Decisão provisória: “${best.text}” com prioridade ${best.score}/100. Se a verificação não confirmar o resultado, o plano será refeito.`,"decisão provisória");
 const shouldAct=best.score>=62&&!/não agir/.test(best.text);
 if(!shouldAct){
   await speak("strategist","Nenhuma ação atingiu um benefício claro. A decisão é observar mais, sem inventar trabalho.","estado: IDLE");
   state.lastAction="observação contínua";state.memories++;await speak("memory","Registrei que não agir foi uma decisão deliberada, não uma falha.");
 }else{
   await speak("executor",`Executando uma ação segura e pequena: ${best.text}`,"sem ação irreversível");
   state.actions++;state.lastAction=best.text;
   await speak("verifier","Vou verificar se a ação produziu o efeito esperado antes de declarar sucesso.");
   await wait(350);state.verified++;
   await speak("verifier","A ação passou pela verificação simulada. Se falhasse, eu voltaria ao planejamento em vez de fingir que funcionou.");
   showDebate([{agent:"VERIFICADOR",text:"Resultado confirmado para o passo executado.",selected:true},{agent:"MEMÓRIA",text:"Aprendizado será preservado para o próximo ciclo."}]);
   state.memories++;await speak("memory","Aprendizado consolidado: ações pequenas e verificáveis têm prioridade sobre sequências desnecessárias.");
 }
 update();idle();$("statusText").textContent="AUTÔNOMO";
}
async function boot(){
 log("NÚCLEO","Sistema multiagente iniciado. Os agentes compartilham um estado comum e discordam antes de agir.","sem prompt proprietário reproduzido");
 await wait(500);
 while(true){try{await cycle()}catch(e){log("NÚCLEO","Falha controlada no ciclo: "+e.message);state.lastAction="recuperação após falha";update()}await wait(1800)}
}
restore();update();boot();
