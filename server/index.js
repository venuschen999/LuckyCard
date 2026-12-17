import "dotenv/config";
import Anthropic from "@anthropic-ai/sdk";
import { createApp } from "./app.js";
import { createInterpreter } from "./interpreter.js";

const PORT = Number(process.env.PORT) || 3000;
const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
const apiKey = process.env.ANTHROPIC_API_KEY;

let interpret = null;
if (apiKey && apiKey !== "your-api-key-here") {
  interpret = createInterpreter({ client: new Anthropic({ apiKey }), model: MODEL });
} else {
  console.warn("ANTHROPIC_API_KEY is not set. The app will run, but interpretations will be unavailable.");
}

const app = createApp({
  interpret,
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX) || 20,
  trustProxy: Number(process.env.TRUST_PROXY) || 0
});

app.listen(PORT, () => {
  console.log(`LuckyCard running at http://localhost:${PORT} (model: ${MODEL})`);
});
