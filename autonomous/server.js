const http = require("http");

const PORT = Number(process.env.PORT || 10000);
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const MODEL = process.env.OPENROUTER_MODEL || "openrouter/auto";
const SITE_URL = process.env.SITE_URL || "https://batistaluciana542-spec.github.io/loja-explosao/";
const ISAAC_OBSERVER_URL = String(process.env.ISAAC_OBSERVER_URL || "https://one-money.onrender.com").replace(/\/$/,"");
const ISAAC_OBSERVER_API_KEY = String(process.env.ISAAC_OBSERVER_API_KEY || "").trim();
const MAX_INPUT = 2_000_000;
const MAX_CONTEXT_MESSAGES = 80;

const fs = require("fs");
const path = require("path");
const STATIC_ROOT = path.join(__dirname, "autonomous");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon"
};

function serveStatic(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname); }
  catch { return false; }
  if (pathname === "/" || pathname === "/autonomous" || pathname === "/autonomous/") pathname = "/index.html";
  else if (pathname.startsWith("/autonomous/")) pathname = pathname.slice("/autonomous".length);
  else return false;
  const safe = path.normalize(pathname);
  if (safe.includes("..")) return false;
  const file = path.join(STATIC_ROOT, safe);
  if (!file.startsWith(STATIC_ROOT + path.sep)) return false;
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile()) return false;
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-cache, no-store, must-revalidate"
    });
    if (req.method === "HEAD") return res.end();
    res.end(fs.readFileSync(file));
    return true;
  } catch { return false; }
}

const SOVEREIGN_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    fala: { type: "string" },
    objetivo: { type: "string" },
    ideias: { type: "array", items: { type: "string" } },
    evidencias: { type: "array", items: { type: "string" } },
    hipoteses: { type: "array", items: { type: "string" } },
    contradicoes: { type: "array", items: { type: "string" } },
    riscos: { type: "array", items: { type: "string" } },
    alternativas: { type: "array", items: { type: "string" } },
    plano: { type: "array", items: { type: "string" } },
    decisao: { type: "string" },
    acao: { type: "string" },
    criterio_verificacao: { type: "string" },
    proximo_agente: { type: "string" },
    confianca: { type: "number" },
    premissas: { type: "array", items: { type: "string" } },
    fatos: { type: "array", items: { type: "string" } },
    inferencia: { type: "string" },
    autocritica: { type: "string" },
    contraexemplo: { type: "string" },
    planoB: { type: "string" },
    impactoSegundaOrdem: { type: "string" },
    oQueFoiDescartado: { type: "array", items: { type: "string" } },
    oQueNaoSabe: { type: "array", items: { type: "string" } },
    sintese: { type: "string" }
  },
  required: [
    "fala","objetivo","ideias","evidencias","hipoteses","contradicoes",
    "riscos","alternativas","plano","decisao","acao","criterio_verificacao",
    "proximo_agente","confianca","premissas","fatos","inferencia","autocritica","contraexemplo","planoB","impactoSegundaOrdem","oQueFoiDescartado","oQueNaoSabe","sintese"
  ]
};

function send(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
  });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", chunk => {
      data += chunk;
      if (data.length > MAX_INPUT) {
        reject(new Error("Payload muito grande."));
        req.destroy();
      }
    });
    req.on("end", () => {
      try { resolve(data ? JSON.parse(data) : {}); }
      catch { reject(new Error("JSON inválido.")); }
    });
    req.on("error", reject);
  });
}

function sanitizeObserverText(value){
 return String(value??"")
  .replace(/(?:api[_ -]?key|authorization|bearer|token|secret|password|senha)\s*[:=]\s*[^\s,;]+/gi,"=[REDACTED]")
  .replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g,"[CPF REDACTED]")
  .replace(/\b\d{11}\b/g,"[NÚMERO SENSÍVEL REDACTED]")
  .replace(/\s+/g," ").trim().slice(0,700);
}

