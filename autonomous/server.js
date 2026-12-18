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
  if (pathname === "/") pathname = "/pedido.html";
  else if (pathname === "/autonomous" || pathname === "/autonomous/") pathname = "/index.html";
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
    "Toda fala deve acrescentar pelo menos uma destas coisas: nova hipótese, evidência interpretada, contraexemplo, risco específico, alternativa, teste, correção ou conclusão.",
    "Quando faltar informação, diga o que falta e indique como verificar.",
    "Não exponha cadeia de pensamento privada passo a passo. A propriedade 'fala' deve ser uma justificativa operacional resumida, não uma transcrição de raciocínio interno.",
    "As propostas devem respeitar as políticas do sistema, ser autorizadas, seguras, reversíveis quando possível e verificáveis. Não aplique alterações no Isaac automaticamente: entregue propostas técnicas e critérios de teste.",
    "Fase atual: " + phase,
    "Papel solicitado nesta passagem: " + role,
    "Responda em português do Brasil.",
    "Antes da decisão, registre premissas, fatos confirmados, hipótese/inferência, autocrítica, contraexemplo, riscos, plano B quando relevante, impacto de segunda ordem, descartes e o que não sabe.",
    "Use confiança de 0 a 100. Priorize qualidade do Isaac: memória, interpretação, pesquisa, voz, autonomia, segurança, desempenho, testes, observabilidade e integração. Não invente resultados de implementação.",
    "Quando a fase for RESUMO FINAL, produza uma consolidação concreta do ciclo: melhoria mais promissora, evidências que sustentam, críticas que sobreviveram, riscos restantes, teste que deve ser feito, o que foi descartado e próximo foco. Não repita frases de manutenção da conversa.",
    "Não revele cadeia de pensamento privada. Os campos estruturados são justificativas operacionais auditáveis, não raciocínio oculto literal.",
    "Retorne SOMENTE JSON válido no schema fornecido."
  ].join("\n");
}


// =====================================================
// CONSELHO DE IAS DO PRIMORIS
// Cada especialista usa um provedor diferente quando a chave
// estiver configurada. O OpenRouter continua como árbitro.
// =====================================================
const PROVIDER_MODELS = {
  gemini: process.env.GEMINI_MODEL || "gemini-3.8-flash",
  groq: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
  openai: process.env.OPENAI_MODEL || "gpt-4o-mini",
  cloudflare: process.env.CLOUDFLARE_MODEL || "@cf/openai/gpt-oss-120b",
  openrouter: MODEL
};

const ROLE_PROVIDER = {
  orchestrator: "openrouter",
  observer: "gemini",
  explorer: "groq",
  researcher: "cloudflare",
  critic: "openrouter",
  redteam: "groq",
  guardian: "cloudflare",
  strategist: "openrouter",
  builder: "gemini",
  executor: "groq",
  verifier: "cloudflare",
  memory: "groq"
};

function providerConfigured(provider) {
  if (provider === "gemini") return Boolean(process.env.GEMINI_API_KEY);
  if (provider === "groq") return Boolean(process.env.GROQ_API_KEY);
  if (provider === "openai") return Boolean(process.env.OPENAI_API_KEY);
  if (provider === "cloudflare") return Boolean(process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID);
  if (provider === "openrouter") return Boolean(OPENROUTER_API_KEY);
  return false;
}

function providerForRole(role) {
  const key=String(role||"").toLowerCase();
  if(key.includes("orquestrador")||key.includes("orchestrator")||key.includes("soberano")) return "openrouter";
  if(key.includes("observador")||key.includes("observer")||key.includes("construtor")||key.includes("builder")) return "gemini";
  if(key.includes("explorador")||key.includes("explorer")||key.includes("red team")||key.includes("executor")||key.includes("memória")||key.includes("memory")) return "groq";
  if(key.includes("pesquisador")||key.includes("researcher")||key.includes("guardião")||key.includes("guardian")||key.includes("verificador")||key.includes("verifier")) return "cloudflare";
  if(key.includes("crítico")||key.includes("critic")||key.includes("estrategista")||key.includes("strategist")) return "openrouter";
  return ROLE_PROVIDER[key] || "openrouter";
}

