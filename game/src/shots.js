// The screenshot scenes behind ?shot=start|play|danger|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by an autopilot, so the
// frame is what a short game really looks like and the same seed always gives the same frame.

import { ORBIT, STEP, VOID } from './config.js';
import { EVENT_OVER, angleDiff, naturalOmega, orbitPoint, resetVoidWorld, stepVoid } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 32;
const DANGER_TARGET_WAVE = 3;
const DANGER_LIMIT_SECONDS = 75;
const END_LIMIT_SECONDS = 600;

/** Distance to the nearest rock ahead on the pilot's current ring, and the rock itself. */
function rockAhead(world, horizon) {
  const ship = world.ship;
  let nearest = Infinity;
  let nearestRock = null;
  for (const rock of world.asteroids) {
    const dr = Math.abs(rock.radius - ship.radius);
    if (dr > 120) continue;
    const ahead = angleDiff(ship.angle, rock.angle);
    const closing = ahead * Math.sign(ship.omega - rock.omega);
    if (closing > 0 && closing < horizon && closing < nearest) {
      nearest = closing;
      nearestRock = rock;
    }
  }
  return { distance: nearest, rock: nearestRock };
}

/** The nearest mote worth chasing, or null when the field is empty. Dust near a rock costs
 * extra, so the pilot takes the safe route instead of flying into the belt. */
function nearestMote(world) {
  let best = null;
  let bestScore = Infinity;
  for (const mote of world.motes) {
    const dr = Math.abs(mote.radius - world.ship.radius);
    const da = Math.abs(angleDiff(world.ship.angle, mote.angle));
    let cost = dr + da * 90 - mote.value * 2;
    const at = orbitPoint(mote.angle, mote.radius);
    for (const rock of world.asteroids) {
      const rat = orbitPoint(rock.angle, rock.radius);
      const dx = rat.x - at.x;
      const dy = rat.y - at.y;
      if (dx * dx + dy * dy < 70 * 70) cost += 220;
    }
    if (cost < bestScore) {
      bestScore = cost;
      best = mote;
    }
  }
  return best;
}

/**
 * Steer one step. `caution` is how far ahead the pilot watches for rocks; `greed` is how
 * deep toward the Void it will dive for rich dust. The play pilot is careful, the end pilot
 * is reckless and dies the way a hurried player does. A pilot whose orbit speed has fallen
 * behind its natural speed never dives: it boosts back up to a safe orbit first.
 */
export function autopilot(world, caution, greed) {
  const ship = world.ship;
  if (ship.radius < VOID.horizonRadius + 48) return { radial: 1, tangential: 1 };
  const safeOmega = naturalOmega(ship.radius);
  // Orbit speed first: a ship whose speed has fallen behind its natural speed never
  // dives, dodges, or chases. Diving on a slow orbit is how skiffs fall into the Void.
  if (greed < 1 && ship.omega < safeOmega * 0.88) return { radial: 1, tangential: 1 };
  const threat = rockAhead(world, caution);
  if (threat.distance < 1.2) {
    // Dodge away from the rock's band and hold the orbit still, so the rock passes.
    // Never dive toward the Void to do it: near the horizon, climb instead.
    let away = threat.rock !== null && threat.rock.radius >= ship.radius ? -1 : 1;
    if (away === -1 && ship.radius < VOID.horizonRadius + 60) away = 1;
    return { radial: away, tangential: 0 };
  }
  const mote = nearestMote(world);
  if (mote === null) return { radial: 0, tangential: 0 };
  const deep = mote.radius < 190;
  if (deep && greed < 1) {
    // A careful pilot takes the rich inner dust only when the ring is clear ahead.
    if (rockAhead(world, 1.1).distance < 1.1) return { radial: 1, tangential: 0 };
  }
  const dr = mote.radius - ship.radius;
  const radial = dr > 12 ? 1 : dr < -12 ? -1 : 0;
  const wantOmega = naturalOmega(Math.max(mote.radius, 130));
  const tangential = ship.omega < wantOmega - 0.08 ? 1 : ship.omega > wantOmega + 0.08 ? -1 : 0;
  return { radial, tangential };
}

function simulate(world, seconds, caution, greed) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (stepVoid(world, STEP, autopilot(world, caution, greed), false) & EVENT_OVER) break;
  }
}

/**
 * Play until the wave reaches `target`, then half a second more, so the wave banner is
 * still on screen when the frame is taken. Stops at `limitSeconds` or on game over.
 */
function simulateUntilWave(world, target, limitSeconds, caution, greed) {
  const steps = Math.floor(limitSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (stepVoid(world, STEP, autopilot(world, caution, greed), false) & EVENT_OVER) return;
    if (world.wave >= target) {
      for (let j = 0; j < 30; j += 1) {
        if (stepVoid(world, STEP, autopilot(world, caution, greed), false) & EVENT_OVER) return;
      }
      return;
    }
  }
}

/** A staged frame is clean: no invulnerability blink hiding the ship, no hit flash. */
function settleFrame(world) {
  world.ship.invulnerable = 0;
  world.flash = 0;
  world.shake = 0;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best score
 * to show. start: the title over a live attract orbit. play: 26 seconds of careful play.
 * danger: the wave-4 belt, thick, with the wave banner still showing. end: a reckless
 * pilot flies in.
 */
export function stageShot(name, world) {
  resetVoidWorld(world);
  if (name !== 'play' && name !== 'danger' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      stepVoid(world, STEP, autopilot(world, 0.7, 0.5), true);
    }
    settleFrame(world);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    simulate(world, PLAY_SECONDS, 0.9, 0.5);
    settleFrame(world);
    return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY, best: world.score };
  }
  if (name === 'danger') {
    simulateUntilWave(world, DANGER_TARGET_WAVE, DANGER_LIMIT_SECONDS, 1.2, 0.6);
    settleFrame(world);
    return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY, best: world.score };
  }
  simulate(world, END_LIMIT_SECONDS, 0.25, 1);
  settleFrame(world);
  return { screen: SCREEN_OVER, best: world.score };
}
