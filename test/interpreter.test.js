import { test } from "node:test";
import assert from "node:assert/strict";
import { createInterpreter } from "../server/interpreter.js";
import { validateInterpretation, buildPrompt } from "../server/prompt.js";
import { fakeClient, goodReply, threeCardReading } from "./helpers.js";

const quiet = { warn() {}, error() {} };

test("prompt lists the exact cards, positions and orientations", () => {
  const p = buildPrompt(threeCardReading);
  assert.match(p, /1\. Card 1: The Fool \(upright\)/);
  assert.match(p, /2\. Card 2: The Moon \(reversed\)/);
  assert.match(p, /<question>Should I accept the job offer in Seattle\?<\/question>/);
});

test("accepts a matching interpretation and tolerates name variants", () => {
  const reply = goodReply(threeCardReading);
  reply.cards[1].card = "Moon";
  const out = validateInterpretation(reply, threeCardReading.cards);
  assert.equal(out.cards[1].name, "The Moon");
  assert.equal(out.cards[1].reversed, true);
  assert.equal(out.answer, "The cards lean yes.");
});

test("rejects a swapped card or orientation", () => {
  const swapped = goodReply(threeCardReading);
  swapped.cards[0].card = "The Sun";
  assert.throws(() => validateInterpretation(swapped, threeCardReading.cards), { code: "mismatch" });
  const flipped = goodReply(threeCardReading);
  flipped.cards[1].orientation = "upright";
  assert.throws(() => validateInterpretation(flipped, threeCardReading.cards), { code: "mismatch" });
});

test("parses JSON wrapped in a code fence", async () => {
  const client = fakeClient(["```json\n" + JSON.stringify(goodReply(threeCardReading)) + "\n```"]);
  const interpret = createInterpreter({ client, model: "test-model", logger: quiet });
  const out = await interpret(threeCardReading);
  assert.equal(out.cards.length, 3);
  assert.equal(client.calls[0].model, "test-model");
});

test("retries once when the reply doesn't match the cards", async () => {
  const wrong = goodReply(threeCardReading); wrong.cards[2].card = "The Tower";
  const client = fakeClient([JSON.stringify(wrong), JSON.stringify(goodReply(threeCardReading))]);
  const out = await createInterpreter({ client, model: "m", logger: quiet })(threeCardReading);
  assert.equal(client.calls.length, 2);
  assert.equal(out.cards[2].name, threeCardReading.cards[2].name);
});

test("gives up after the retry with a mismatch error", async () => {
  const client = fakeClient(["not json", "still not json"]);
  await assert.rejects(createInterpreter({ client, model: "m", logger: quiet })(threeCardReading), { code: "invalid_json" });
});

test("maps API errors to frontend codes", async () => {
  const cases = [[429, "rate_limited"], [401, "config_error"], [529, "overloaded"], [500, "upstream_error"]];
  for (const [status, code] of cases) {
    const err = Object.assign(new Error("api"), { status });
    const client = fakeClient([err]);
    await assert.rejects(createInterpreter({ client, model: "m", logger: quiet })(threeCardReading), { code });
  }
});

test("reports a refusal without retrying", async () => {
  const client = fakeClient([{ stop_reason: "refusal", content: [] }]);
  await assert.rejects(createInterpreter({ client, model: "m", logger: quiet })(threeCardReading), { code: "refused" });
  assert.equal(client.calls.length, 1);
});
