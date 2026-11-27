// buildDelta: the flooded river delta the seaplane flies over.
// One long side-scrolling world (world units = metres). The river winds through
// it; villages sit on stilts and rooftops above the flood water; a storm cell
// hangs over the third leg; the final leg is a night flare-lit lagoon.
import { makeRng, makeNoise1D, rangeRng } from './rng.js';

export const WORLD_LENGTH = 9600;
export const WATER_LEVEL = 0; // y = 0 is the flood-water surface; up is negative

export function buildDelta(seed) {
  const rng = makeRng(seed);
  const bankNoise = makeNoise1D(seed + 11);
  const cloudNoise = makeNoise1D(seed + 77);

  // River centreline: a slow meander so the water is never a straight stripe.
  const river = [];
  for (let x = 0; x <= WORLD_LENGTH; x += 200) {
    river.push({ x, y: 150 + bankNoise(x / 900) * 260 });
  }

  // Ground height above the water (metres). Low near the river, higher at the ends.
  function groundHeight(x) {
    const n = bankNoise(x / 700);
    const rise = Math.max(0, (x - 8200) / 1400) * 90 + Math.max(0, (600 - x) / 600) * 60;
    return 26 + n * 90 + rise;
  }

  // Villages: clusters of stilt houses and rooftops with people waiting.
  const villages = [];
  const villageXs = [1500, 3300, 5100, 6900, 8600];
  const villageNames = ['Kampung Air', 'Sungai Dua', 'Muara Padi', 'Teluk Hujan', 'Pulau Terang'];
  for (let i = 0; i < villageXs.length; i++) {
    const vx = villageXs[i];
    const houses = [];
    const count = 5 + Math.floor(rng() * 3);
    for (let h = 0; h < count; h++) {
      houses.push({
        x: vx + (h - count / 2) * 90 + rangeRng(rng, -18, 18),
        w: rangeRng(rng, 52, 78),
        h: rangeRng(rng, 34, 58),
        roof: rng() < 0.5 ? 'gable' : 'flat',
        hue: Math.floor(rangeRng(rng, 8, 42)),
        people: 1 + Math.floor(rng() * 3),
      });
    }
    villages.push({
      x: vx, name: villageNames[i], houses,
      ground: groundHeight(vx),
      // flat water-landing strip in front of the village
      stripX: vx - 260, stripW: 520,
    });
  }

  // Palm clusters and wrecked boats for silhouette variety.
  const palms = [];
  for (let i = 0; i < 46; i++) {
    const x = rangeRng(rng, 120, WORLD_LENGTH - 120);
    palms.push({ x, y: groundHeight(x), lean: rangeRng(rng, -0.22, 0.22), s: rangeRng(rng, 0.7, 1.25) });
  }
  const boats = [];
  for (let i = 0; i < 9; i++) {
    boats.push({ x: rangeRng(rng, 300, WORLD_LENGTH - 300), drift: rangeRng(rng, -6, 6) });
  }

  // Storm cell over the medicine-run leg (x 4800..6200): heavy rain, gusts.
  const storm = { x0: 4800, x1: 6300, strength: 1 };

  // Flare lagoon for the night landing: ring of buoys at x 8600.
  const lagoon = { x: 8600, r: 300 };

  // Clouds: layered soft blobs drifting slowly.
  const clouds = [];
  for (let i = 0; i < 26; i++) {
    clouds.push({
      x: rangeRng(rng, 0, WORLD_LENGTH), y: rangeRng(rng, -720, -420),
      s: rangeRng(rng, 55, 130), speed: rangeRng(rng, 4, 14),
    });
  }

  return {
    seed, river, villages, palms, boats, storm, lagoon, clouds,
    groundHeight, bankNoise, cloudNoise,
  };
}

// Wind at a world position and time: base breeze plus storm gusts inside the cell.
export function windAt(delta, x, t) {
  const base = 6 + Math.sin(t * 0.11) * 3;
  let gust = 0;
  if (x > delta.storm.x0 && x < delta.storm.x1) {
    gust = Math.sin(t * 1.7 + x * 0.01) * 22 + Math.sin(t * 3.1) * 9;
  }
  return base + gust;
}

// Rain intensity 0..1 at a world position (only inside the storm cell).
export function rainAt(delta, x) {
  if (x < delta.storm.x0 || x > delta.storm.x1) return 0;
  const edge = Math.min((x - delta.storm.x0) / 300, (delta.storm.x1 - x) / 300, 1);
  return Math.max(0, Math.min(1, edge));
}
