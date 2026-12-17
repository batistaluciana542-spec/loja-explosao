export const AGENDA_RULES={bufferMinutes:15,maxProductiveHours:8,minQuality:8};
const norm=v=>String(v??"").trim();
export function vetoProposal({proposal,events=[],now=Date.now(),maxProductiveHours=AGENDA_RULES.maxProductiveHours}={}){
 const errors=[];
 const start=new Date(proposal?.start).getTime(),end=new Date(proposal?.end).getTime();
 if(!norm(proposal?.title)||!norm(proposal?.objective)||!norm(proposal?.deliverable)) errors.push("título, objetivo e entregável são obrigatórios");
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start) errors.push("horário inválido");
 if(Number.isFinite(start)&&start<now) errors.push("horário no passado");
 if(Number.isFinite(start)&&Number.isFinite(end)){
  const clash=events.find(e=>start < new Date(e.end).getTime()+15*60000 && end > new Date(e.start).getTime()-15*60000);
  if(clash) errors.push("conflito ou intervalo inferior a 15 minutos com "+clash.title);
  const dayStart=new Date(start);dayStart.setHours(0,0,0,0);const dayEnd=new Date(dayStart);dayEnd.setDate(dayEnd.getDate()+1);
  const productive=events.filter(e=>{const s=new Date(e.start).getTime();return s>=dayStart.getTime()&&s<dayEnd.getTime()}).reduce((n,e)=>n+(new Date(e.end)-new Date(e.start))/3600000,0)+(end-start)/3600000;
  if(productive>maxProductiveHours) errors.push("limite diário de "+maxProductiveHours+" horas produtivas excedido");
 }
 if(norm(proposal?.text).length<12) errors.push("texto vago ou curto demais");
 return {approved:errors.length===0,errors};
}
export function judgeProposal({proposal,events=[]}={}){
 const g=vetoProposal({proposal,events});
 const agenda=g.approved?3:0;
 const duration=Number(proposal?.estimatedMinutes||0);
 const realistic=duration>0&&duration<=480?3:0;
 const direct=norm(proposal?.text).length>=20&&norm(proposal?.text).length<=500?4:2;
 const score=agenda+realistic+direct;
 return {score,approved:g.approved&&score>=8,criteria:{agenda:agenda/3*10,realistic:realistic/3*10,direct:direct/4*10},errors:g.errors};
}
export function silentResearch(events=[],now=Date.now()){
 const upcoming=events.filter(e=>new Date(e.end).getTime()>now).sort((a,b)=>new Date(a.start)-new Date(b.start)).slice(0,3);
 const lines=upcoming.map(e=>new Date(e.start).toLocaleString("pt-BR",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"})+" · "+e.title);
 return lines.length?lines:["Nenhum compromisso confirmado disponível."];
}
export function planB(proposal,events=[]){
 const start=new Date(proposal.start),duration=new Date(proposal.end)-start;
 const candidates=[new Date(start.getTime()+30*60000),new Date(start.getTime()-30*60000),new Date(start.getTime()+24*3600000)];
 const free=candidates.find(s=>!vetoProposal({proposal:{...proposal,start:s.toISOString(),end:new Date(s.getTime()+duration).toISOString(),text:proposal.text},events}).errors.length);
 return free?{type:"move",start:free.toISOString(),reason:"primeiro horário alternativo que respeita as regras"}:{type:"cut",reason:"remover ou encurtar este bloco antes dos demais"};
}
export function preferences(){
 try{return JSON.parse(localStorage.getItem("isaac-sovereign-preferences-v1")||"{}")}catch{return {}}
}
export function rememberPreference(type,value){
 const p=preferences();p[type]=Array.isArray(p[type])?[...new Set([...p[type],value])].slice(-30):[value];localStorage.setItem("isaac-sovereign-preferences-v1",JSON.stringify(p));return p;
}
export function intervention(command){
 const c=norm(command).toLowerCase();
 return {command,rule:c.includes("manhã livre")?"manhã livre":c.includes("tarde livre")?"tarde livre":c.includes("sem compromisso")?"sem compromisso":command};
}
export function executiveSummary(events=[],workDayHours=16){
 const total=events.reduce((n,e)=>n+(new Date(e.end)-new Date(e.start))/3600000,0);
 return {commitments:events.length,occupiedHours:Number(total.toFixed(2)),freeHours:Number(Math.max(0,workDayHours-total).toFixed(2)),ics:true};
}
