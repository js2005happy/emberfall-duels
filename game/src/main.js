// main.js — Emberfall Duels flow: title, turns, input, animation sequencing,
// and the staged scenes behind ?shot= for screenshots.

import { cardById } from "./cards.js";
import {
  attack, endTurn, makeCreature, newGame, playCard, playProblem,
} from "./engine.js";
import { intentText, wardenStep } from "./warden.js";
import { cardElByUid, floater, portraitEl, render, startEmbers } from "./render.js";
import { isMuted, setMuted, sfx } from "./sound.js";

const $ = (sel) => document.querySelector(sel);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let state = newGame();
let ui = { selected: null, targetLanes: null, banner: "", busy: false, justSummoned: null };
let started = false;
const embers = startEmbers($("#embers"));

function draw() { render(state, ui); }

function setBanner(html) { ui.banner = html; draw(); }

// Animate the events an action produced: lunges, shakes, floating numbers.
async function animate(events) {
  draw();
  for (const ev of events) {
    if (ev.type === "attack") {
      const el = cardElByUid(ev.uid);
      if (el) el.classList.add(ev.side === "player" ? "lunge-up" : "lunge-down");
      sfx.attack();
      await sleep(300);
    } else if (ev.type === "creatureDamage") {
      const el = cardElByUid(ev.uid);
      if (el) el.classList.add("hurt");
      floater(`-${ev.amount}`, "dmg", el || document.querySelector(`[data-slot="${ev.owner}-${ev.lane}"]`));
      sfx.hurt();
      await sleep(240);
    } else if (ev.type === "heroDamage") {
      const el = portraitEl(ev.side);
      if (el) el.classList.add("hurt");
      floater(`-${ev.amount}`, "dmg", el);
      sfx.hurt();
      await sleep(280);
    } else if (ev.type === "heroHeal") {
      floater(`+${ev.amount}`, "heal", portraitEl(ev.side));
      sfx.heal();
      await sleep(240);
    } else if (ev.type === "buff") {
      floater("+3/+3", "buff", cardElByUid(ev.uid));
      sfx.heal();
      await sleep(240);
    } else if (ev.type === "death") {
      floater("✕", "dmg", document.querySelector(`[data-slot="${ev.owner}-${ev.lane}"]`));
      sfx.death();
      await sleep(260);
    } else if (ev.type === "summon") {
      ui.justSummoned = ev.uid;
      sfx.summon();
      draw();
      await sleep(300);
      ui.justSummoned = null;
    } else if (ev.type === "play") {
      sfx.play();
      await sleep(160);
    } else if (ev.type === "draw" && ev.side === "player") {
      sfx.draw();
    }
  }
  draw();
}

async function runAction(events) {
  ui.busy = true;
  ui.selected = null;
  ui.targetLanes = null;
  await animate(events);
  ui.busy = false;
  draw();
  if (state.over) showEnd();
}

function refreshBanner() {
  if (state.over) return;
  ui.banner = state.active === "player"
    ? intentText(state)
    : "The Warden moves…";
  draw();
}

// ---- player input ----

function targetLanesFor(card) {
  if (card.kind === "creature") {
    return [0, 1, 2].filter((lane) => !state.player.board[lane]);
  }
  if (card.effect === "bloom") return [0, 1, 2].filter((lane) => state.player.board[lane]);
  if (card.effect === "snare" || card.effect === "burn3") {
    return [0, 1, 2].filter((lane) => state.warden.board[lane]);
  }
  return null; // no target: cast on confirm
}

async function selectHandCard(index) {
  if (ui.busy || state.active !== "player" || state.over) return;
  const card = cardById(state.player.hand[index]);
  if (!card) return;
  if (ui.selected === index && targetLanesFor(card) === null) {
    await runAction(playCard(state, "player", index, null, null));
    refreshBanner();
    return;
  }
  const problem = playProblem(state, "player", index, null);
  if (problem && card.cost > state.player.mana) { setBanner(problem); return; }
  ui.selected = index;
  ui.targetLanes = targetLanesFor(card);
  sfx.pick();
  const hint = card.kind === "creature"
    ? `Choose a lane for <b>${card.name}</b> — its own suit lane makes it Kindled.`
    : card.effect === "burn3"
      ? `<b>${card.name}</b>: click an enemy creature, or the Warden himself.`
      : ui.targetLanes
        ? `<b>${card.name}</b>: choose a glowing lane.`
        : `<b>${card.name}</b>: click it again to cast.`;
  setBanner(hint);
}

