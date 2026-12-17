import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server/app.js";
import { createInterpreter } from "../server/interpreter.js";
import { fakeClient, goodReply } from "./helpers.js";
import { DECK } from "../server/deck.js";

const quiet = { warn() {}, error() {} };
let server, base, client;

before(async () => {
  client = fakeClient([]);
  const interpret = createInterpreter({ client, model: "m", logger: quiet });
  server = createApp({ interpret, rateLimitMax: 3, logger: quiet }).listen(0);
  await new Promise(r => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const post = (body) => fetch(base + "/api/interpret", { method: "POST", headers: { "Content-Type": "application/json" }, body: typeof body === "string" ? body : JSON.stringify(body) });

test("health reports AI availability", async () => {
  const res = await fetch(base + "/api/health");
  assert.deepEqual(await res.json(), { status: "ok", ai: true });
});

test("serves the frontend", async () => {
  const res = await fetch(base + "/");
  assert.equal(res.status, 200);
  assert.match(await res.text(), /<title>LuckyCard<\/title>/);
});

test("returns an interpretation for a valid one-card reading", async () => {
  const reading = { question: "What is my future spouse like?", spread: "one", cards: [{ cardId: 6, name: DECK[6].name, reversed: true, position: "Your card" }] };
  client.messages.create = async () => ({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(goodReply(reading)) }] });
  const res = await post({ question: reading.question, spread: "one", cards: [{ cardId: 6, reversed: true }] });
  assert.equal(res.status, 200);
  const { interpretation } = await res.json();
  assert.equal(interpretation.cards[0].name, "The Lovers");
  assert.equal(interpretation.cards[0].reversed, true);
});

test("rejects a blank question and malformed JSON with 400", async () => {
  const r1 = await post({ question: " ", spread: "one", cards: [{ cardId: 1, reversed: false }] });
  assert.equal(r1.status, 400);
  assert.equal((await r1.json()).error.code, "invalid_request");
  const r2 = await post("{not json");
  assert.equal(r2.status, 400);
});

test("rate limits interpretation requests", async () => {
  const res = await post({ question: "Q", spread: "one", cards: [{ cardId: 1, reversed: false }] });
  assert.equal(res.status, 429);
  assert.equal((await res.json()).error.code, "rate_limited");
});

test("reports unavailable when no API key is configured", async () => {
  const s = createApp({ interpret: null, logger: quiet }).listen(0);
  await new Promise(r => s.once("listening", r));
  const url = `http://127.0.0.1:${s.address().port}`;
  const health = await (await fetch(url + "/api/health")).json();
  assert.equal(health.ai, false);
  const res = await fetch(url + "/api/interpret", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
  assert.equal(res.status, 503);
  assert.equal((await res.json()).error.code, "unavailable");
  s.close();
});
