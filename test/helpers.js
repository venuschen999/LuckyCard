import { DECK } from "../server/deck.js";

// A well-formed model reply for the given reading.
export function goodReply(reading) {
  return {
    answer: "The cards lean yes.",
    overview: "These cards work together.",
    cards: reading.cards.map(c => ({ position: c.position, card: c.name, orientation: c.reversed ? "reversed" : "upright", meaning: "A specific meaning." })),
    outlook: "Things are likely to improve.",
    reflectionQuestions: ["One?", "Two?", "Three?"],
    closing: "Your choices shape what happens."
  };
}

// A stand-in for the Anthropic client that returns queued replies.
export function fakeClient(replies) {
  const calls = [];
  return {
    calls,
    messages: {
      async create(params) {
        calls.push(params);
        const next = replies.shift();
        if (next instanceof Error) throw next;
        if (typeof next === "string") return { stop_reason: "end_turn", content: [{ type: "text", text: next }] };
        return next;
      }
    }
  };
}

export const threeCardReading = {
  question: "Should I accept the job offer in Seattle?",
  spread: "three",
  cards: [
    { cardId: 0, name: DECK[0].name, reversed: false, position: "Card 1" },
    { cardId: 18, name: DECK[18].name, reversed: true, position: "Card 2" },
    { cardId: 45, name: DECK[45].name, reversed: false, position: "Card 3" }
  ]
};
