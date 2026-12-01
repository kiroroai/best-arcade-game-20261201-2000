// The world: one skiff in orbit around the Void. Gravity pulls it in (MU / r^2), its own
// motion flings it out (omega^2 * r); the two balance at the natural orbit speed, so a ship
// left alone settles into a stable circle and a pilot who brakes falls toward the Void.
// Motes pay by band (inner dust pays triple), asteroids orbit in a belt that thickens every
// wave, and every death names its reason.

import { ASTEROID, CENTRE, COMBO, LIVES, MOTE, ORBIT, SHIP, VOID, WAVE } from './config.js';
import { createRandom, range } from './random.js';

export const EVENT_PICKUP = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;

/** The orbit speed at which gravity and fling balance at `radius`. */
export function naturalOmega(radius) {
  return Math.sqrt(VOID.mu / (radius * radius * radius));
}

/** Cartesian position of a point at polar (angle, radius) around the Void. */
export function orbitPoint(angle, radius) {
  return { x: CENTRE.x + Math.cos(angle) * radius, y: CENTRE.y + Math.sin(angle) * radius };
}

/** Smallest signed angle from `from` to `to`, in (-PI, PI]. */
export function angleDiff(from, to) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

function moteValue(radius) {
  if (radius < MOTE.innerBand) return MOTE.innerPoints;
  if (radius < MOTE.midBand) return MOTE.midPoints;
  return MOTE.outerPoints;
}

function moteRadius(random) {
  const band = random();
  if (band < 0.25) return range(random, ORBIT.min + 7, MOTE.innerBand - 5);
  if (band < 0.65) return range(random, MOTE.innerBand + 5, MOTE.midBand - 5);
  return range(random, MOTE.midBand + 5, ORBIT.max - 11);
}

export function createVoidWorld(random) {
  return {
    random,
    time: 0,
    score: 0,
    lives: LIVES,
    wave: 1,
    motesCollected: 0,
    streak: 0,
    combo: 1,
    comboTimer: 0,
    ship: {
      angle: -Math.PI / 2,
      radius: 230,
      omega: naturalOmega(230),
      radialVel: 0,
      invulnerable: 0,
    },
    motes: [],
    asteroids: [],
    particles: [],
    popups: [],
    trail: [],
    shake: 0,
    flash: 0,
    toast: null,
    banner: null,
    deathReason: null,
    over: false,
    respawnTimer: 0,
    nearVoid: false,
  };
}

function spawnMote(world, angle, radius) {
  world.motes.push({
    angle,
    radius,
    value: moteValue(radius),
    pulse: world.random() * Math.PI * 2,
  });
}

/** A cluster of motes around one orbit, so a run of dust reads as a route, not confetti. */
function spawnMoteRing(world, count) {
  const angle = world.random() * Math.PI * 2;
  const radius = moteRadius(world.random);
  for (let i = 0; i < count; i += 1) {
    spawnMote(world, angle + (world.random() - 0.5) * 0.24, radius + (world.random() - 0.5) * 24);
  }
}

function buildAsteroidBelt(world) {
  const count = Math.min(ASTEROID.baseCount + ASTEROID.perWave * world.wave, ASTEROID.maxCount);
  world.asteroids = [];
  for (let i = 0; i < count; i += 1) {
    const size = range(world.random, ASTEROID.minRadius, ASTEROID.maxRadius);
    let angle = world.random() * Math.PI * 2;
    if (Math.abs(angleDiff(world.ship.angle, angle)) < 0.5) angle += 0.9;
    const vertices = [];
    const points = 7 + Math.floor(world.random() * 3);
    for (let v = 0; v < points; v += 1) vertices.push(range(world.random, 0.72, 1.15));
    world.asteroids.push({
      angle,
      radius: range(world.random, ORBIT.min + 7, ORBIT.max - 7),
      omega: (world.random() < 0.6 ? 1 : -1) * range(world.random, ASTEROID.minOmega, ASTEROID.maxOmega),
      size,
      spin: range(world.random, -0.6, 0.6),
      rotation: world.random() * Math.PI * 2,
      vertices,
    });
  }
}

function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = world.random() * Math.PI * 2;
    const v = range(world.random, speed * 0.3, speed);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: range(world.random, 0.35, 0.8),
      maxLife: 0.8,
      color,
      size: range(world.random, 2, 4.5),
    });
  }
}

