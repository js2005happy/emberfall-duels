// engine.js — Emberfall Duels rules: state, mana, lanes, combat, spells.
// Pure logic, no DOM. Every action returns a list of events the renderer
// animates (damage numbers, lunges, deaths) so rules and feel stay separate.

import { LANES, SUITS, cardById, fullDeck } from "./cards.js";

export const HERO_LIFE = 24;
export const MAX_MANA = 8;
export const HAND_LIMIT = 7;

// Small seeded RNG so screenshot scenes and tests are reproducible.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shuffled(ids, rng) {
  const a = [...ids];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

let nextUid = 1;
export function makeCreature(cardId, owner, lane) {
  const card = cardById(cardId);
  const kindled = SUITS[card.suit].lane === lane;
  const bonus = kindled ? 1 : 0;
  return {
    uid: nextUid++, cardId, owner, lane, kindled,
    atk: card.atk + bonus, hp: card.hp + bonus, maxHp: card.hp + bonus,
    keywords: [...(card.keywords || [])],
    ready: (card.keywords || []).includes("rush"),
    justPlayed: true,
  };
}

function makeSide(name, rng) {
  return {
    name, life: HERO_LIFE, mana: 0, maxMana: 0, fatigue: 0,
    deck: shuffled(fullDeck(), rng), hand: [],
    board: [null, null, null], // one creature per lane
  };
}

export function newGame(seed = Date.now() % 2147483647) {
  const rng = makeRng(seed);
  const state = {
    rng, turn: 0, active: "player", over: null,
    player: makeSide("You", rng),
    warden: makeSide("The Ash Warden", rng),
    stats: { played: 0, dealt: 0, taken: 0, slain: 0 },
  };
  for (let i = 0; i < 5; i++) { drawCard(state, "player", []); drawCard(state, "warden", []); }
  beginTurn(state, "player", []);
  return state;
}

export const foe = (side) => (side === "player" ? "warden" : "player");

export function drawCard(state, side, events) {
  const s = state[side];
  if (s.deck.length === 0) {
    s.fatigue += 1;
    damageHero(state, side, s.fatigue, events, "fatigue");
    return null;
  }
  const id = s.deck.pop();
  if (s.hand.length < HAND_LIMIT) s.hand.push(id);
  events.push({ type: "draw", side, cardId: id });
  return id;
}

export function beginTurn(state, side, events) {
  const s = state[side];
  state.active = side;
  if (side === "player") state.turn += 1;
  s.maxMana = Math.min(MAX_MANA, s.maxMana + 1);
  s.mana = s.maxMana;
  for (const c of s.board) if (c) { c.ready = true; c.justPlayed = false; }
  if (state.turn > 1 || side === "warden") drawCard(state, side, events);
  events.push({ type: "turn", side, turn: state.turn });
}

function checkEnd(state, events) {
  if (state.over) return;
  if (state.warden.life <= 0) state.over = "win";
  else if (state.player.life <= 0) state.over = "loss";
  if (state.over) events.push({ type: "gameover", result: state.over });
}

export function damageHero(state, side, amount, events, source = "attack") {
  if (amount <= 0) return;
  state[side].life -= amount;
  if (side === "warden") state.stats.dealt += amount; else state.stats.taken += amount;
  events.push({ type: "heroDamage", side, amount, source });
  checkEnd(state, events);
}

export function healHero(state, side, amount, events) {
  const healed = Math.min(amount, HERO_LIFE - state[side].life);
  if (healed <= 0) return;
  state[side].life += healed;
  events.push({ type: "heroHeal", side, amount: healed });
}

function damageCreature(state, creature, amount, events) {
  if (!creature || amount <= 0) return;
  creature.hp -= amount;
  events.push({ type: "creatureDamage", uid: creature.uid, amount, lane: creature.lane, owner: creature.owner });
  if (creature.hp <= 0) {
    state[creature.owner].board[creature.lane] = null;
    if (creature.owner === "warden") state.stats.slain += 1;
    events.push({ type: "death", uid: creature.uid, lane: creature.lane, owner: creature.owner, cardId: creature.cardId });
  }
}

