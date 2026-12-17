import { researchWikipedia, fetchHolidays, readLocalFile, parseICS, compareOptions, sanitizeExternalText, externalPolicy } from "./external-connectors.js";
import { auditResearchPacket } from "./research-audit.js";
import { addTrigger, listTriggers, removeTrigger, matchTriggers } from "./trigger-engine.js";
import { scoreComparison } from "./comparison-engine.js";
import { deepResearch, clearResearchCache, researchHealth } from "./research-engine.js";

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
    const packet=await deepResearch(q,{mode:"deep"});
    const auditPacket={
      sourceType:"external-untrusted",
      sourceCount:packet.sourceCount,
      enoughSources:packet.enoughSources,
      facts:packet.facts.map(x=>x.title+": "+x.text),
      hypotheses:packet.hypotheses,
      unknowns:packet.unknowns,
      contradictions:packet.contradictions,
      confidence:packet.confidence,
      generatedQueries:packet.generatedQueries
    };
    const item={query:q,time:new Date().toISOString(),sourceCount:packet.sourceCount,audit:auditPacket,cacheHit:packet.cacheHit};
    state.research.push(item);state.research=state.research.slice(-30);save(state);
    window.sovereignControl?.fire({command:"pesquisa "+q});
    const verdict=packet.enoughSources?"CRUZAMENTO MÍNIMO ATENDIDO":"CRUZAMENTO INSUFICIENTE";
    log("Pesquisa profunda: "+packet.sourceCount+" fonte(s) · "+verdict+" · confiança "+packet.confidence+".","PESQUISA AUDITADA");
    return item;
  }catch(e){log("Pesquisa bloqueada: "+e.message,"SEGURANÇA");return {error:e.message}}
}

