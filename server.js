const express = require("express");
const cors = require("cors");

const app = express();
app.set("trust proxy", 1);
const PORT = process.env.PORT || 4567;

const ALLOWED_ORIGINS = ["https://helloworlddev.in", "https://www.helloworlddev.in"];
app.use(cors({ origin: ALLOWED_ORIGINS }));
app.use(express.json({ limit: "100kb" }));

const ALLOWED_DEVELOPERS = (process.env.ALLOWED_DEVELOPERS || "")
  .split(",").map((s) => s.trim()).filter(Boolean);

const MAX_INPUT_CHARS = 2000;
const PER_MINUTE_LIMIT = Number(process.env.PER_MINUTE_LIMIT || 10);
const DAILY_LIMIT = Number(process.env.DAILY_LIMIT || 100);
const ROUTER_URL = (process.env.ROUTER_URL || "").replace(/\/+$/, "");
const ROUTER_KEY = process.env.ROUTER_KEY || "";
const ORDER = (process.env.PROVIDER_ORDER || "gemini,claude")
  .split(",").map((s) => s.trim()).filter((n) => ["gemini", "claude", "chatgpt"].includes(n));
const TIMEOUT_MS = 30000;
const STYLE = "Answer briefly and clearly. If the user writes in an Indian language, reply in that language.\n\n";

// In-memory limits (reset when the server restarts or sleeps).
const hits = new Map();
let dayKey = "";
let dayCount = 0;
function checkLimits(key) {
  const now = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  if (today !== dayKey) { dayKey = today; dayCount = 0; }
  if (dayCount >= DAILY_LIMIT) return "Daily limit reached. Try again tomorrow.";
  const recent = (hits.get(key) || []).filter((t) => now - t < 60000);
  if (recent.length >= PER_MINUTE_LIMIT) return "Too many requests. Wait a minute and try again.";
  recent.push(now);
  hits.set(key, recent);
  dayCount++;
  return null;
}

async function askRouter(provider, text) {
  const res = await fetch(ROUTER_URL + "/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Api-Key": ROUTER_KEY },
    body: JSON.stringify({ provider, prompt: STYLE + text }),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || "HTTP " + res.status);
    err.status = res.status;
    throw err;
  }
  if (typeof data.text !== "string" || !data.text.trim()) throw new Error("empty reply");
  return data.text.trim();
}

app.get("/", (req, res) => {
  res.json({ service: "nexus-server", status: "ok" });
});

app.post("/api/nexus/unified-stream", async (req, res) => {
  const devId = req.get("X-Developer-ID") || (req.body && req.body.security_handshake && req.body.security_handshake.x_developer_id);
  if (ALLOWED_DEVELOPERS.length && !ALLOWED_DEVELOPERS.includes(devId)) {
    return res.status(403).json({ error: "developer not authorized" });
  }

  const text = req.body && req.body.execution_payload && req.body.execution_payload.raw_input_string;
  if (typeof text !== "string" || !text.trim()) {
    return res.status(400).json({ error: "raw_input_string is required" });
  }
  if (text.length > MAX_INPUT_CHARS) {
    return res.status(400).json({ error: "message too long (max " + MAX_INPUT_CHARS + " characters)" });
  }

  const limited = checkLimits(devId || "anonymous");
  if (limited) return res.status(429).json({ error: limited });

  const ticket = (req.body.security_handshake && req.body.security_handshake.ticket_id) || null;

  if (!ROUTER_URL || !ROUTER_KEY || ORDER.length === 0) {
    return res.json({
      ticket_id: ticket,
      normalized_response: { speech_text: 'Received: "' + text.slice(0, 500) + '". No AI router is configured on the server yet.' }
    });
  }

  for (const provider of ORDER) {
    try {
      const reply = await askRouter(provider, text);
      return res.json({
        ticket_id: ticket,
        provider,
        normalized_response: { speech_text: reply + " (via " + provider + ")" }
      });
    } catch (err) {
      console.error("provider failed:", provider, err.status || "", err.message);
      if (err.status === 429) return res.status(429).json({ error: err.message });
      if (err.status === 401) return res.status(502).json({ error: "server could not authenticate with the AI router" });
    }
  }

  return res.status(502).json({ error: "all AI providers failed" });
});

app.listen(PORT, () => console.log("nexus-server listening on port " + PORT));const express = require("express");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 4567;

// Only your site may call this server. Add any other origins you use.
const ALLOWED_ORIGINS = ["https://helloworlddev.in", "https://www.helloworlddev.in"];

app.use(cors({ origin: ALLOWED_ORIGINS }));
app.use(express.json({ limit: "100kb" }));

// Server-side check. The browser can't be trusted to enforce this.
const ALLOWED_DEVELOPERS = (process.env.ALLOWED_DEVELOPERS || "").split(",").filter(Boolean);

app.get("/", (req, res) => res.json({ service: "nexus-server", status: "ok" }));

app.post("/api/nexus/unified-stream", (req, res) => {
  const devId = req.get("X-Developer-ID") || req.body?.security_handshake?.x_developer_id;
  if (ALLOWED_DEVELOPERS.length && !ALLOWED_DEVELOPERS.includes(devId)) {
    return res.status(403).json({ error: "developer not authorized" });
  }

  const text = req.body?.execution_payload?.raw_input_string;
  if (typeof text !== "string" || !text.trim()) {
    return res.status(400).json({ error: "raw_input_string is required" });
  }

  // Placeholder. Replace with a real model call once the endpoint is confirmed working.
  res.json({
    ticket_id: req.body?.security_handshake?.ticket_id || null,
    normalized_response: {
      speech_text: `Received: "${text.slice(0, 500)}". Backend is connected; AI processing is not yet enabled.`
    }
  });
});

app.listen(PORT, () => console.log(`nexus-server listening on port ${PORT}`));
