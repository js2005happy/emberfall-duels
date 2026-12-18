// warden.js — the Ash Warden's brain.
// He plays for value: kindled lanes first, trades when ahead, races when you
// are low, and burns your biggest threat. His next planned card is shown on
// the intent banner, so his choices can be read and countered.

import { SUITS, cardById } from "./cards.js";
import { attack, legalPlays, playCard } from "./engine.js";

const KEYWORD_VALUE = { rush: 1.2, lifedrain: 1.1, thorns: 0.9, draw: 1.3, burn: 1.4 };

function creatureValue(card, lane) {
  let v = card.atk * 1.15 + card.hp;
  if (SUITS[card.suit].lane === lane) v += 2.2; // Kindled
  for (const k of card.keywords || []) v += KEYWORD_VALUE[k] || 0;
  return v;
}

// Score one legal play for the warden in the current position.
function scorePlay(state, play) {
  const { card, lane } = play;
  const mine = state.warden, yours = state.player;
  if (card.kind === "creature") {
    let v = creatureValue(card, lane) - card.cost * 0.55;
    const opposite = yours.board[lane];
    if (opposite) {
      // Blocking a lane that is hitting his face is worth the damage stopped.
      v += opposite.atk * 0.8;
      if (card.atk >= opposite.hp) v += 1.6; // clean trade
    } else {
      v += card.atk * 0.45; // open lane = face damage next turn
    }
    if ((card.keywords || []).includes("rush") && !opposite) v += card.atk * 0.9;
    return v;
  }
  switch (card.effect) {
    case "burn3": {
      const threats = yours.board.filter(Boolean);
      if (!threats.length) return yours.life <= 6 ? 7 : 1.2; // save it, or finish you
      const biggest = Math.max(...threats.map((c) => c.atk));
      return 2.4 + biggest * 0.7;
    }
    case "burnAll2": {
      const victims = yours.board.filter(Boolean);
      const kills = victims.filter((c) => c.hp <= 2).length;
      return victims.length ? 1.8 + victims.length * 1.5 + kills * 2 : 0.4;
    }
    case "draw2": return mine.hand.length <= 3 ? 4.2 : 2.6;
    case "mend6": return mine.life <= 12 ? 5.2 : 1.0;
    case "bloom": {
      const target = mine.board[lane];
      return target ? 3.4 + (target.ready ? 1.6 : 0) : 0;
    }
    case "snare": {
      const target = yours.board[lane];
      return target ? 2.2 + target.atk * 0.8 + (target.hp <= 4 ? 2 : 0) : 0;
    }
    default: return 1;
  }
}

// The warden's best play right now, or null to pass. Also feeds the intent
// banner: the player sees suit + cost of what he broods over.
export function wardenPlan(state) {
  if (state.over) return null;
  const plays = legalPlays(state, "warden");
  let best = null, bestScore = 1.55; // he holds weak plays rather than waste mana
  for (const play of plays) {
    const s = scorePlay(state, play);
    if (s > bestScore) { best = play; bestScore = s; }
  }
  return best;
}

export function intentText(state) {
  const plan = wardenPlan(state);
  if (!plan) return "The Warden waits, ash settling on his shoulders.";
  const suit = SUITS[plan.card.suit];
  const kind = plan.card.kind === "spell" ? "spell" : "creature";
  return `Intent: the Warden broods over a <b>${plan.card.cost}-cost ${suit.name} ${suit.glyph}</b> ${kind}.`;
}

// One warden action at a time (play a card, else attack with one creature),
// so the renderer can animate his turn beat by beat. Returns events, or
// null when he is done and the turn should pass back.
export function wardenStep(state) {
  if (state.over) return null;
  const plan = wardenPlan(state);
  if (plan) {
    let target = null;
    if (plan.card.effect === "burn3") {
      const threats = state.player.board
        .map((c, lane) => (c ? { c, lane } : null)).filter(Boolean)
        .sort((a, b) => b.c.atk - a.c.atk);
      if (threats.length && state.player.life > 3) target = { side: "player", lane: threats[0].lane };
      else target = { side: "player", lane: null };
    }
    return playCard(state, "warden", plan.handIndex, plan.lane, target);
  }
  // Attack with every ready creature, most damaging first.
  const ready = state.warden.board
    .map((c, lane) => (c && c.ready ? { c, lane } : null)).filter(Boolean)
    .sort((a, b) => b.c.atk - a.c.atk);
  if (ready.length) return attack(state, "warden", ready[0].lane);
  return null;
}

export function wardenHandSummary(state) {
  return state.warden.hand.map((id) => cardById(id).name).join(", ");
}
