import {SovereignOrchestrator} from "./sovereign-orchestrator.js";
import {makeMessage,validateMessage} from "./message-bus.js";
import {validateEvent,conflicts} from "./agenda-engine.js";
export function runSovereignCommunicationTests(){
  const o=new SovereignOrchestrator();
  ["observer","researcher","critic","orchestrator"].forEach(id=>o.register({id}));
  const a=o.handoff({from:"observer",to:"researcher",objective:"verificar contexto",content:"Fato explícito",priority:"ALTO"});
  const b=o.handoff({from:"researcher",to:"critic",objective:"contestar evidência",content:"Evidência precisa de validação",priority:"MEDIO"});
  const c=o.handoff({from:"critic",to:"orchestrator",objective:"decidir",content:"Risco identificado",priority:"CRITICO"});
  const event={title:"Teste",start:new Date(Date.now()+3600000).toISOString(),end:new Date(Date.now()+7200000).toISOString(),objective:"validar agenda",deliverable:"resultado"};
  const overlap=conflicts([event],{...event,start:new Date(Date.now()+4500000).toISOString(),end:new Date(Date.now()+8100000).toISOString()});
  return {messages:[a,b,c].every(validateMessage),threeAgents:a&&b&&c,priority:o.speakOrder([a,b,c])[0].priority,agendaValid:validateEvent(event).ok,overlapDetected:overlap.length>0};
}
