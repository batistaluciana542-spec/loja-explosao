# Isaac Autonomous Core

Laboratório isolado para a camada autônoma do Isaac.

## Arquitetura atual

O OpenRouter é o cérebro deliberativo central do ciclo. O Auto Router é configurado no nível máximo de custo (cost_tier=max) para priorizar modelos de maior capacidade dentro das políticas da conta. O sistema também pede reasoning alto e saída estruturada por JSON Schema. O modelo efetivamente escolhido é registrado na interface.

Especialistas não são autoridades concorrentes. Eles são funções consultadas pelo cérebro central:

1. OBSERVADOR + PESQUISADOR: coleta estado, separa fatos de hipóteses e aponta lacunas.
2. EXPLORADOR + CONSTRUTOR: gera alternativas e transforma ideias em passos.
3. CRÍTICO + RED TEAM + GUARDIÃO: tenta quebrar a proposta e verifica riscos e limites.
4. ORQUESTRADOR IA / SOBERANO: compara tudo e toma a decisão deliberativa do ciclo.
5. EXECUTOR: recebe somente a ação autorizada.
6. VERIFICADOR: confirma o resultado e pode reprovar a alegação de sucesso.
7. MEMÓRIA: registra sucessos, falhas e decisões para o próximo ciclo.

## Ciclo

OBSERVAR → GERAR ALTERNATIVAS → CONTRAPROVAR → DECIDIR → AUTORIZAR → EXECUTAR → VERIFICAR → APRENDER → novo ciclo.

## Transparência

A tela mostra a conversa operacional entre os agentes: quem falou, para quem, horário, mensagem, fase, confiança, evidências, hipóteses, contradições, riscos, alternativas, plano, decisão, critério de verificação e resultado.

A interface não expõe cadeia de pensamento privada passo a passo. Ela mostra justificativas operacionais e resultados auditáveis.

## OpenRouter

O gateway usa:

- openrouter/auto;
- Auto Router com cost_tier=max;
- reasoning high;
- JSON Schema estrito;
- provider.require_parameters=true;
- fallback de provedor;
- session_id por ciclo;
- registro de modelo e uso retornados pela API.

Structured Outputs são usados para evitar respostas livres difíceis de interpretar. O OpenRouter documenta suporte a JSON Schema em modelos compatíveis e a configuração de reasoning para modelos que suportam raciocínio.

## Execução

A primeira versão continua limitada a ações de laboratório simuladas. A autonomia deliberativa foi ampliada, mas ferramentas externas, ações irreversíveis e permissões reais continuam separadas do cérebro.

Isso é proposital: uma decisão de IA não deve virar automaticamente uma alteração real sem uma camada de autorização e verificação.

## Deploy

Frontend:

https://batistaluciana542-spec.github.io/loja-explosao/

Gateway Render:

- GET /
- GET /health
- POST /api/ai

Variáveis do Render:

- OPENROUTER_API_KEY
- OPENROUTER_MODEL=openrouter/auto
- SITE_URL=https://batistaluciana542-spec.github.io/loja-explosao/

Nunca coloque a chave do OpenRouter no frontend ou no GitHub.

## Origem do projeto

Este módulo implementa conceitos gerais de engenharia de agentes, planejamento, crítica, verificação, recuperação de falhas e coordenação multiagente. Não copia prompts proprietários ou material vazado.