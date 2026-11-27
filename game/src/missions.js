// The four rescue missions of Monsoon Lifeline. Each has its own goal, its own
// leg of the delta, and its own failure pressure (fuel, storm, darkness).
// A mission completes when its `check` returns 'done'; it fails on hull/fuel loss.
export const MISSIONS = [
  {
    id: 1,
    name: 'ROOFTOP PICKUP',
    brief: 'Survivors wait on the rooftops of Kampung Air.',
    targetX: 1500,
    targetLabel: 'KAMPUNG AIR — LAND ON WATER',
    startX: 320, startY: -260,
    setup(plane) { plane.payloadKg = 0; plane.passengers = 0; plane.crates = 0; },
    check(plane, state) {
      if (plane.landed && Math.abs(plane.x - 1500) < 320) {
        plane.passengers = 3;
        return 'done';
      }
      return null;
    },
    hint: 'Slow below 65 kt, level off, touch down gently.',
  },
  {
    id: 2,
    name: 'SUPPLY DROP',
    brief: 'Sungai Dua is cut off. Drop 2 crates on the village.',
    targetX: 3300,
    targetLabel: 'SUNGAI DUA — DROP ZONE',
    startX: 1500, startY: -220,
    setup(plane) { plane.payloadKg = 240; plane.crates = 2; plane.passengers = 0; },
    check(plane, state) {
      if (state.dropped >= 2) return 'done';
      return null;
    },
    hint: 'SPACE over the yellow ring, level, under 400 ft.',
  },
  {
    id: 3,
    name: 'MEDICINE RUN',
    brief: 'Medicine for Muara Padi — straight through the storm.',
    targetX: 5100,
    targetLabel: 'MUARA PADI — STORM LEG',
    startX: 3300, startY: -300,
    setup(plane) { plane.payloadKg = 120; plane.crates = 0; plane.passengers = 0; },
    check(plane, state) {
      if (plane.x > 5050 && plane.hull > 0) return 'done';
      return null;
    },
    hint: "Ride the gusts, don't fight them. Mind the stall.",
  },
  {
    id: 4,
    name: 'NIGHT FLARE LANDING',
    brief: 'Last light is gone. Land in the flare-lit lagoon.',
    targetX: 8600,
    targetLabel: 'PULAU TERANG — FLARE LAGOON',
    startX: 6900, startY: -280,
    night: true,
    setup(plane) { plane.payloadKg = 0; plane.fuel = Math.min(plane.fuel, 55); plane.passengers = 0; plane.crates = 0; },
    check(plane, state) {
      if (plane.landed && Math.abs(plane.x - 8600) < 300) return 'done';
      return null;
    },
    hint: 'Flaps (F) slow you. Land inside the flare ring.',
  },
];

export function missionById(id) {
  return MISSIONS.find((m) => m.id === id) || MISSIONS[0];
}

// Score for a finished sortie: time, hull and fuel left all count.
export function sortieScore(state) {
  const timeBonus = Math.max(0, 600 - state.elapsed * 2);
  const hullBonus = state.plane.hull * 4;
  const fuelBonus = state.plane.fuel * 2;
  const rescueBonus = state.rescued * 500 + state.dropped * 250;
  return Math.round(timeBonus + hullBonus + fuelBonus + rescueBonus);
}
