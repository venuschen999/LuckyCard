import express from "express";
import { rateLimit } from "express-rate-limit";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { parseReadingRequest } from "./request.js";
import { LuckyCardError } from "./errors.js";

const DEFAULT_PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");

// Builds the Express app. `interpret` is null when no API key is configured.
export function createApp({ interpret, publicDir = DEFAULT_PUBLIC_DIR, rateLimitMax = 20, trustProxy = 0, logger = console } = {}) {
  const app = express();
  app.disable("x-powered-by");
  if (trustProxy) app.set("trust proxy", trustProxy);

  app.use((req, res, next) => {
    res.set("X-Content-Type-Options", "nosniff");
    res.set("Referrer-Policy", "no-referrer");
    res.set("X-Frame-Options", "DENY");
    next();
  });

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", ai: Boolean(interpret) });
  });

  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: rateLimitMax,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res) => sendError(res, new LuckyCardError("rate_limited", 429, "Too many readings in a short time. Try again in a few minutes."))
  });

  app.post("/api/interpret", limiter, express.json({ limit: "16kb" }), async (req, res) => {
    if (!interpret) {
      return sendError(res, new LuckyCardError("unavailable", 503, "This server isn't configured with a Claude API key."));
    }
    try {
      const reading = parseReadingRequest(req.body);
      const interpretation = await interpret(reading);
      res.json({ interpretation });
    } catch (err) {
      if (!(err instanceof LuckyCardError)) logger.error?.(err);
      sendError(res, err);
    }
  });

  app.use("/api", (req, res) => sendError(res, new LuckyCardError("not_found", 404, "Unknown API route.")));
  app.use(express.static(publicDir, { extensions: ["html"] }));

  // Malformed JSON and other unexpected errors
  app.use((err, req, res, next) => {
    if (err && err.type === "entity.parse.failed") return sendError(res, new LuckyCardError("invalid_request", 400, "Request body isn't valid JSON."));
    if (err && err.type === "entity.too.large") return sendError(res, new LuckyCardError("invalid_request", 413, "Request body is too large."));
    logger.error?.(err);
    sendError(res, err);
  });

  return app;
}

function sendError(res, err) {
  const known = err instanceof LuckyCardError;
  res.status(known ? err.status : 500).json({
    error: {
      code: known ? err.code : "internal_error",
      message: known ? err.message : "Something went wrong on the server."
    }
  });
}