function collectMote(world, index) {
  const mote = world.motes[index];
  world.motes.splice(index, 1);
  world.streak += 1;
  world.comboTimer = COMBO.windowSeconds;
  world.combo = Math.min(1 + Math.floor(world.streak / COMBO.stepEvery), COMBO.max);
  world.score += mote.value * world.combo;
  world.motesCollected += 1;
  const at = orbitPoint(mote.angle, mote.radius);
  burst(world, at.x, at.y, '#ffd76a', 8, 130);
  // The pay floats up from the pickup, so the score proves the risk it paid for.
  world.popups.push({ x: at.x, y: at.y, text: `+${mote.value * world.combo}`, until: world.time + 0.9 });
  const wave = Math.min(Math.floor(world.motesCollected / WAVE.motesPerWave) + 1, WAVE.max);
  if (wave > world.wave) {
    world.wave = wave;
    buildAsteroidBelt(world);
    world.banner = { text: `WAVE ${wave}: THE BELT THICKENS`, until: world.time + 2 };
    return EVENT_WAVE;
  }
  return 0;
}

function loseLife(world, reason) {
  world.lives -= 1;
  world.streak = 0;
  world.combo = 1;
  world.comboTimer = 0;
  world.ship.invulnerable = SHIP.invulnerableSeconds;
  world.shake = 1;
  world.flash = 1;
  const at = orbitPoint(world.ship.angle, world.ship.radius);
  if (world.lives <= 0) {
    world.over = true;
    world.deathReason = reason;
    world.toast = { text: reason === 'void' ? 'PULLED INTO THE VOID' : 'SHATTERED BY ASTEROID', until: world.time + 3 };
    burst(world, at.x, at.y, '#ffb020', 18, 260);
    return EVENT_HIT | EVENT_OVER;
  }
  // A lost ship is replaced at a safe orbit, briefly shielded, so one mistake is a
  // setback and not the end of the run. It comes back at a different angle, and any rock
  // near the new spot shatters in the blast, so the pilot is never hit twice by one rock.
  world.ship.angle += 0.9;
  world.ship.radius = 250;
  world.ship.omega = naturalOmega(250);
  world.ship.radialVel = 0;
  const atRespawn = orbitPoint(world.ship.angle, world.ship.radius);
  for (let i = world.asteroids.length - 1; i >= 0; i -= 1) {
    const rock = world.asteroids[i];
    const at = orbitPoint(rock.angle, rock.radius);
    const dx = at.x - atRespawn.x;
    const dy = at.y - atRespawn.y;
    if (dx * dx + dy * dy < 100 * 100) world.asteroids.splice(i, 1);
  }
  burst(world, at.x, at.y, '#ff5a4e', 14, 220);
  burst(world, at.x, at.y, '#f2f5ff', 8, 160);
  world.toast = {
    text: reason === 'void'
      ? 'PULLED INTO THE VOID'
      : world.lives === 1 ? 'HIT: 1 LIFE LEFT' : `HIT: ${world.lives} LIVES LEFT`,
    until: world.time + 1.6,
  };
  return EVENT_HIT;
}

function hitAsteroid(world) {
  world.ship.radialVel += 260;
  return loseLife(world, 'asteroid');
}

export function resetVoidWorld(world) {
  world.time = 0;
  world.score = 0;
  world.lives = LIVES;
  world.wave = 1;
  world.motesCollected = 0;
  world.streak = 0;
  world.combo = 1;
  world.comboTimer = 0;
  world.ship.angle = -Math.PI / 2;
  world.ship.radius = 230;
  world.ship.omega = naturalOmega(230);
  world.ship.radialVel = 0;
  world.ship.invulnerable = 0;
  world.motes = [];
  world.asteroids = [];
  world.particles = [];
  world.popups = [];
  world.trail = [];
  world.shake = 0;
  world.flash = 0;
  world.toast = null;
  world.banner = null;
  world.deathReason = null;
  world.over = false;
  world.respawnTimer = 0;
  world.nearVoid = false;
  spawnMoteRing(world, 5);
  spawnMoteRing(world, 4);
  spawnMoteRing(world, 5);
  buildAsteroidBelt(world);
}

/**
 * Let the aftermath settle on the game-over screen: the hit flash fades and the sparks
 * drift, so the screen stays alive after the ship is gone. The world itself does not move.
 */
export function settleWorld(world, dt) {
  if (world.flash > 0) world.flash = Math.max(0, world.flash - dt * 1.8);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 2.2);
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
}

