import { buildPrompt, parseJsonText, validateInterpretation } from "./prompt.js";
import { LuckyCardError } from "./errors.js";

const RETRYABLE = new Set(["invalid_json", "mismatch", "empty_completion"]);

// Translates Anthropic API failures into codes the frontend understands.
function mapApiError(err) {
  const status = err && err.status;
  if (status === 429) return new LuckyCardError("rate_limited", 429, "Claude's rate limit was reached.");
  if (status === 401 || status === 403) return new LuckyCardError("config_error", 503, "The server's Claude API key is missing or invalid.");
  if (status === 529 || status === 503) return new LuckyCardError("overloaded", 503, "Claude is busy right now.");
  return new LuckyCardError("upstream_error", 502, "Couldn't reach Claude.");
}

// Creates a function that turns a validated reading into a checked interpretation.
// `client` is an Anthropic SDK client (or a test double with messages.create).
export function createInterpreter({ client, model, maxTokens = 2000, maxAttempts = 2, logger = console }) {
  if (!client) throw new Error("createInterpreter needs an Anthropic client.");

  return async function interpret(reading) {
    const prompt = buildPrompt(reading);
    let lastError;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      let response;
      try {
        response = await client.messages.create({
          model,
          max_tokens: maxTokens,
          messages: [{ role: "user", content: prompt }]
        });
      } catch (err) {
        throw mapApiError(err);
      }

      try {
        if (response.stop_reason === "refusal") {
          throw new LuckyCardError("refused", 422, "Claude declined to interpret this question.");
        }
        const text = (response.content || [])
          .filter(block => block.type === "text")
          .map(block => block.text)
          .join("")
          .trim();
        if (!text) throw new LuckyCardError("empty_completion", 502, "Claude returned an empty reply.");
        return validateInterpretation(parseJsonText(text), reading.cards);
      } catch (err) {
        lastError = err;
        if (!(err instanceof LuckyCardError) || !RETRYABLE.has(err.code)) throw err;
        logger.warn?.(`Interpretation attempt ${attempt} failed: ${err.message}`);
      }
    }
    throw lastError;
  };
}
