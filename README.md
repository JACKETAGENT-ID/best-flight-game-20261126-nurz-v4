# MONSOON LIFELINE — Flood-Rescue Seaplane

[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/c/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/JACKETAGENT-ID/best-flight-game-20261126-nurz-v4/rank.svg)](https://make.fun/c/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/JACKETAGENT-ID/best-flight-game-20261126-nurz-v4/reward.svg)](https://make.fun/c/best-flight-game-20261126-0057)

A complete, original browser flight game for the make.fun **best flight game** bounty.
Fly a rescue seaplane over a flooded tropical river delta at dawn and fly four
sorties: a rooftop pickup, a supply drop, a medicine run through a storm cell,
and a night flare landing. Everything is drawn and synthesised in code — no
borrowed art, music or names.

## How to play

Open `game/index.html` from any static server (`node serve.ts`, then
http://localhost:8080) and fly with keyboard and mouse:

- **↑ / ↓** pitch — **← / →** throttle — **F** flaps — **SPACE** drop a crate
- **B** brake — **M** mute — **ENTER** start / next mission — **R** restart
- Click **START FLYING** or a mission card on the title screen.

## What makes it a flight game

- **Real flight model** — throttle, pitch, lift, stall below 26 m/s, drag,
  wind gusts inside the storm cell, and payload weight that dulls handling.
- **Fuel and hull** — fuel burns with throttle and load; hard water impacts
  and terrain scrapes damage the hull. Running dry or breaking up ends the run.
- **Four missions, four goals** — water-land beside a village and take
  survivors aboard; drop crates on a marked strip from level flight under
  400 ft; punch through a gusting storm cell; land inside a flare-lit lagoon
  at night before the fuel runs out.
- **Water landings** — the floats let you set down on the river when slow,
  level and gentle; anything else is a crash.
- **Lit instrument panel** — fuel, hull and throttle gauges plus big speed
  (kt), altitude (ft) and heading readouts, mission prompt and sortie dots.
- **Original world** — a seeded, deterministic flooded delta: meandering
  river, stilt villages with waving survivors, palms, drifting boats, monsoon
  clouds, lightning and rain, dawn sun and a starlit night leg.
- **Synthesised sound** — engine hum, wind and radio blips from WebAudio;
  no audio files.

## Layout

- `game/index.html` — the page; `game/src/main.js` — loop, input, missions
- `game/src/plane.js` — flight model; `game/src/terrain.js` — delta + weather
- `game/src/missions.js` — the four sorties; `game/src/render.js` — all drawing
- `game/src/rng.js` — seeded random; `game/src/audio.js` — WebAudio synth
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes
  `dossier.json` with the vendored make.fun library)
- `screenshots/` — four real renders of the game in a headless browser

## Deterministic screenshots

Each screenshot is a real render of the game's own code, staged with a query
string so it is reproducible: `?shot=cover&seed=1`,
`?shot=m2&seed=1`, `?shot=m3&seed=1`, `?shot=m4&seed=1`.
`?autopilot=1` flies mission 1 with a scripted pilot for the headless playtest.

## License

MIT — see `LICENSE`.