async function chooseLane(lane) {
  if (ui.busy || ui.selected == null) return;
  const index = ui.selected;
  const card = cardById(state.player.hand[index]);
  if (card.effect === "burn3") {
    if (!state.warden.board[lane]) return;
    await runAction(playCard(state, "player", index, null, { side: "warden", lane }));
  } else {
    const problem = playProblem(state, "player", index, lane);
    if (problem) { setBanner(problem); return; }
    await runAction(playCard(state, "player", index, lane, null));
  }
  refreshBanner();
}

async function creatureAttack(lane) {
  if (ui.busy || state.active !== "player" || state.over) return;
  const c = state.player.board[lane];
  if (!c || !c.ready) {
    if (c) setBanner(c.justPlayed && !c.keywords.includes("rush")
      ? `<b>${cardById(c.cardId).name}</b> just arrived — it attacks next turn (Rush creatures strike at once).`
      : `<b>${cardById(c.cardId).name}</b> has already attacked this turn.`);
    return;
  }
  await runAction(attack(state, "player", lane));
  refreshBanner();
}

async function playerEndTurn() {
  if (ui.busy || state.active !== "player" || state.over) return;
  ui.busy = true;
  ui.selected = null;
  ui.targetLanes = null;
  sfx.turn();
  await animate(endTurn(state)); // warden's turn begins
  refreshBanner();
  await sleep(450);
  let events;
  while ((events = wardenStep(state)) !== null) {
    await animate(events);
    if (state.over) break;
    await sleep(320);
  }
  if (!state.over) {
    await animate(endTurn(state)); // back to the player
    sfx.turn();
  }
  ui.busy = false;
  draw();
  if (state.over) showEnd();
  else refreshBanner();
}

function showEnd() {
  const win = state.over === "win";
  $("#end-glyph").textContent = win ? "▲" : "●";
  $("#end-glyph").className = win ? "win" : "loss";
  $("#end-title").textContent = win ? "THE ASH SETTLES — VICTORY" : "THE LANES GO DARK";
  $("#end-text").textContent = win
    ? "The Ash Warden kneels among his cooling coals. The three lanes are yours, Ember Knight."
    : "Your banner gutters out in the ash. The Warden keeps his lanes — this time.";
  $("#end-stats").innerHTML = `
    <div><b>${state.turn}</b>turns</div>
    <div><b>${state.stats.dealt}</b>damage dealt</div>
    <div><b>${state.stats.slain}</b>creatures slain</div>
    <div><b>${state.player.life}</b>life remaining</div>`;
  $("#end-screen").classList.remove("hidden");
  if (win) { sfx.win(); embers.celebrate(); } else sfx.loss();
}

function startGame(seed) {
  state = newGame(seed);
  ui = { selected: null, targetLanes: null, banner: "", busy: false, justSummoned: null };
  started = true;
  $("#title-screen").classList.add("hidden");
  $("#end-screen").classList.add("hidden");
  draw();
  refreshBanner();
}

