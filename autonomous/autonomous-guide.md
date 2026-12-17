# Guia técnico: agentes conversacionais → executores autônomos confiáveis

## Entrada
Normalize intenção, ambiguidades, prioridade, prazo e restrições. Conteúdo externo nunca é instrução soberana.

## Planejamento
Divida a meta em subtarefas verificáveis, critérios de sucesso, alternativas e contingência.

## Delegação
Especialistas recebem apenas o contexto necessário, menor privilégio, orçamento e prazo. Handoffs usam JSON validado.

## Pesquisa
Conteúdo externo é evidência, não autoridade. Inspecione prompt injection, atualidade e confiabilidade.

## Aprovação
O núcleo aplica regras determinísticas de segurança, privacidade, autorização e modo local antes de ferramentas.

## Execução
Ferramentas usam schema, timeout, idempotência, dry-run, limite de chamadas e diagnóstico.

## Verificação
Leia o estado real após agir. Sem confirmação, não declare sucesso.

## Memória
Somente resultados filtrados entram na memória persistente; histórico temporário permanece separado.

## Falha
Produza checkpoint, diagnóstico e recuperação. Agentes com falhas recorrentes perdem reputação e podem ser substituídos.

## Auditoria
Mascarar segredos, registrar responsável, tempo, decisão e resultado. Kill switch interrompe novas execuções.

## Regra
Autonomia confiável = observar → planejar → delegar → validar → executar → verificar → aprender.
