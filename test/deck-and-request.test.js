import { test } from "node:test";
import assert from "node:assert/strict";
import { DECK } from "../server/deck.js";
import { parseReadingRequest } from "../server/request.js";

test("deck has 78 unique cards in the expected order", () => {
  assert.equal(DECK.length, 78);
  assert.equal(new Set(DECK.map(c => c.name)).size, 78);
  assert.equal(DECK[0].name, "The Fool");
  assert.equal(DECK[21].name, "The World");
  assert.equal(DECK[22].name, "Ace of Wands");
  assert.equal(DECK[77].name, "King of Pentacles");
});

test("builds a reading from card IDs, ignoring client-supplied names", () => {
  const r = parseReadingRequest({ question: "  Will it work out?  ", spread: "three", cards: [
    { cardId: 0, reversed: false, name: "Fake" }, { cardId: 18, reversed: true }, { cardId: 77, reversed: false }
  ] });
  assert.equal(r.question, "Will it work out?");
  assert.deepEqual(r.cards.map(c => c.name), ["The Fool", "The Moon", "King of Pentacles"]);
  assert.deepEqual(r.cards.map(c => c.position), ["Card 1", "Card 2", "Card 3"]);
});

test("rejects invalid requests", () => {
  const bad = [
    { question: "   ", spread: "one", cards: [{ cardId: 1, reversed: false }] },
    { question: "x".repeat(301), spread: "one", cards: [{ cardId: 1, reversed: false }] },
    { question: "Q", spread: "five", cards: [] },
    { question: "Q", spread: "three", cards: [{ cardId: 1, reversed: false }] },
    { question: "Q", spread: "one", cards: [{ cardId: 78, reversed: false }] },
    { question: "Q", spread: "one", cards: [{ cardId: 1, reversed: "yes" }] },
    { question: "Q", spread: "three", cards: [{ cardId: 1, reversed: false }, { cardId: 1, reversed: true }, { cardId: 2, reversed: false }] }
  ];
  for (const body of bad) {
    assert.throws(() => parseReadingRequest(body), err => err.code === "invalid_request" && err.status === 400);
  }
});
