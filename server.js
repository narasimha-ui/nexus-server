const express = require("express");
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