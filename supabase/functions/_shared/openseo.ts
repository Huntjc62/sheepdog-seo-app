// Talks to OpenSEO's MCP server with Sheepdog's own key.
let session: { id: string | null; at: number } | null = null;

async function rpc(method: string, params: unknown, id: number | null) {
  const url = Deno.env.get("OPENSEO_MCP_URL"), token = Deno.env.get("OPENSEO_TOKEN");
  if (!url || !token) throw new Error("OpenSEO isn’t connected yet. Set OPENSEO_MCP_URL and OPENSEO_TOKEN in Supabase.");
  const headers: Record<string, string> = {
    "Content-Type": "application/json", Accept: "application/json, text/event-stream", Authorization: `Bearer ${token}`,
  };
  if (session?.id) headers["Mcp-Session-Id"] = session.id;
  const body: Record<string, unknown> = { jsonrpc: "2.0", method, params };
  if (id !== null) body.id = id;
  const r = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
  const sid = r.headers.get("Mcp-Session-Id");
  if (sid) session = { id: sid, at: Date.now() };
  if (id === null) return null;
  if (r.status === 404 && session) { session = null; throw new Error("session"); }
  if (!r.ok) throw new Error(`OpenSEO answered ${r.status}`);
  const text = await r.text();
  if ((r.headers.get("content-type") ?? "").includes("text/event-stream")) {
    for (const line of text.split("\n").reverse()) {
      if (!line.startsWith("data:")) continue;
      const m = JSON.parse(line.slice(5));
      if (m.id === id) return m;
    }
    throw new Error("OpenSEO sent no answer");
  }
  return JSON.parse(text);
}

export async function callTool(name: string, args: unknown) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      if (!session || Date.now() - session.at > 20 * 60e3) {
        session = null;
        const init = await rpc("initialize", {
          protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "sheepdog-seo", version: "1.0" },
        }, 1);
        if (init?.error) throw new Error(init.error.message);
        await rpc("notifications/initialized", {}, null);
      }
      const res = await rpc("tools/call", { name, arguments: args ?? {} }, 2);
      if (res?.error) return { ok: false, error: res.error.message };
      const out = res?.result ?? {};
      const text = (out.content ?? []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("\n");
      if (out.isError) return { ok: false, error: text || "OpenSEO returned an error" };
      if (out.structuredContent) return out.structuredContent;
      try { return JSON.parse(text); } catch { return { text }; }
    } catch (e) {
      if ((e as Error).message === "session" && attempt === 0) continue;
      throw e;
    }
  }
}