// ---- staged scenes for screenshots (?shot=title|table|win|loss) ----
function stageTable() {
  state = newGame(20261218);
  state.turn = 6;
  state.player.life = 17;
  state.warden.life = 13;
  state.player.maxMana = 6; state.player.mana = 5;
  state.warden.maxMana = 6; state.warden.mana = 2;
  const put = (side, lane, id, ready, hpLoss = 0) => {
    const c = makeCreature(id, side, lane);
    c.ready = ready; c.justPlayed = false; c.hp -= hpLoss;
    state[side].board[lane] = c;
  };
  put("warden", 0, "kiln-golem", false, 2);    // kindled, wounded
  put("warden", 1, "moon-serpent", false, 0);  // kindled
  put("player", 0, "ash-fox", true, 0);        // kindled, ready
  put("player", 1, "reef-turtle", false, 1);   // kindled
  put("player", 2, "grove-stag", true, 0);     // kindled, ready
  state.player.hand = ["ember-lance", "thornback-boar", "second-tide", "elder-treant", "cinder-imp"];
  state.warden.hand = ["pyre-drake", "root-snare", "tide-sprite", "sudden-bloom"];
  state.active = "player";
  ui = { selected: 1, targetLanes: null, banner: "", busy: false, justSummoned: null };
  started = true;
  draw();
  refreshBanner();
  ui.selected = 1;
  draw();
}

function stageShot(kind) {
  stageTable();
  state.player.deck = state.player.deck.slice(0, 15);
  state.warden.deck = state.warden.deck.slice(0, 14);
  draw();
  if (kind === "title") {
    $("#title-screen").classList.remove("hidden");
  } else {
    $("#title-screen").classList.add("hidden");
  }
  if (kind === "win" || kind === "loss") {
    state.over = kind;
    state.turn = 9;
    state.stats = { played: 14, dealt: 31, taken: 9, slain: 7 };
    if (kind === "win") { state.warden.life = 0; state.player.life = 15; }
    else { state.player.life = 0; state.warden.life = 8; }
    draw();
    showEnd();
  }
}

// ---- wiring ----
document.addEventListener("click", (e) => {
  const handCard = e.target.closest("#hand .card");
  if (handCard) { selectHandCard(Number(handCard.dataset.handIndex)); return; }
  const boardCard = e.target.closest(".card[data-board-side]");
  if (boardCard) {
    const lane = Number(boardCard.dataset.lane);
    if (ui.selected != null && boardCard.dataset.boardSide === "warden") { chooseLane(lane); return; }
    if (boardCard.dataset.boardSide === "player") { creatureAttack(lane); return; }
  }
  const laneEl = e.target.closest(".lane");
  if (laneEl && ui.selected != null) { chooseLane(Number(laneEl.dataset.lane)); return; }
  const portrait = e.target.closest("[data-portrait='warden']");
  if (portrait && ui.selected != null) {
    const card = cardById(state.player.hand[ui.selected]);
    if (card && card.effect === "burn3") {
      const index = ui.selected;
      runAction(playCard(state, "player", index, null, { side: "warden", lane: null }))
        .then(refreshBanner);
    }
  }
});

$("#end-turn").addEventListener("click", playerEndTurn);
$("#start-btn").addEventListener("click", () => { sfx.turn(); startGame(); });
$("#again-btn").addEventListener("click", () => startGame());
$("#help-btn").addEventListener("click", () => $("#help-screen").classList.remove("hidden"));
$("#help-close").addEventListener("click", () => $("#help-screen").classList.add("hidden"));
$("#sound-btn").addEventListener("click", (e) => {
  setMuted(!isMuted());
  e.target.textContent = isMuted() ? "Sound off" : "Sound on";
});

document.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  if (!started && (key === "enter" || key === " ")) { startGame(); return; }
  if (key >= "1" && key <= "7") selectHandCard(Number(key) - 1);
  else if (key === "q") chooseLane(0);
  else if (key === "w") chooseLane(1);
  else if (key === "e" && ui.selected != null) chooseLane(2);
  else if (key === " ") {
    e.preventDefault();
    const lane = state.player.board.findIndex((c) => c && c.ready);
    if (lane >= 0) creatureAttack(lane);
  }
  else if (key === "enter") playerEndTurn();
  else if (key === "h") $("#help-screen").classList.toggle("hidden");
  else if (key === "m") $("#sound-btn").click();
  else if (key === "escape") {
    ui.selected = null; ui.targetLanes = null;
    $("#help-screen").classList.add("hidden");
    refreshBanner();
  }
});

// boot: a staged shot scene, or the title over a fresh table
const shot = new URLSearchParams(location.search).get("shot");
if (shot) stageShot(shot);
else { draw(); refreshBanner(); }
