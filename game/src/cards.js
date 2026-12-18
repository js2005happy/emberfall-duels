// cards.js — the Emberfall card pool: three suits, creatures and spells.
// Every card is original: names, glyphs and rules invented for this game.
// Suits are told apart by colour AND shape: Ember ▲, Tide ●, Thorn ◆.

export const SUITS = {
  ember: { name: "Ember", glyph: "▲", lane: 0 },
  tide:  { name: "Tide",  glyph: "●", lane: 1 },
  thorn: { name: "Thorn", glyph: "◆", lane: 2 },
};
export const LANES = ["ember", "tide", "thorn"];

// kind: "creature" (atk/hp, optional keywords) or "spell" (effect).
// keywords: rush (attacks at once), lifedrain (heals hero), thorns (reflects 1),
//           draw (draw a card on play), burn (deal 2 on play, aimed by lane).
export const CARD_POOL = [
  // ---- Ember ▲ : aggression, burn, rush ----
  { id: "cinder-imp",     name: "Cinder Imp",     suit: "ember", kind: "creature", cost: 1, atk: 2, hp: 1, glyph: "♞", keywords: ["rush"],      text: "<b>Rush.</b> It arrives already swinging." },
  { id: "ash-fox",        name: "Ash Fox",        suit: "ember", kind: "creature", cost: 2, atk: 3, hp: 2, glyph: "♟", keywords: [],            text: "Quick paws, quicker temper." },
  { id: "kiln-golem",     name: "Kiln Golem",     suit: "ember", kind: "creature", cost: 4, atk: 4, hp: 5, glyph: "♜", keywords: ["thorns"],    text: "<b>Thorns.</b> Attackers take 1 back." },
  { id: "pyre-drake",     name: "Pyre Drake",     suit: "ember", kind: "creature", cost: 6, atk: 7, hp: 6, glyph: "♛", keywords: ["burn"],      text: "On play: deal <b>2</b> down its lane." },
  { id: "ember-lance",    name: "Ember Lance",    suit: "ember", kind: "spell",    cost: 2, glyph: "✦", effect: "burn3",        text: "Deal <b>3</b> to a creature or hero." },
  { id: "wildfire",       name: "Wildfire",       suit: "ember", kind: "spell",    cost: 4, glyph: "✺", effect: "burnAll2",     text: "Deal <b>2</b> to every enemy creature." },

  // ---- Tide ● : draw, mend, drain ----
  { id: "tide-sprite",    name: "Tide Sprite",    suit: "tide", kind: "creature", cost: 1, atk: 1, hp: 2, glyph: "♝", keywords: ["draw"],      text: "On play: <b>draw</b> a card." },
  { id: "reef-turtle",    name: "Reef Turtle",    suit: "tide", kind: "creature", cost: 3, atk: 2, hp: 6, glyph: "⬢", keywords: ["thorns"],    text: "<b>Thorns.</b> A wall that bites back." },
  { id: "moon-serpent",   name: "Moon Serpent",   suit: "tide", kind: "creature", cost: 4, atk: 4, hp: 4, glyph: "☾", keywords: ["lifedrain"], text: "<b>Lifedrain.</b> Its bite mends you." },
  { id: "abyss-whale",    name: "Abyss Whale",    suit: "tide", kind: "creature", cost: 7, atk: 8, hp: 9, glyph: "♚", keywords: [],            text: "The deep, arriving all at once." },
  { id: "second-tide",    name: "Second Tide",    suit: "tide", kind: "spell",    cost: 2, glyph: "≋", effect: "draw2",        text: "<b>Draw 2</b> cards." },
  { id: "mending-rain",   name: "Mending Rain",   suit: "tide", kind: "spell",    cost: 3, glyph: "☂", effect: "mend6",        text: "Restore <b>6</b> life to your hero." },

  // ---- Thorn ◆ : growth, buffs, staying power ----
  { id: "briar-cub",      name: "Briar Cub",      suit: "thorn", kind: "creature", cost: 1, atk: 1, hp: 3, glyph: "♣", keywords: [],            text: "Small, stubborn, mostly thorns." },
  { id: "grove-stag",     name: "Grove Stag",     suit: "thorn", kind: "creature", cost: 3, atk: 3, hp: 4, glyph: "♞", keywords: ["lifedrain"], text: "<b>Lifedrain.</b> Antlers of green light." },
  { id: "thornback-boar", name: "Thornback Boar", suit: "thorn", kind: "creature", cost: 4, atk: 5, hp: 4, glyph: "♟", keywords: ["rush"],      text: "<b>Rush.</b> The hedge charges first." },
  { id: "elder-treant",   name: "Elder Treant",   suit: "thorn", kind: "creature", cost: 6, atk: 6, hp: 8, glyph: "♜", keywords: ["thorns"],    text: "<b>Thorns.</b> Older than the ash." },
  { id: "sudden-bloom",   name: "Sudden Bloom",   suit: "thorn", kind: "spell",    cost: 2, glyph: "✿", effect: "bloom",        text: "Give a friendly creature <b>+3/+3</b>." },
  { id: "root-snare",     name: "Root Snare",     suit: "thorn", kind: "spell",    cost: 3, glyph: "⌘", effect: "snare",        text: "Deal <b>4</b> to a creature. Roots hold fast." },
];

export const cardById = (id) => CARD_POOL.find((c) => c.id === id);

// Two copies of the cheap and mid cards, one of each finisher,
// so hands mix suits and the Kindled choice always matters.
export function buildDeck() {
  const deck = [];
  for (const card of CARD_POOL) {
    const copies = card.cost >= 6 ? 1 : 2;
    for (let i = 0; i < copies; i++) deck.push(card.id);
  }
  return deck; // 31 cards; fullDeck pads it to 35
}

export function fullDeck() {
  // 35 cards: the pool above plus one extra copy of four mid-game staples,
  // so a duel lasts 8–12 turns before fatigue starts to bite.
  const deck = buildDeck();
  deck.push("ash-fox", "grove-stag", "ember-lance", "second-tide");
  return deck;
}
