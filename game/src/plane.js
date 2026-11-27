// Seaplane flight model: throttle, pitch, lift, stall, fuel, damage, payload.
// Units: metres, seconds, knots for display. The plane flies left-to-right;
// pitch is nose up/down in radians, speed is forward airspeed.
import { windAt } from './terrain.js';

export const PLANE = {
  maxFuel: 100,
  maxHull: 100,
  cruiseSpeed: 62,      // m/s where lift is comfortable
  stallSpeed: 26,       // below this the wing quits
  maxSpeed: 96,
  emptyMass: 1.0,       // payload adds mass and dulls handling
};

export function newPlane() {
  return {
    x: 320, y: -260,          // y is altitude above water (negative = up in world space)
    vx: 40, vy: 0,
    pitch: 0, throttle: 0.55,
    fuel: 100, hull: 100,
    payloadKg: 0, passengers: 0, crates: 0,
    onWater: false, landed: false,
    stallWarn: false, damageFlash: 0,
  };
}

// One physics step. `input` is {pitchUp, pitchDown, throttleUp, throttleDown,
// brake, flaps}. `wind` is the local wind in m/s (positive = tailwind).
// Returns a list of event strings ('stall', 'scrape', 'splash', 'hard-landing').
export function stepPlane(plane, input, delta, dt, t) {
  const events = [];
  const mass = PLANE.emptyMass + plane.payloadKg / 900;

  if (input.throttleUp) plane.throttle = Math.min(1, plane.throttle + dt * 0.45);
  if (input.throttleDown) plane.throttle = Math.max(0, plane.throttle - dt * 0.45);
  if (input.brake) plane.throttle = Math.max(0, plane.throttle - dt * 0.9);

  const pitchRate = (input.flaps ? 0.55 : 0.9) / mass;
  if (input.pitchUp) plane.pitch = Math.min(0.55, plane.pitch + dt * pitchRate);
  if (input.pitchDown) plane.pitch = Math.max(-0.5, plane.pitch - dt * pitchRate);
  if (!input.pitchUp && !input.pitchDown) plane.pitch *= Math.max(0, 1 - dt * 0.6);

  const wind = windAt(delta, plane.x, t);
  const thrust = plane.throttle * 46 / mass;
  const drag = 0.011 * plane.vx * Math.abs(plane.vx) / mass + (input.flaps ? 9 : 0);
  plane.vx += (thrust * Math.cos(plane.pitch) - drag + wind * 0.12) * dt;
  plane.vx = Math.max(8, Math.min(PLANE.maxSpeed, plane.vx));

  // Lift grows with speed squared; below stall speed the wing drops the nose.
  const liftFactor = Math.min(1, (plane.vx / PLANE.cruiseSpeed) ** 2);
  const targetVy = -Math.sin(plane.pitch) * plane.vx * liftFactor;
  const wasStalled = plane.stallWarn;
  plane.stallWarn = plane.vx < PLANE.stallSpeed && plane.y < -40;
  if (plane.stallWarn) {
    plane.vy += 26 * dt; // sinking fast
    if (!wasStalled) events.push('stall');
  } else {
    plane.vy += (targetVy - plane.vy) * Math.min(1, dt * 2.4);
  }
  plane.vy += (input.flaps ? 6 : 0) * dt; // flaps trade speed for sink control

  plane.x += plane.vx * dt;
  plane.y += plane.vy * dt;

  // Fuel burn scales with throttle; heavy payload burns more.
  plane.fuel = Math.max(0, plane.fuel - dt * (0.55 + plane.throttle * 1.5 + plane.payloadKg / 900 * 0.5));
  if (plane.fuel <= 0 && plane.throttle > 0) plane.throttle = 0;

  // Water contact: floats let the plane land on the river if slow and level.
  const ground = delta.groundHeight(plane.x);
  if (plane.y >= -2) {
    const vertical = Math.abs(plane.vy);
    const level = Math.abs(plane.pitch) < 0.16;
    if (plane.vx < 34 && vertical < 7 && level) {
      plane.y = -2; plane.vy = 0; plane.onWater = true; plane.landed = true;
      plane.vx = Math.max(0, plane.vx - dt * 22);
      if (!plane._wasWater) events.push('splash');
    } else {
      // Hitting water or ground hard: damage, bounce back up once.
      plane.hull = Math.max(0, plane.hull - (vertical * 4 + 12));
      plane.damageFlash = 1;
      plane.y = -30; plane.vy = -14;
      events.push(plane.y >= ground ? 'scrape' : 'hard-landing');
    }
  }
  plane._wasWater = plane.onWater;
  if (plane.y < -2) { plane.onWater = false; plane.landed = false; }

  // Terrain collision with high ground (hills at the far ends).
  if (plane.y > -ground && plane.x > 8200) {
    plane.hull = Math.max(0, plane.hull - 20);
    plane.damageFlash = 1;
    plane.y = -ground - 4; plane.vy = -10;
    events.push('scrape');
  }

  plane.damageFlash = Math.max(0, plane.damageFlash - dt * 2);
  return events;
}

export function speedKnots(plane) {
  return Math.round(plane.vx * 1.944);
}

export function altitudeFt(plane) {
  return Math.max(0, Math.round(-plane.y * 3.281));
}

export function headingDeg(plane) {
  // Side view: heading is east with a pitch-derived climb indicator.
  return Math.round(90 + (-plane.pitch * 57.3));
}