// Can `side` play hand[index] into `lane` right now? Returns a reason or null.
export function playProblem(state, side, handIndex, lane) {
  if (state.over) return "The duel is over.";
  const s = state[side];
  const card = cardById(s.hand[handIndex]);
  if (!card) return "No such card.";
  if (card.cost > s.mana) return `Needs ${card.cost} mana — you have ${s.mana}.`;
  if (card.kind === "creature" && lane != null && s.board[lane]) return "That lane is occupied.";
  if (card.effect === "bloom" && !s.board.some(Boolean)) return "No friendly creature to bloom.";
  if (card.effect === "snare" && !state[foe(side)].board.some(Boolean)) return "No enemy creature to snare.";
  return null;
}

// Play a card. Creatures and lane-aimed spells take `lane`;
// burn3 takes a target {side, lane|null for hero}; bloom takes a friendly lane.
export function playCard(state, side, handIndex, lane, target) {
  const events = [];
  const s = state[side];
  const cardId = s.hand[handIndex];
  const card = cardById(cardId);
  s.hand.splice(handIndex, 1);
  s.mana -= card.cost;
  if (side === "player") state.stats.played += 1;
  events.push({ type: "play", side, cardId, lane });

  if (card.kind === "creature") {
    const creature = makeCreature(cardId, side, lane);
    s.board[lane] = creature;
    events.push({ type: "summon", side, lane, uid: creature.uid, kindled: creature.kindled });
    if (creature.keywords.includes("draw")) drawCard(state, side, events);
    if (creature.keywords.includes("burn")) {
      const victim = state[foe(side)].board[lane];
      if (victim) damageCreature(state, victim, 2, events);
      else damageHero(state, foe(side), 2, events, "burn");
    }
    return events;
  }

  // spells
  switch (card.effect) {
    case "burn3":
      if (target && target.lane != null) damageCreature(state, state[target.side].board[target.lane], 3, events);
      else damageHero(state, foe(side), 3, events, "spell");
      break;
    case "burnAll2":
      for (const c of [...state[foe(side)].board]) if (c) damageCreature(state, c, 2, events);
      break;
    case "draw2":
      drawCard(state, side, events); drawCard(state, side, events);
      break;
    case "mend6":
      healHero(state, side, 6, events);
      break;
    case "bloom": {
      const c = s.board[lane];
      if (c) { c.atk += 3; c.hp += 3; c.maxHp += 3; events.push({ type: "buff", uid: c.uid, lane, owner: side, amount: 3 }); }
      break;
    }
    case "snare": {
      const c = state[foe(side)].board[lane];
      if (c) damageCreature(state, c, 4, events);
      break;
    }
  }
  checkEnd(state, events);
  return events;
}

// A ready creature strikes down its lane: the creature opposite, else the hero.
export function attack(state, side, lane) {
  const events = [];
  const attacker = state[side].board[lane];
  if (!attacker || !attacker.ready || state.over) return events;
  attacker.ready = false;
  const defender = state[foe(side)].board[lane];
  events.push({ type: "attack", side, lane, uid: attacker.uid, targetUid: defender ? defender.uid : null });
  if (defender) {
    damageCreature(state, defender, attacker.atk, events);
    if (attacker.keywords.includes("lifedrain")) healHero(state, side, attacker.atk, events);
    // The defender strikes back if it survived, and thorns bite either way.
    if (defender.hp > 0) damageCreature(state, attacker, defender.atk, events);
    if (defender.keywords.includes("thorns") && attacker.hp > 0) damageCreature(state, attacker, 1, events);
  } else {
    damageHero(state, foe(side), attacker.atk, events, "attack");
    if (attacker.keywords.includes("lifedrain")) healHero(state, side, attacker.atk, events);
  }
  checkEnd(state, events);
  return events;
}

export function endTurn(state) {
  const events = [];
  if (state.over) return events;
  beginTurn(state, foe(state.active), events);
  return events;
}

// Legal plays for a side, for the AI and for hint glows.
export function legalPlays(state, side) {
  const plays = [];
  state[side].hand.forEach((cardId, handIndex) => {
    const card = cardById(cardId);
    if (card.cost > state[side].mana) return;
    if (card.kind === "creature") {
      LANES.forEach((_, lane) => {
        if (!state[side].board[lane]) plays.push({ handIndex, lane, card });
      });
    } else if (card.effect === "bloom") {
      LANES.forEach((_, lane) => {
        if (state[side].board[lane]) plays.push({ handIndex, lane, card });
      });
    } else if (card.effect === "snare") {
      LANES.forEach((_, lane) => {
        if (state[foe(side)].board[lane]) plays.push({ handIndex, lane, card });
      });
    } else {
      plays.push({ handIndex, lane: null, card });
    }
  });
  return plays;
}
