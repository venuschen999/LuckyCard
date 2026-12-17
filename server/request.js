import { DECK, POSITIONS, MAX_QUESTION_LENGTH } from "./deck.js";
import { LuckyCardError } from "./errors.js";

// Validates the browser's request and rebuilds the reading from trusted server data.
// The browser sends only card IDs and orientations; names and positions come from the server.
export function parseReadingRequest(body) {
  const fail = (message) => { throw new LuckyCardError("invalid_request", 400, message); };
  if (!body || typeof body !== "object") fail("Request body must be a JSON object.");

  const question = typeof body.question === "string" ? body.question.trim() : "";
  if (!question) fail("A question is required.");
  if (question.length > MAX_QUESTION_LENGTH) fail(`The question must be ${MAX_QUESTION_LENGTH} characters or fewer.`);

  const spread = body.spread;
  if (spread !== "one" && spread !== "three") fail('Spread must be "one" or "three".');
  const positions = POSITIONS[spread];

  if (!Array.isArray(body.cards) || body.cards.length !== positions.length) {
    fail(`A ${spread}-card spread needs exactly ${positions.length} card(s).`);
  }
  const seen = new Set();
  const cards = body.cards.map((c, i) => {
    if (!c || !Number.isInteger(c.cardId) || c.cardId < 0 || c.cardId >= DECK.length) fail("Each card needs a valid cardId.");
    if (typeof c.reversed !== "boolean") fail("Each card needs a boolean reversed value.");
    if (seen.has(c.cardId)) fail("The same card can't be chosen twice.");
    seen.add(c.cardId);
    return { cardId: c.cardId, name: DECK[c.cardId].name, reversed: c.reversed, position: positions[i] };
  });

  return { question, spread, cards };
}