function normalizeCouncilResult(value){
  const r = value && typeof value === "object" && !Array.isArray(value) ? {...value} : {};
  const strings = [
    r.sintese, r.fala, r.decisao, r.conclusao, r.conclusão, r.resposta,
    r.answer, r.summary, r.objetivo, r.acao, r.plano
  ].filter(v => typeof v === "string" && v.trim());
  if(!r.fala && strings.length) r.fala = strings[0].trim();
  if(!r.sintese && strings.length) r.sintese = strings[0].trim();
  if(!r.decisao && strings.length) r.decisao = strings[0].trim();
  if(!r.fala){
    const compact = Object.entries(r)
      .filter(([k,v]) => !["confianca"].includes(k) && v != null)
      .map(([k,v]) => k.toUpperCase()+": "+(Array.isArray(v)?v.join(" · "):typeof v==="object"?JSON.stringify(v):String(v)))
      .join("\n");
    if(compact) r.fala = compact.slice(0,7000);
  }
  if(!r.sintese) r.sintese = r.fala || "";
  return r;
}

function extractJsonText(text) {
  const raw = String(text || "").trim()
    .replace(/^\u0060\u0060\u0060(?:json)?\s*/i, "")
    .replace(/\s*\u0060\u0060\u0060$/, "");
  const first = raw.indexOf("{"), last = raw.lastIndexOf("}");
  return first >= 0 && last > first ? raw.slice(first, last + 1) : raw;
}

function directPrompt(body) {
  return [
    "Você é um especialista do conselho de IA que evolui o Isaac.",
    "Você NÃO é o árbitro final. Seu trabalho é contribuir de forma concreta para o agente e fase abaixo.",
    "Não invente fatos, testes, pesquisas, ferramentas, resultados ou alterações.",
    "Reaja ao contexto recebido e acrescente algo novo: evidência interpretada, hipótese, alternativa, crítica, risco, teste, correção ou conclusão.",
    "Separe fato de hipótese. Se faltar dado, diga exatamente qual.",
    "Não exponha cadeia de pensamento privada. Fale apenas em justificativas operacionais resumidas.",
    "O laboratório não executa alterações automaticamente.",
    "Responda em português do Brasil.",
    "PAPEL: " + String(body.role || "especialista"),
    "FASE: " + String(body.phase || "deliberacao"),
    "CONTEXTO: " + JSON.stringify({
      mission: body.mission || "",
      state: body.state || {},
      conversation: Array.isArray(body.conversation) ? body.conversation.slice(-30) : []
    }),
    "Retorne SOMENTE JSON válido com exatamente os campos do schema de saída."
  ].join("\n");
}

async function callOpenAICompatible(provider, body) {
  const key = provider === "openai" ? process.env.OPENAI_API_KEY :
    provider === "groq" ? process.env.GROQ_API_KEY : process.env.OPENROUTER_API_KEY;
  const base = provider === "openai" ? "https://api.openai.com/v1/chat/completions" :
    provider === "groq" ? "https://api.groq.com/openai/v1/chat/completions" :
    "https://openrouter.ai/api/v1/chat/completions";
  if (!key) throw new Error(provider.toUpperCase() + "_API_KEY não configurada.");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const payload = {
      model: PROVIDER_MODELS[provider],
      messages: [
        { role: "system", content: directPrompt(body) },
        { role: "user", content: "Produza a contribuição estruturada para esta passagem." }
      ],
      temperature: 0.25,
      max_tokens: 2200,
      response_format: { type: "json_object" }
    };
    const headers = { "Content-Type": "application/json", "Authorization": "Bearer " + key };
    if (provider === "openrouter") {
      headers["HTTP-Referer"] = SITE_URL;
      headers["X-Title"] = "Isaac Pensamentos · Conselho PRIMORIS";
    }
    const r = await fetch(base, { method: "POST", headers, signal: controller.signal, body: JSON.stringify(payload) });
    const raw = await r.text();
    let data = {};
    try { data = JSON.parse(raw); } catch {}
    if (!r.ok) throw new Error(data?.error?.message || provider + " HTTP " + r.status);
    const text = data?.choices?.[0]?.message?.content || "";
    if (!text) throw new Error(provider + " não retornou conteúdo.");
    let result;
    try { result = JSON.parse(extractJsonText(text)); }
    catch { throw new Error(provider + " não retornou JSON válido."); }
    result = normalizeCouncilResult(result);
    return { ok: true, result, provider: provider === "openai" ? "OpenAI" : provider === "groq" ? "Groq" : "OpenRouter", model: data?.model || PROVIDER_MODELS[provider], usage: data?.usage || null };
  } finally {
    clearTimeout(timer);
  }
}