async function fetchIsaacObservation(limit=80){
  const headers={"Accept":"application/json"};
  if(ISAAC_OBSERVER_API_KEY)headers["x-api-key"]=ISAAC_OBSERVER_API_KEY;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),9000);
  try{
    const [monitorRes,conversationRes]=await Promise.all([
      fetch(ISAAC_OBSERVER_URL+"/api/monitor?limit="+encodeURIComponent(limit)+"&telemetryLimit="+encodeURIComponent(limit)+"&learningLimit=100",{headers,signal:controller.signal}),
      fetch(ISAAC_OBSERVER_URL+"/api/conversation?all=1",{headers,signal:controller.signal})
    ]);
    const monitor=await monitorRes.json().catch(()=>({}));
    const conversation=await conversationRes.json().catch(()=>({}));
    if(!monitorRes.ok && !conversationRes.ok)throw new Error("Isaac respondeu com erro HTTP.");
    const logs=(Array.isArray(monitor.logs)?monitor.logs:[]).slice(-limit).map(x=>({...x,message:sanitizeObserverText(typeof x.message==="string"?x.message:JSON.stringify(x.message||x.data||""))}));
    const telemetry=(Array.isArray(monitor.telemetry)?monitor.telemetry:[]).slice(-limit).map(x=>({...x,detail:sanitizeObserverText(x.detail||x.message||JSON.stringify(x))}));
    const learning=(Array.isArray(monitor.learning)?monitor.learning:[]).slice(-100).map(x=>({...x,content:sanitizeObserverText(x.content||x.text||"")}));
    const messages=(Array.isArray(conversation.messages)?conversation.messages:[]).slice(-100).map(x=>({...x,content:sanitizeObserverText(x.content||x.message||x.text||"")}));
    const system=monitor.system||{};
    const memory=monitor.memory||{};
    const summary=[];
    const add=(kind,text,time)=>{if(text)summary.push({kind,text:String(text).slice(0,700),time:time||new Date().toLocaleTimeString("pt-BR")});};
    add("CONVERSA",messages.length+" mensagens recentes observadas");
    for(const x of messages.slice(-12)){
      const role=String(x.role||x.from||"").toUpperCase();
      const content=sanitizeObserverText(x.content||x.message||x.text||"");
      if(content)add(role==="USER"?"USUÁRIO":"ISAAC",content);
    }
    for(const x of logs.slice(-18)){
      const kind=String(x.kind||x.agent||"LOG");
      const payload=sanitizeObserverText(typeof x.message==="string"?x.message:JSON.stringify(x.message||x.data||""));
      if(payload)add(kind,payload,x.time);
    }
    if(system.voice!==undefined)add("VOZ",system.voice?"ElevenLabs/TTS configurado":"TTS não configurado");
    if(memory.learnedExamples!==undefined)add("APRENDIZADO",memory.learnedExamples+" exemplos persistidos");
    return {
      ok:true,available:true,status:"online",source:ISAAC_OBSERVER_URL,
      fetchedAt:new Date().toISOString(),
      health:{ok:true,observer:"monitor",engine:system.engine||"Isaac Core"},
      system,memory,conversation:{messages:messages.length,totalMessages:messages.length},
      logs,telemetry,learning,summary:summary.slice(-80),errors:[]
    };
  }finally{clearTimeout(timer);}
}

function systemPrompt(phase, role) {
  return [
    "Você é o cérebro soberano de coordenação de um laboratório autônomo que existe para evoluir o Isaac.",
    "O OpenRouter é a autoridade deliberativa central deste ciclo. Os demais agentes são especialistas consultados por você.",
    "Seu trabalho é observar o Isaac, descobrir melhorias, formular hipóteses, comparar alternativas, contestar propostas, projetar testes e verificar resultados. Este projeto não agenda compromissos nem executa tarefas pessoais.",
    "Não trate uma sugestão de outro agente como verdade sem avaliação.",
    "Você participa de TODAS as etapas desta investigação. Nunca devolva uma resposta genérica apenas para manter a conversa andando.",
    "Sua resposta precisa reagir ao contexto real recebido, citar pelo menos um sinal concreto do Isaac quando existir e produzir um avanço novo para a investigação.",
    "O papel do agente deve mudar o conteúdo: observador encontra sinais reais; explorador combina sinais em hipóteses novas; pesquisador identifica evidências e lacunas; crítico tenta derrubar a hipótese; red team cria contraexemplos; guardião testa riscos; estrategista escolhe entre alternativas concretas; construtor transforma a melhor proposta em desenho técnico; verificador define reprodução e métricas; memória consolida aprendizados; orquestrador fecha o ciclo e escolhe a próxima investigação.",
    "Se não houver dados suficientes para uma conclusão, diga exatamente qual dado falta. Não preencha a lacuna com frases genéricas.",
    "Nunca invente fatos, pesquisas, ferramentas usadas, ações realizadas ou resultados.",
    "Separe claramente evidência, hipótese, risco e decisão.",
    "Toda fala deve acrescentar pelo menos uma destas coisas: nova hipótese, evidência interpretada, contraexemplo, risco específico, alternativa, teste, correção ou conclusão."
    "Quando faltar informação, diga o que falta e indique como verificar.",
    "Não exponha cadeia de pensamento privada passo a passo. A propriedade 'fala' deve ser uma justificativa operacional resumida, não uma transcrição de raciocínio interno.",
    "As propostas devem respeitar as políticas do sistema, ser autorizadas, seguras, reversíveis quando possível e verificáveis. Não aplique alterações no Isaac automaticamente: entregue propostas técnicas e critérios de teste.",
    "Fase atual: " + phase,
    "Papel solicitado nesta passagem: " + role,
    "Responda em português do Brasil.",
    "Antes da decisão, registre premissas, fatos confirmados, hipótese/inferência, autocrítica, contraexemplo, riscos, plano B quando relevante, impacto de segunda ordem, descartes e o que não sabe.",
    "Use confiança de 0 a 100. Priorize qualidade do Isaac: memória, interpretação, pesquisa, voz, autonomia, segurança, desempenho, testes, observabilidade e integração. Não invente resultados de implementação.",
    "Quando a fase for RESUMO FINAL, produza uma consolidação concreta do ciclo: melhoria mais promissora, evidências que sustentam, críticas que sobreviveram, riscos restantes, teste que deve ser feito, o que foi descartado e próximo foco. Não repita frases de manutenção da conversa."
    "Não revele cadeia de pensamento privada. Os campos estruturados são justificativas operacionais auditáveis, não raciocínio oculto literal.",
    "Retorne SOMENTE JSON válido no schema fornecido."
  ].join("\n");
}

