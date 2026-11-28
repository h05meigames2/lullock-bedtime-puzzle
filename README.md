# Lullock — the bedtime puzzle that dims you to sleep

[![make.fun](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)
[![rank](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/h05meigames2/lullock-bedtime-puzzle/rank.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)
[![reward](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/h05meigames2/lullock-bedtime-puzzle/reward.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)

Entry for the make.fun bounty [Lullock — the bedtime puzzle that dims you to sleep](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95): a complete, original, playable web app for an adult who plays to switch off.

## The idea

One slow rotating puzzle. A night scene — moon, stars, hills, lanterns, a sleeping fox — is split into three concentric lantern rings. Turn each ring gently until the scene lines up. Then the picture glows softly, and over about a minute the whole scene gradually dims while a soft ambient drone gradually quiets. The session closes on a short breathing cue: a circle that slowly expands and contracts for four slow breaths, then a quiet "Good night."

No score, no timer, no fail state, no fast action. The whole point is a calm wind-down.

## How to play

Open `index.html` in desktop Chrome. No install, no network, no accounts.

- **Drag a ring** to turn it — rotation is eased, speed-capped, with gentle inertia, so nothing ever spins fast. The ring you grab is the ring that turns.
- **Arrow keys** nudge the selected ring; keys **1–3** pick the Sky, Hills, or Fox ring.
- When a ring lines up it glows faintly; when all three line up, the scene glows and the slow dim begins.
- **♪ button** (top right) mutes or unmutes the ambient drone. Sound starts only after you press Begin, so the page never plays audio uninvited.
- After the breathing cue, "Play again" scrambles the rings for a fresh slow round.

## How it works

- `index.html` — the screens (start, puzzle, breathing, good night) and the night scene as inline SVG: three `<g>` rings clipped to concentric annuli.
- `style.css` — the calm look: deep-night palette, soft glows, slow transitions, `prefers-reduced-motion` respected.
- `app.js` — the whole game: pointer-drag rotation with capped speed and decaying inertia, snap-to-aligned, the 60-second smooth dim (veil opacity + WebAudio drone gain fading together), and the 4-breath closing cue. All art is inline SVG/CSS and all sound is WebAudio oscillators — zero external assets, zero network requests.

## Run it

```sh
# any static server, or just open the file:
python3 -m http.server 8000
# then visit http://localhost:8000/
```

## License

MIT — see [LICENSE](LICENSE).