async function callGemini(body) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY não configurada.");
  const model = PROVIDER_MODELS.gemini;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const url = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent?key=" + encodeURIComponent(key);
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: directPrompt(body) }] },
        contents: [{ role: "user", parts: [{ text: "Produza a contribuição estruturada para esta passagem." }] }],
        generationConfig: { temperature: 0.25, maxOutputTokens: 2200, responseMimeType: "application/json" }
      })
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data?.error?.message || "Gemini HTTP " + r.status);
    const text = (data?.candidates?.[0]?.content?.parts || []).map(x => x.text || "").join("").trim();
    if (!text) throw new Error("Gemini não retornou conteúdo.");
    let result;
    try { result = JSON.parse(extractJsonText(text)); }
    catch { throw new Error("Gemini não retornou JSON válido."); }
    return { ok: true, result, provider: "Gemini", model, usage: data?.usageMetadata || null };
  } finally {
    clearTimeout(timer);
  }
}

async function callCloudflare(body) {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const key = process.env.CLOUDFLARE_API_TOKEN;
  if (!account || !key) throw new Error("CLOUDFLARE_ACCOUNT_ID/CLOUDFLARE_API_TOKEN não configurados.");
  const model = PROVIDER_MODELS.cloudflare;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const url = "https://api.cloudflare.com/client/v4/accounts/" + encodeURIComponent(account) + "/ai/v1/chat/completions";
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + key },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: directPrompt(body) },
          { role: "user", content: "Produza a contribuição estruturada para esta passagem." }
        ],
        temperature: 0.25,
        max_tokens: 2200,
        response_format: { type: "json_object" }
      })
    });
    const raw = await r.text();
    let data = {};
    try { data = JSON.parse(raw); } catch {}
    if (!r.ok) throw new Error(data?.errors?.map?.(x => x?.message).filter(Boolean).join(" · ") || data?.error?.message || "Cloudflare HTTP " + r.status);
    const text = data?.choices?.[0]?.message?.content || "";
    if (!text) throw new Error("Cloudflare não retornou conteúdo.");
    let result;
    try { result = JSON.parse(extractJsonText(text)); }
    catch { throw new Error("Cloudflare não retornou JSON válido."); }
    return { ok: true, result, provider: "Cloudflare AI", model, usage: data?.usage || null };
  } finally {
    clearTimeout(timer);
  }
}

async function callCouncilProvider(body) {
  const preferred = providerForRole(body.role);
  // Se um provedor falhar ou passar de 10s, tenta imediatamente o próximo.
  // A ordem mantém o especialista preferido primeiro, depois os demais provedores disponíveis.
  const order = [preferred, "openrouter", "gemini", "groq", "cloudflare"]
    .filter((x, i, a) => a.indexOf(x) === i);
  const errors = [];
  for (const provider of order) {
    if (!providerConfigured(provider)) {
      errors.push(provider + " não configurado");
      continue;
    }
    try {
      const r = provider === "gemini" ? await callGemini(body) :
        provider === "cloudflare" ? await callCloudflare(body) :
        await callOpenAICompatible(provider, body);
      return { ...r, preferredProvider: preferred, providerChain: order };
    } catch (e) {
      errors.push(provider + ": " + String(e.message || e));
    }
  }
  throw new Error("Nenhum provedor disponível para " + String(body.role || "agente") + " após 10s por tentativa. " + errors.join(" | "));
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
  const timer = setTimeout(() => controller.abort(), 10000);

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
      provider: "Conselho PRIMORIS",
      model: MODEL,
      sovereignty: "OpenRouter como árbitro + especialistas Gemini/Groq/Cloudflare; OpenAI opcional com fallback automático para OpenRouter",
      maxReasoning: true,
      autoRouterCostTier: "max",
      structuredOutputs: true,
      keyConfigured: Boolean(OPENROUTER_API_KEY),
      council: {
        orchestrator: providerConfigured("openrouter"),
        gemini: providerConfigured("gemini"),
        groq: providerConfigured("groq"),
        openai: providerConfigured("openai"),
        cloudflare: providerConfigured("cloudflare")
      },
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
      const result = await callCouncilProvider(body);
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
    routes: ["GET /", "GET /health", "GET /api/isaac-observation", "POST /api/ai"]
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("Isaac Autonomous Core rodando na porta " + PORT);
  console.log("Conselho PRIMORIS: " + JSON.stringify({
    openrouter: providerConfigured("openrouter"),
    gemini: providerConfigured("gemini"),
    groq: providerConfigured("groq"),
    openai: providerConfigured("openai"),
    cloudflare: providerConfigured("cloudflare")
  }));
  console.log("Modo: especialistas por função + OpenRouter como árbitro.");
});
