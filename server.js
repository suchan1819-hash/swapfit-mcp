// 스왑핏(SwapFit) MCP 서버 - Streamable HTTP (POST /mcp, JSON-RPC 2.0), 의존성 없음
import { SERVER, INSTRUCTIONS, TOOLS, callTool } from "./tools.js";
const PROTOCOLS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

// ---- JSON-RPC ----
function handleRpc(m) {
  const reply = (result) => ({ jsonrpc: "2.0", id: m.id, result });
  const fail = (code, message) => ({ jsonrpc: "2.0", id: m.id ?? null, error: { code, message } });
  if (!m || m.jsonrpc !== "2.0" || typeof m.method !== "string") return fail(-32600, "Invalid Request");
  const isNote = m.id === undefined;
  switch (m.method) {
    case "initialize": {
      const v = m.params?.protocolVersion;
      return reply({
        protocolVersion: PROTOCOLS.includes(v) ? v : PROTOCOLS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER,
        instructions: INSTRUCTIONS,
      });
    }
    case "ping": return reply({});
    case "tools/list": return reply({ tools: TOOLS });
    case "tools/call": {
      const p = m.params || {};
      if (typeof p.name !== "string" || (p.arguments && typeof p.arguments !== "object")) return fail(-32602, "Invalid params");
      const r = callTool(p.name, p.arguments || {});
      return r ? reply(r) : fail(-32602, `Unknown tool: ${p.name}`);
    }
    default:
      if (isNote) return null;
      return fail(-32601, `Method not found: ${m.method}`);
  }
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS, DELETE",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Authorization",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

export async function handle(request) {
  const url = new URL(request.url);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (url.pathname === "/" && request.method === "GET")
    return new Response(JSON.stringify({ ...SERVER, mcp: "/mcp", tools: TOOLS.map((t) => t.name) }), { headers: { "Content-Type": "application/json; charset=utf-8", ...CORS } });
  if (url.pathname !== "/mcp") return new Response("Not Found", { status: 404, headers: CORS });
  if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST", ...CORS } });
  const len = Number(request.headers.get("content-length") || 0);
  if (len > 65536) return new Response("Payload Too Large", { status: 413, headers: CORS });
  let body;
  try { body = await request.json(); } catch { return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400); }
  if (Array.isArray(body)) {
    const out = body.map(handleRpc).filter(Boolean);
    return out.length ? json(out) : new Response(null, { status: 202, headers: CORS });
  }
  const out = handleRpc(body);
  return out ? json(out) : new Response(null, { status: 202, headers: CORS });
}
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...CORS } });

export default { fetch: handle };
