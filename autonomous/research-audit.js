export function auditResearchPacket(packet){
  const pages=Array.isArray(packet?.pages)?packet.pages:[];
  const facts=[],hypotheses=[],unknowns=[],warnings=[];
  for(const p of pages){
    if(!p.extract){unknowns.push("Fonte sem conteúdo: "+p.title);continue}
    facts.push(p.title+": "+p.extract.slice(0,900));
  }
  if(!pages.length)warnings.push("Nenhuma fonte relevante retornada.");
  return {
    sourceType:"external-untrusted",
    facts:facts.slice(0,8),
    hypotheses:hypotheses.slice(0,8),
    unknowns:unknowns.slice(0,8),
    warnings:warnings.slice(0,8),
    sourceCount:pages.length,
    requiresSovereignValidation:true
  };
}
