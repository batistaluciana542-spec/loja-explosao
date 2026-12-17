export function localDeliberation({role,phase,mission,instruction,state}){
  const evidence=Array.isArray(state?.environment?.evidencias)?state.environment.evidencias.slice(-4):[];
  const ideas=Array.isArray(state?.ideas)?state.ideas.slice(-3).map(x=>typeof x==="string"?x:x.text):[];
  const sensitive=/senha|token|api[_ -]?key|secret|cpf|rg|cookie/i.test(JSON.stringify({mission,instruction}));
  const fala=phase==="DECISÃO"
    ?"Modo local: preservar o estado, usar apenas informação disponível e escolher uma ação verificável."
    :role+" analisou o contexto local sem consultar API externa.";
  return {fala,objetivo:mission,ideias:ideas.length?ideas:["dividir a tarefa em uma etapa pequena e verificável"],evidencias:evidence,hipoteses:[],contradicoes:[],riscos:sensitive?["dados potencialmente sensíveis mantidos localmente"]:[],alternativas:["agir apenas com evidência disponível","aguardar dados adicionais"],plano:["observar","avaliar","verificar"],decisao:"usar o caminho local e não enviar dados externos",acao:"observar e aguardar evidência melhor",criterio_verificacao:"nenhum dado sensível saiu do núcleo",proximo_agente:"verifier",confianca:70};
}
