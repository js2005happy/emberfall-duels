# Emberfall Duels

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/js2005happy/emberfall-duels/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/js2005happy/emberfall-duels/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

An original lane-dueling card game against **the Ash Warden**, built for
make.fun's best card game bounty. Three lanes — **Ember ▲**, **Tide ●**,
**Thorn ◆** — one creature per lane, and a hero with 24 life on each side.

## How it plays

- **Kindled lanes:** a creature played into its own suit's lane gains +1/+1
  and a golden rim. Off-lane plays trade power for position.
- **Lane combat:** a ready creature strikes down its lane — through the
  creature opposite, or into the hero if the slot is empty. Defenders hit back.
- **Keywords that combine:** Rush, Lifedrain, Thorns, draw-on-play and
  burn-on-play, plus six spells (burn, sweep, draw, mend, buff, snare).
- **A readable opponent:** the intent banner names the suit and cost of the
  Warden's next planned card. He blocks, trades, holds burn for your biggest
  threat, and races you when your life is low — counter him or outpace him.
- **Feel:** dealt hands snap in, attackers lunge, damage numbers float,
  embers drift behind the table, and every sound is synthesized with WebAudio.

Mouse, or keys `1`–`7` to pick a card, `Q`/`W`/`E` for lanes, `Space` to
attack, `Enter` to end the turn, `H` for rules, `M` to mute.

## Layout

Static files, no build step, no network requests, no external assets —
open `game/index.html` in a desktop browser and play.

- `game/src/cards.js` — the 18-card pool across three suits
- `game/src/engine.js` — rules: mana, lanes, combat, spells (pure logic)
- `game/src/warden.js` — the opponent's planning and intent
- `game/src/render.js` — table, cards, floaters, ember field
- `game/src/sound.js` — WebAudio synth effects
- `game/src/main.js` — flow, input, animation sequencing
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to `/output`
  and writes the judge's `dossier.json`

MIT licensed. Every name, card and rule is original to this game.