async function callOpenRouter(body) {
  if (!OPENROUTER_API_KEY) {
    throw new Error("OPENROUTER_API_KEY não configurada no Render.");
  }

  const mission = String(body.mission || "");
  const state = body.state || {};
  const conversation = Array.isArray(body.conversation)
    ? body.conversation.slice(-MAX_CONTEXT_MESSAGES)
    : [];
  const role = String(body.role || "ORQUESTRADOR IA");
  const phase = String(body.phase || "deliberacao");
  const sessionId = String(body.sessionId || "isaac-autonomous-default").slice(0, 256);

  const user = JSON.stringify({
    role,
    phase,
    mission,
    state,
    conversation
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 22000);

  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Authorization": "Bearer " + OPENROUTER_API_KEY,
        "Content-Type": "application/json",
        "HTTP-Referer": SITE_URL,
        "X-Title": "Isaac Autonomous Core"
      },
      body: JSON.stringify({
        model: MODEL,
        session_id: sessionId,
        messages: [
          { role: "system", content: systemPrompt(phase, role) },
          { role: "user", content: user }
        ],
        plugins: [
          {
            id: "auto-router",
            cost_tier: "max"
          }
        ],
        reasoning: {
          effort: "high",
          summary: "concise"
        },
        provider: {
          require_parameters: true,
          allow_fallbacks: true
        },
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "isaac_sovereign_cycle",
            strict: true,
            schema: SOVEREIGN_SCHEMA
          }
        },
        max_completion_tokens: 2200
      })
    });

    const raw = await response.text();
    let data;
    try { data = JSON.parse(raw); } catch { data = { raw }; }

    if (!response.ok) {
      throw new Error(data?.error?.message || "OpenRouter HTTP " + response.status);
    }

    const content = data?.choices?.[0]?.message?.content || data?.result || "";
    let result = content;
    if (typeof content === "string") {
      try { result = JSON.parse(content); } catch {
        throw new Error("OpenRouter não retornou JSON estruturado.");
      }
    }

    return {
      ok: true,
      result,
      model: data?.model || MODEL,
      provider: "OpenRouter",
      phase,
      role,
      sessionId,
      usage: data?.usage || null
    };
  } finally {
    clearTimeout(timer);
  }
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, {});

  if (req.method === "GET" && req.url === "/health") {
    return send(res, 200, {
      ok: true,
      service: "Isaac Autonomous Core",
      status: "online",
      provider: "OpenRouter",
      model: MODEL,
      sovereignty: "OpenRouter deliberativo central",
      maxReasoning: true,
      autoRouterCostTier: "max",
      structuredOutputs: true,
      keyConfigured: Boolean(OPENROUTER_API_KEY),
      observerUrl: "/autonomous/",
      isaacObserver: ISAAC_OBSERVER_URL,
      isaacObserverKeyConfigured: Boolean(ISAAC_OBSERVER_API_KEY),
      time: new Date().toISOString()
    });
  }

  if (req.method === "GET" && req.url.startsWith("/api/isaac-observation")) {
    try {
      const u = new URL(req.url, "http://localhost");
      const limit = Math.max(10, Math.min(100, Number(u.searchParams.get("limit") || 80)));
      return send(res, 200, await fetchIsaacObservation(limit));
    } catch (error) {
      return send(res, 502, {ok:false,available:false,status:"erro",source:ISAAC_OBSERVER_URL,error:error?.name==="AbortError"?"Timeout ao observar o Isaac.":(error?.message||"Falha ao observar o Isaac.")});
    }
  }

  if (serveStatic(req, res)) return;

  if (req.method === "POST" && req.url === "/api/ai") {
    try {
      const body = await readBody(req);
      const result = await callOpenRouter(body);
      return send(res, 200, result);
    } catch (error) {
      return send(res, 502, {
        ok: false,
        error: error?.name === "AbortError"
          ? "OpenRouter excedeu o tempo limite."
          : (error?.message || "Falha no gateway de IA.")
      });
    }
  }

  return send(res, 404, {
    ok: false,
    error: "Rota não encontrada.",
    routes: ["GET /", "GET /health", "POST /api/ai"]
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("Isaac Autonomous Core rodando na porta " + PORT);
  console.log("OpenRouter configurado: " + Boolean(OPENROUTER_API_KEY));
  console.log("Modo soberano: Auto Router cost_tier=max + reasoning=high + JSON Schema.");
});
