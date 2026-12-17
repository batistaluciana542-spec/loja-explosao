const http = require("http");

const PORT = Number(process.env.PORT || 10000);
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const MODEL = process.env.OPENROUTER_MODEL || "openrouter/auto";
const SITE_URL = process.env.SITE_URL || "https://batistaluciana542-spec.github.io/loja-explosao/";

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
      if (data.length > 2_000_000) {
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

async function callOpenRouter(body) {
  if (!OPENROUTER_API_KEY) {
    throw new Error("OPENROUTER_API_KEY não configurada no Render.");
  }

  const mission = String(body.mission || "");
  const state = body.state || {};
  const conversation = Array.isArray(body.conversation) ? body.conversation.slice(-20) : [];
  const role = String(body.role || "ORQUESTRADOR IA");

  const system = [
    "Você é o orquestrador de um núcleo autônomo multiagente.",
    "Responda em português do Brasil.",
    "Você coordena agentes que observam, exploram, pesquisam, constroem, criticam, fazem red team, protegem limites, estrategizam, executam, verificam e memorizam.",
    "Não exponha cadeia de pensamento privada. Retorne somente conclusões, evidências, riscos, plano, decisão e critério de verificação.",
    "Não invente fatos, ações realizadas, ferramentas usadas ou resultados.",
    "Quando houver incerteza, marque como hipótese e proponha como verificar.",
    "Priorize ações seguras, reversíveis e verificáveis.",
    "Retorne JSON válido exatamente neste formato:",
    '{"ideias":[],"evidencias":[],"riscos":[],"plano":[],"decisao":"","criterio_verificacao":"","confianca":0}'
  ].join("\n");

  const user = JSON.stringify({ role, mission, state, conversation });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);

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
        messages: [
          { role: "system", content: system },
          { role: "user", content: user }
        ],
        temperature: 0.35,
        max_tokens: 1400
      })
    });

    const raw = await response.text();
    let data;
    try { data = JSON.parse(raw); } catch { data = { raw }; }

    if (!response.ok) {
      throw new Error(data?.error?.message || "OpenRouter HTTP " + response.status);
    }

    const content = data?.choices?.[0]?.message?.content || data?.result || "";
    return { result: content, model: data?.model || MODEL, provider: "OpenRouter", usage: data?.usage || null };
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
      provider: "OpenRouter",
      model: MODEL,
      keyConfigured: Boolean(OPENROUTER_API_KEY)
    });
  }

  if (req.method === "POST" && req.url === "/api/ai") {
    try {
      const body = await readBody(req);
      const result = await callOpenRouter(body);
      return send(res, 200, result);
    } catch (error) {
      return send(res, 502, {
        ok: false,
        error: error?.message || "Falha no gateway de IA."
      });
    }
  }

  send(res, 404, { ok: false, error: "Rota não encontrada." });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("Isaac Autonomous Core rodando na porta " + PORT);
  console.log("OpenRouter configurado: " + Boolean(OPENROUTER_API_KEY));
});
