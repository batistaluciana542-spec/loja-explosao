import {makeMessage,validateMessage} from "./message-bus.js";
import {classifyPriority,containsSensitiveData,requiresHumanApproval} from "./sovereign-policy.js";
import {audit} from "./audit-log.js";

export const ORCHESTRATOR_VERSION="2.0.0";
export const AGENT_HIERARCHY=Object.freeze({
  sovereign:["orchestrator"],
  specialists:["observer","researcher","explorer","builder","critic","redteam","guardian","strategist","executor","verifier","memory"]
});

export class SovereignOrchestrator{
  constructor({maxTurns=5,maxLatencyMs=22000}={}){this.maxTurns=maxTurns;this.maxLatencyMs=maxLatencyMs;this.decisions=new Map();this.pending=[];this.active=new Map();}
  register(agent){this.active.set(agent.id,{...agent,status:"idle",failures:0,lastSeen:Date.now()})}
  handoff({from,to,objective,content,priority}){const m=makeMessage({from,to,objective,content,priority:priority||classifyPriority(objective)});if(!validateMessage(m))throw Error("Mensagem interna inválida");this.pending.push(m);audit({kind:"handoff",message:m});return m}
  speakOrder(messages=[]){return [...messages].sort((a,b)=>({CRITICO:4,ALTO:3,MEDIO:2,BAIXO:1}[b.priority]||0)-({CRITICO:4,ALTO:3,MEDIO:2,BAIXO:1}[a.priority]||0))}
  recordDecision(key,decision){this.decisions.set(key,{decision,time:new Date().toISOString()});audit({kind:"decision_recorded",key,decision})}
  alreadyDecided(key){return this.decisions.has(key)}
  approveAction({action,data={},explicitUserApproval=false}){const sensitive=containsSensitiveData(data);const approval=requiresHumanApproval(action);const allowed=!sensitive&&!approval||explicitUserApproval;const verdict=allowed?"APROVADO":"BLOQUEADO";audit({kind:"action_gate",action,verdict,sensitive,approval});return{allowed,verdict,reason:sensitive?"dados sensíveis":approval&&!explicitUserApproval?"aprovação humana necessária":"permitido"}}
  consolidate(partials=[]){const usable=partials.filter(Boolean).slice(-20);return{status:"partial-safe",count:usable.length,results:usable,decision:"usar somente resultados verificáveis e marcar lacunas explicitamente"}}
  fail(agent,error){const a=this.active.get(agent);if(a){a.failures++;a.status="error";a.lastError=String(error)}audit({kind:"agent_failure",agent,error})}
}
