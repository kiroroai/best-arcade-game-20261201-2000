// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The
// game moves between four screens: title, play, paused and game over. The title runs the same
// world as an attract loop, so the Void is alive behind the name.
//
// ?seed=N fixes the orbit pattern. ?shot=start|play|danger|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createVoidWorld, angleDiff, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_WAVE, resetVoidWorld, settleWorld, stepVoid } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { autopilot, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createVoidWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

/** Steer from the pointer: hold the mouse and the skiff thrusts toward that orbit, speeding
 * up when the pointer is ahead of the ship around the ring and braking when it is behind. */
function pointerControl(input) {
  const at = input.pointerPosition();
  if (at === null) return null;
  const rect = canvas.getBoundingClientRect();
  const scaleX = 1280 / rect.width;
  const scaleY = 720 / rect.height;
  const x = (at.x - rect.left) * scaleX;
  const y = (at.y - rect.top) * scaleY;
  const dx = x - 640;
  const dy = y - 360;
  const r = Math.hypot(dx, dy);
  const dr = r - world.ship.radius;
  const ahead = angleDiff(world.ship.angle, Math.atan2(dy, dx));
  return {
    radial: dr > 14 ? 1 : dr < -14 ? -1 : 0,
    tangential: ahead > 0.12 ? 1 : ahead < -0.12 ? -1 : 0,
  };
}

function runShot(name) {
  const scene = stageShot(name, world);
  // A read-only handle for the screenshot driver: which screen the scene landed on,
  // and the world's score, wave and lives, so a staged frame can be checked by number.
  window.__shotScene = { screen: scene.screen, best: scene.best, wave: world.wave, lives: world.lives, over: world.over };
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best, { radial: 0, tangential: 0 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and hits.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    resetVoidWorld(world);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. 3 lives. Steer in and out to grab dust, stay out of the Void.');
  }

  function endGame() {
    audio.gameOver();
    screen = SCREEN_OVER;
    if (world.score > best) {
      best = world.score;
      saveBest(best);
    }
    announce(`Game over. Score ${world.score}. Best ${best}.`);
  }

  function readControl() {
    const pointer = pointerControl(input);
    if (pointer !== null) return pointer;
    return { radial: input.radial(), tangential: input.tangential() };
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMuted();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.unlock();
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function stepTitle() {
    // Attract mode: the world plays itself behind the title, and cannot die.
    stepVoid(world, STEP, autopilot(world, 0.7, 0.5), true);
  }

  function stepPlay(control) {
    const events = stepVoid(world, STEP, control, false);
    if (events & EVENT_PICKUP) audio.pickup(world.combo);
    if (events & EVENT_WAVE) audio.wave();
    if (events & EVENT_HIT) {
      audio.hit();
      announce(world.lives === 1 ? 'Hit. 1 life left.' : `Hit. ${world.lives} lives left.`);
    }
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      while (accumulator >= STEP) {
        stepTitle();
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PLAY) {
      const control = readControl();
      while (accumulator >= STEP) {
        stepPlay(control);
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else if (screen === SCREEN_OVER) {
      while (accumulator >= STEP) {
        settleWorld(world, STEP);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, best, screen === SCREEN_PLAY ? readControl() : { radial: 0, tangential: 0 });
  }

  // Leaving the tab pauses a running game rather than letting rocks fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  resetVoidWorld(world);
  announce('Void Anchor. Press Space or click to fly.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
