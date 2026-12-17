// The 78-card deck. Card IDs must stay in the same order as the deck in public/index.html.
export const MAJORS = [
  "The Fool", "The Magician", "The High Priestess", "The Empress", "The Emperor",
  "The Hierophant", "The Lovers", "The Chariot", "Strength", "The Hermit",
  "Wheel of Fortune", "Justice", "The Hanged Man", "Death", "Temperance",
  "The Devil", "The Tower", "The Star", "The Moon", "The Sun", "Judgement", "The World"
];
export const SUITS = ["Wands", "Cups", "Swords", "Pentacles"];
export const RANKS = ["Ace", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Page", "Knight", "Queen", "King"];

export const DECK = [
  ...MAJORS.map((name, id) => ({ id, name })),
  ...SUITS.flatMap(suit => RANKS.map(rank => ({ name: `${rank} of ${suit}` })))
].map((card, id) => ({ id, name: card.name }));

export const POSITIONS = {
  one: ["Your card"],
  three: ["Card 1", "Card 2", "Card 3"]
};

export const MAX_QUESTION_LENGTH = 300;
