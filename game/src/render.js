// render.js — draws the table from game state: hero bars, lanes, cards, hand.
// Rebuilt wholesale after each action; CSS animations (deal, lunge, shake)
// are retriggered by class, floaters by absolute position over the target.

import { LANES, SUITS, cardById } from "./cards.js";

const $ = (sel) => document.querySelector(sel);

export function cardElement(cardId, opts = {}) {
  const card = cardById(cardId);
  const el = document.createElement("div");
  el.className = `card ${card.suit}${card.kind === "spell" ? " spell" : ""}`;
  if (opts.kindled) el.classList.add("kindled");
  if (opts.ready) el.classList.add("ready");
  if (opts.tired) el.classList.add("tired");
  if (opts.dealt) el.classList.add("dealt");
  if (opts.uid != null) el.dataset.uid = String(opts.uid);

  const atk = opts.atk ?? card.atk;
  const hp = opts.hp ?? card.hp;
  const stats = card.kind === "creature"
    ? `<div class="stat-row">
         <span class="stat atk" title="Attack">${atk}</span>
         <span class="suit-word">${SUITS[card.suit].name.toUpperCase()}</span>
         <span class="stat hp${hp < (opts.maxHp ?? card.hp) ? " wounded" : ""}" title="Health">${hp}</span>
       </div>`
    : `<div class="stat-row"><span class="suit-word">${SUITS[card.suit].name.toUpperCase()} SPELL</span></div>`;

  el.innerHTML = `
    ${opts.kindled ? '<div class="kindled-tag">★ KINDLED +1/+1</div>' : ""}
    <div class="card-top">
      <span class="cost-gem" title="Mana cost">${card.cost}</span>
      <span class="card-name">${card.name}</span>
    </div>
    <div class="card-art">
      <span class="art-glyph">${card.glyph}</span>
      <span class="art-suit">${SUITS[card.suit].glyph}</span>
    </div>
    <div class="card-text">${card.text}</div>
    ${stats}
    ${opts.keyHint ? `<span class="hand-key">${opts.keyHint}</span>` : ""}`;
  return el;
}

function heroBar(el, side, state, opts) {
  const s = state[side];
  const crystals = Array.from({ length: s.maxMana }, (_, i) =>
    `<span class="crystal${i < s.mana ? " full" : ""}"></span>`).join("");
  const oppHand = side === "warden"
    ? `<div class="opp-hand">${s.hand.map(() => '<div class="card-back">▲</div>').join("")}</div>`
    : "";
  el.innerHTML = `
    <div class="portrait ${side}" data-portrait="${side}">${opts.face}
      <span class="life-badge" title="Life">${s.life}</span>
    </div>
    <div>
      <div class="hero-name">${opts.title}</div>
      <div class="hero-sub">${opts.sub}</div>
    </div>
    <div class="mana-row"><span class="mana-label">MANA ${s.mana}/${s.maxMana}</span>${crystals}</div>
    ${oppHand}
    <div class="deck-pile"><div class="pile">${s.deck.length}</div>deck</div>`;
}

