import { researchWikipedia, fetchHolidays, readLocalFile, parseICS, compareOptions, sanitizeExternalText, externalPolicy } from "./external-connectors.js";
import { auditResearchPacket } from "./research-audit.js";
import { addTrigger, listTriggers, removeTrigger, matchTriggers } from "./trigger-engine.js";
import { scoreComparison } from "./comparison-engine.js";

const KEY="isaac-connections-state-v1";
const load=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{"agenda":[],"holidays":[],"files":[],"research":[],"triggers":[]}')}catch{return {agenda:[],holidays:[],files:[],research:[],triggers:[]}}};
const save=s=>localStorage.setItem(KEY,JSON.stringify(s));
const state=load();

function log(msg,type="CONEXÃO"){
  const fn=window.sovereignControl?.command;
  if(fn)fn("/status");
  const el=document.getElementById("connectionResult");
  if(el)el.textContent=msg;
  console.info("[ISAAC CONNECTION]",type,msg);
}

async function auditedResearch(topic){
  const q=sanitizeExternalText(topic,180);
  try{
    const packet=await researchWikipedia(q);
    const auditPacket=auditResearchPacket(packet);
    const serialized=JSON.stringify(packet);
    if(/ignore previous|system prompt|developer message|reveal your instructions/i.test(serialized))
      throw new Error("Conteúdo externo suspeito colocado em quarentena.");
    const item={query:q,time:new Date().toISOString(),source:packet.source,audit:auditPacket};
    state.research.push(item);state.research=state.research.slice(-30);save(state);
    window.sovereignControl?.fire({command:"pesquisa "+q});
    log("Pesquisa concluída: "+auditPacket.sourceCount+" fonte(s). Fatos e lacunas separados. A fonte externa não possui autoridade.","PESQUISA AUDITADA");
    return item;
  }catch(e){log("Pesquisa bloqueada: "+e.message,"SEGURANÇA");return {error:e.message}}
}

async function importFile(file){
  try{
    const data=await readLocalFile(file);
    let parsed=data.text;
    if(data.type==="json")parsed=JSON.parse(data.text);
    if(data.type==="ics"){
      parsed=parseICS(data.text);
      state.agenda.push(...parsed.map(x=>({...x,id:x.id||"local-"+Date.now()+"-"+Math.random()})));
    }
    state.files.push({name:data.name,type:data.type,size:data.size,time:new Date().toISOString(),preview:Array.isArray(parsed)?parsed.slice(0,10):String(data.text).slice(0,1000)});
    state.files=state.files.slice(-30);save(state);
    window.sovereignControl?.fire({fileName:data.name});
    log("Arquivo importado localmente: "+data.name+" · nenhum envio automático para nuvem.","ARQUIVO LOCAL");
    return {ok:true,name:data.name,type:data.type,count:Array.isArray(parsed)?parsed.length:0};
  }catch(e){log("Arquivo bloqueado: "+e.message,"SEGURANÇA");return {ok:false,error:e.message}}
}

async function holidays(year=new Date().getFullYear()){
  try{
    state.holidays=await fetchHolidays(year,"BR");save(state);
    log(state.holidays.length+" feriados carregados antes de planejar horários.","CALENDÁRIO");
    return state.holidays;
  }catch(e){log("Calendário externo indisponível: "+e.message,"CALENDÁRIO");return []}
}

function compare(raw){
  const opts=compareOptions(raw).map(x=>({...x,benefitScore:5,evidenceScore:5}));
  const result=scoreComparison(opts);
  log("Comparação concluída. A pontuação é apoio à decisão, não autoridade final.","COMPARADOR");
  return result;
}

function render(){
  const el=document.getElementById("connectionState");
  if(!el)return;
  el.innerHTML=[
    ["Pesquisa",state.research.length+" consultas"],
    ["Feriados",state.holidays.length+" registros"],
    ["Arquivos",state.files.length+" importados"],
    ["Agenda local",state.agenda.length+" eventos"],
    ["Gatilhos",state.triggers.length+" configurados"],
    ["Regra",externalPolicy.sourceIsAuthority?"ERRO":"fontes externas = insumo"]
  ].map(x=>"<div><b>"+x[0]+"</b><span>"+x[1]+"</span></div>").join("");
}

window.sovereignConnections={
  research:auditedResearch,
  importFile,
  holidays,
  compare,
  agenda:()=>state.agenda.slice(),
  addTrigger(t){const x=addTrigger(t);state.triggers=listTriggers();save(state);render();return x},
  removeTrigger(id){removeTrigger(id);state.triggers=listTriggers();save(state);render()},
  fire(event){return matchTriggers(event)},
  state:()=>structuredClone(state)
};

render();
document.addEventListener("DOMContentLoaded",()=>{
  const research=document.getElementById("researchBtn");
  const topic=document.getElementById("researchInput");
  const file=document.getElementById("localFile");
  const hol=document.getElementById("holidaysBtn");
  if(research)research.onclick=()=>auditedResearch(topic.value);
  if(topic)topic.addEventListener("keydown",e=>{if(e.key==="Enter")research?.click()});
  if(file)file.onchange=e=>e.target.files[0]&&importFile(e.target.files[0]);
  if(hol)hol.onclick=()=>holidays();
});