/**
 * Advance the world one fixed step. `control` is { radial: -1|0|1, tangential: -1|0|1 }.
 * In demo mode (the title screen's attract loop) the ship cannot die: hits are ignored and
 * the horizon bounces it back out. Returns EVENT_* flags.
 */
export function stepVoid(world, dt, control, demo) {
  if (world.over) return 0;
  world.time += dt;
  const ship = world.ship;
  let events = 0;

  // Orbit: gravity in, fling out, pilot thrust on top of both.
  const pull = VOID.mu / (ship.radius * ship.radius);
  const fling = ship.omega * ship.omega * ship.radius;
  let accel = fling - pull + control.radial * SHIP.radialThrust;
  if (ship.radius > ORBIT.max) accel -= ORBIT.windPush;
  ship.radialVel += accel * dt;
  ship.radialVel *= 1 - 0.25 * dt;
  ship.radius += ship.radialVel * dt;
  ship.omega += control.tangential * SHIP.tangentialAccel * dt;
  ship.omega += (naturalOmega(ship.radius) - ship.omega) * SHIP.omegaSettle * dt;
  ship.angle += ship.omega * dt;
  if (ship.invulnerable > 0) ship.invulnerable -= dt;

  // The Void claims ships that drift inside its horizon: a lost life, and a fresh ship
  // at a safe orbit (unless that was the last life).
  world.nearVoid = ship.radius < VOID.horizonRadius + 48;
  if (ship.radius < VOID.horizonRadius) {
    if (demo) {
      ship.radius = VOID.horizonRadius + 4;
      ship.radialVel = Math.abs(ship.radialVel) + 120;
    } else {
      return loseLife(world, 'void');
    }
  }
  if (ship.radius > ORBIT.max + 24) {
    ship.radius = ORBIT.max + 24;
    ship.radialVel = Math.min(ship.radialVel, 0);
  }

  // Motes: drift with their ring, get collected, respawn in clusters.
  const shipAt = orbitPoint(ship.angle, ship.radius);
  for (let i = world.motes.length - 1; i >= 0; i -= 1) {
    const mote = world.motes[i];
    mote.pulse += dt * 3;
    const at = orbitPoint(mote.angle, mote.radius);
    const dx = at.x - shipAt.x;
    const dy = at.y - shipAt.y;
    if (dx * dx + dy * dy < MOTE.pickupRadius * MOTE.pickupRadius) {
      events |= collectMote(world, i);
    }
  }
  world.respawnTimer -= dt;
  if (world.respawnTimer <= 0) {
    world.respawnTimer = MOTE.respawnSeconds;
    if (world.motes.length < MOTE.targetCount) spawnMoteRing(world, 3 + Math.floor(world.random() * 3));
  }

  // Asteroids orbit on their own rings; a hit costs a life (unless shielded or demoing).
  for (let i = 0; i < world.asteroids.length; i += 1) {
    const rock = world.asteroids[i];
    rock.angle += rock.omega * dt;
    rock.rotation += rock.spin * dt;
    if (demo || ship.invulnerable > 0) continue;
    const at = orbitPoint(rock.angle, rock.radius);
    const dx = at.x - shipAt.x;
    const dy = at.y - shipAt.y;
    // A forgiving hitbox: the rock's drawn edge is ragged, so the lethal radius is
    // smaller than the drawn one and a near miss reads as a near miss.
    const hit = rock.size * 0.8 + SHIP.radius - 4;
    if (dx * dx + dy * dy < hit * hit) {
      events |= hitAsteroid(world);
      break;
    }
  }

  // Combo fades when the pilot stops collecting.
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) {
      world.streak = 0;
      world.combo = 1;
    }
  }

  // Engine trail and sparks fade out.
  world.trail.unshift({ x: shipAt.x, y: shipAt.y, life: 0.35 });
  if (world.trail.length > 26) world.trail.pop();
  for (let i = world.trail.length - 1; i >= 0; i -= 1) {
    world.trail[i].life -= dt;
    if (world.trail[i].life <= 0) world.trail.splice(i, 1);
  }
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.popups.length - 1; i >= 0; i -= 1) {
    const p = world.popups[i];
    p.y -= 34 * dt;
    if (world.time > p.until) world.popups.splice(i, 1);
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 2.2);
  if (world.flash > 0) world.flash = Math.max(0, world.flash - dt * 1.8);
  if (world.toast !== null && world.time > world.toast.until) world.toast = null;
  if (world.banner !== null && world.time > world.banner.until) world.banner = null;

  return events;
}