export function render(state, ui) {
  heroBar($("#warden-bar"), "warden", state,
    { face: "♜", title: "The Ash Warden", sub: "Keeper of the three lanes" });
  heroBar($("#player-bar"), "player", state,
    { face: "♞", title: "You, the Ember Knight", sub: `Turn ${state.turn} · ${state.active === "player" ? "your move" : "the Warden moves…"}` });

  const lanesEl = $("#lanes");
  lanesEl.innerHTML = "";
  LANES.forEach((suit, lane) => {
    const laneEl = document.createElement("div");
    laneEl.className = `lane ${suit}`;
    laneEl.dataset.lane = String(lane);
    if (ui.targetLanes && ui.targetLanes.includes(lane)) laneEl.classList.add("targetable");

    const label = `<div class="lane-label">${SUITS[suit].glyph} ${SUITS[suit].name.toUpperCase()} ${SUITS[suit].glyph}</div>`;
    const slot = (side) => {
      const c = state[side].board[lane];
      if (!c) return `<div class="slot" data-slot="${side}-${lane}"><span class="empty-hint">${SUITS[suit].glyph}</span></div>`;
      return `<div class="slot" data-slot="${side}-${lane}"></div>`;
    };
    laneEl.innerHTML = `${label}${slot("warden")}<div class="vs-mark">· ⚔ ·</div>${slot("player")}`;
    lanesEl.appendChild(laneEl);

    for (const side of ["warden", "player"]) {
      const c = state[side].board[lane];
      if (!c) continue;
      const el = cardElement(c.cardId, {
        uid: c.uid, atk: c.atk, hp: c.hp, maxHp: c.maxHp, kindled: c.kindled,
        ready: side === "player" && c.ready && state.active === "player" && !state.over,
        tired: !c.ready,
        dealt: ui.justSummoned === c.uid,
      });
      el.dataset.boardSide = side;
      el.dataset.lane = String(lane);
      laneEl.querySelector(`[data-slot="${side}-${lane}"]`).appendChild(el);
    }
  });

  const handEl = $("#hand");
  handEl.innerHTML = "";
  state.player.hand.forEach((cardId, i) => {
    const card = cardById(cardId);
    const el = cardElement(cardId, { keyHint: String(i + 1) });
    el.dataset.handIndex = String(i);
    if (card.cost > state.player.mana || state.active !== "player") el.classList.add("unaffordable");
    if (ui.selected === i) el.classList.add("selected");
    handEl.appendChild(el);
  });

  $("#banner").innerHTML = ui.banner || "";
  const endBtn = $("#end-turn");
  endBtn.disabled = state.active !== "player" || !!state.over || ui.busy;
  endBtn.classList.toggle("glow",
    state.active === "player" && !state.over &&
    !state.player.board.some((c) => c && c.ready) &&
    !state.player.hand.some((id) => cardById(id).cost <= state.player.mana));
}

// A rising damage/heal number over an element (or screen centre).
export function floater(text, kind, anchorEl) {
  const layer = $("#floaters");
  const el = document.createElement("div");
  el.className = `floater ${kind}`;
  el.textContent = text;
  let x = window.innerWidth / 2, y = window.innerHeight / 2;
  if (anchorEl) {
    const r = anchorEl.getBoundingClientRect();
    x = r.left + r.width / 2;
    y = r.top + r.height / 2;
  }
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

export function cardElByUid(uid) {
  return document.querySelector(`.card[data-uid="${uid}"]`);
}
export function portraitEl(side) {
  return document.querySelector(`[data-portrait="${side}"]`);
}

// Ambient rising embers behind the table; a burst mode for the win screen.
export function startEmbers(canvas) {
  const g = canvas.getContext("2d");
  let burst = 0;
  const resize = () => { canvas.width = innerWidth; canvas.height = innerHeight; };
  resize();
  addEventListener("resize", resize);
  const motes = Array.from({ length: 70 }, () => ({
    x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.4,
    v: 0.0006 + Math.random() * 0.0016, sway: Math.random() * Math.PI * 2,
  }));
  (function frame(t) {
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (const m of motes) {
      m.y -= m.v * (1 + burst * 3);
      m.sway += 0.008;
      if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
      const x = (m.x + Math.sin(m.sway) * 0.008) * canvas.width;
      const y = m.y * canvas.height;
      g.beginPath();
      g.arc(x, y, m.r * (1 + burst), 0, Math.PI * 2);
      g.fillStyle = `rgba(255,${150 + Math.floor(burst * 60)},70,${0.35 + burst * 0.4})`;
      g.fill();
    }
    burst = Math.max(0, burst - 0.004);
    requestAnimationFrame(frame);
  })(0);
  return { celebrate() { burst = 1; } };
}
