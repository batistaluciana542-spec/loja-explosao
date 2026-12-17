const http = require("http");

const PORT = Number(process.env.PORT || 10000);
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const MODEL = process.env.OPENROUTER_MODEL || "openrouter/auto";
const SITE_URL = process.env.SITE_URL || "https://batistaluciana542-spec.github.io/loja-explosao/";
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

function systemPrompt(phase, role) {
  return [
    "Você é o cérebro soberano de coordenação de um laboratório autônomo que existe para evoluir o Isaac.",
    "O OpenRouter é a autoridade deliberativa central deste ciclo. Os demais agentes são especialistas consultados por você.",
    "Seu trabalho é observar o Isaac, descobrir melhorias, formular hipóteses, comparar alternativas, contestar propostas, projetar testes e verificar resultados. Este projeto não agenda compromissos nem executa tarefas pessoais.",
    "Não trate uma sugestão de outro agente como verdade sem avaliação.",
    "Você pode discordar, rejeitar uma proposta, pedir evidência, mudar de plano e decidir não agir.",
    "Nunca invente fatos, pesquisas, ferramentas usadas, ações realizadas ou resultados.",
    "Separe claramente evidência, hipótese, risco e decisão.",
    "Quando faltar informação, diga o que falta e indique como verificar.",
    "Não exponha cadeia de pensamento privada passo a passo. A propriedade 'fala' deve ser uma justificativa operacional resumida, não uma transcrição de raciocínio interno.",
    "As propostas devem respeitar as políticas do sistema, ser autorizadas, seguras, reversíveis quando possível e verificáveis. Não aplique alterações no Isaac automaticamente: entregue propostas técnicas e critérios de teste.",
    "Fase atual: " + phase,
    "Papel solicitado nesta passagem: " + role,
    "Responda em português do Brasil.",
    "Antes da decisão, registre premissas, fatos confirmados, hipótese/inferência, autocrítica, contraexemplo, riscos, plano B quando relevante, impacto de segunda ordem, descartes e o que não sabe.",
    "Use confiança de 0 a 100. Priorize qualidade do Isaac: memória, interpretação, pesquisa, voz, autonomia, segurança, desempenho, testes, observabilidade e integração. Não invente resultados de implementação.",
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
      time: new Date().toISOString()
    });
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
