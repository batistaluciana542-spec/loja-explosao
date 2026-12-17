export const MODES=[
 {id:"research",name:"Sala de Pesquisa Auditada",agents:["PESQUISADOR","AUDITOR","SOBERANO"],pipeline:["coletar","auditar","consolidar"]},
 {id:"agenda",name:"Conselho de Agenda",agents:["OBSERVADOR","ESTRATEGISTA","GUARDIÃO","SOBERANO"],pipeline:["ler","cruzar","planejar","validar","exportar"]},
 {id:"tribunal",name:"Tribunal de Decisões",agents:["DEFENSOR","CRÍTICO","RED TEAM","SOBERANO"],pipeline:["defender","atacar","comparar","decidir"]},
 {id:"project",name:"Planejador de Projetos",agents:["ESTRATEGISTA","CONSTRUTOR","CRÍTICO","VERIFICADOR"],pipeline:["quebrar","ordenar","testar","verificar"]},
 {id:"code-review",name:"Revisor Técnico",agents:["REVISOR","CONSTRUTOR","VERIFICADOR"],pipeline:["inspecionar","corrigir","validar"]},
 {id:"scenario",name:"Simulador de Cenários",agents:["EXPLORADOR","ESTRATEGISTA","RED TEAM","SOBERANO"],pipeline:["variar","simular","comparar","decidir"]},
 {id:"study",name:"Central de Estudos",agents:["ORGANIZADOR","PESQUISADOR","VERIFICADOR"],pipeline:["mapear","agendar","revisar"]},
 {id:"bottleneck",name:"Gestor de Gargalos",agents:["OBSERVADOR","CRÍTICO","CONSTRUTOR"],pipeline:["medir","localizar","destravar"]},
 {id:"governance",name:"Painel de Governança",agents:["GUARDIÃO","AUDITOR","SOBERANO"],pipeline:["auditar","vetar","autorizar"]}
];
export function getMode(id){return MODES.find(x=>x.id===id)||MODES[0]}
export function modeSummary(){return MODES.map(x=>x.id+" · "+x.name+" · "+x.pipeline.join(" → "))}
