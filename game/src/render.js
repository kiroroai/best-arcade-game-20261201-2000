// The renderer: one canvas, one logical 1280x720 field scaled to the window. It paints the
// world only: the nebula and stars, the orbit rings, the Void, the dust, the rocks, the
// skiff and its trail, the sparks and the score popups. Everything the player reads (HUD,
// toasts, panels) lives in screens.js. No image assets: every sprite is drawn from shapes.

import { CENTRE, FIELD, FONT, PALETTE, VOID } from './config.js';
import { createRandom, range } from './random.js';
import { orbitPoint } from './world.js';
import { drawScreenOverlay, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './screens.js';

export { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE };

function makeStars() {
  const random = createRandom(1337);
  const stars = [];
  for (let i = 0; i < 150; i += 1) {
    stars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      r: range(random, 0.6, 2.1),
      phase: random() * Math.PI * 2,
      warm: random() < 0.18,
    });
  }
  return stars;
}

function makeNebulae() {
  // A few very dim clouds, fixed by seed, so the corners of the field are not flat black.
  const random = createRandom(4242);
  const colors = ['rgba(24, 32, 72, 0.55)', 'rgba(38, 26, 72, 0.5)', 'rgba(20, 44, 66, 0.45)', 'rgba(52, 30, 60, 0.4)'];
  return colors.map((color) => ({
    x: 120 + random() * (FIELD.width - 240),
    y: 90 + random() * (FIELD.height - 180),
    r: 180 + random() * 140,
    color,
  }));
}

function drawShip(ctx, x, y, angle, flame, blink, time) {
  if (blink) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + Math.PI / 2);
  if (flame) {
    ctx.fillStyle = PALETTE.amber;
    ctx.beginPath();
    ctx.moveTo(-7, 18);
    ctx.lineTo(0, 36 + 6 * Math.sin(time * 40));
    ctx.lineTo(7, 18);
    ctx.closePath();
    ctx.fill();
  }
  // A big hull with an amber outline and a soft glow: the ship must read at a glance
  // against white stars and the dark field, even shrunk to a thumbnail.
  ctx.shadowColor = PALETTE.amber;
  ctx.shadowBlur = 14;
  ctx.fillStyle = PALETTE.ship;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(16, 18);
  ctx.lineTo(0, 9);
  ctx.lineTo(-16, 18);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.arc(0, -2, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const stars = makeStars();
  const nebulae = makeNebulae();

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = FIELD.width * dpr;
    canvas.height = FIELD.height * dpr;
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
    canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function drawBackground(time) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.spaceTop);
    g.addColorStop(1, PALETTE.spaceBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const n of nebulae) {
      const rg = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      rg.addColorStop(0, n.color);
      rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
    for (const s of stars) {
      const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + s.phase);
      ctx.globalAlpha = tw;
      ctx.fillStyle = s.warm ? PALETTE.gold : PALETTE.text;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawOrbitGuides() {
    ctx.strokeStyle = 'rgba(238, 241, 245, 0.11)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 10]);
    for (const r of [140, 190, 260, 320]) {
      ctx.beginPath();
      ctx.arc(CENTRE.x, CENTRE.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  function drawVoid(time) {
    // Accretion ring: two amber arcs circling the black hole.
    ctx.save();
    ctx.shadowColor = PALETTE.amber;
    ctx.shadowBlur = 26;
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    const spin = time * 0.55;
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, 92, spin, spin + Math.PI * 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, 92, spin + Math.PI, spin + Math.PI * 1.75);
    ctx.stroke();
    ctx.restore();
    // The horizon line: a faint dashed ring that marks where ships are lost.
    ctx.strokeStyle = 'rgba(255, 90, 78, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, VOID.horizonRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // The black hole itself.
    ctx.fillStyle = PALETTE.voidBlack;
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, VOID.blackRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.amberDim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, VOID.blackRadius, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawMotes(world) {
    for (const mote of world.motes) {
      const at = orbitPoint(mote.angle, mote.radius);
      const pulse = 1 + 0.18 * Math.sin(mote.pulse);
      const inner = mote.radius < 190;
      const size = (inner ? 12 : 9) * pulse;
      ctx.save();
      ctx.translate(at.x, at.y);
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = PALETTE.amber;
      ctx.beginPath();
      ctx.arc(0, 0, size * 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.95;
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = inner ? PALETTE.moteHot : PALETTE.motePale;
      ctx.fillRect(-size / 2, -size / 2, size, size);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawAsteroids(world) {
    for (const rock of world.asteroids) {
      const at = orbitPoint(rock.angle, rock.radius);
      ctx.save();
      ctx.translate(at.x, at.y);
      ctx.rotate(rock.rotation);
      ctx.beginPath();
      for (let v = 0; v < rock.vertices.length; v += 1) {
        const a = (v / rock.vertices.length) * Math.PI * 2;
        const r = rock.size * rock.vertices[v];
        if (v === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      // Warm taupe fill and a thick ember rim: the threat must be the first thing the
      // eye finds, not the darkest shape on the field.
      ctx.fillStyle = PALETTE.rock;
      ctx.fill();
      ctx.strokeStyle = PALETTE.ember;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = PALETTE.rockCrater;
      ctx.beginPath();
      ctx.arc(-rock.size * 0.25, -rock.size * 0.2, rock.size * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawTrailAndShip(world, control) {
    for (const dot of world.trail) {
      ctx.globalAlpha = Math.max(0, dot.life / 0.35) * 0.55;
      ctx.fillStyle = PALETTE.trail;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const ship = world.ship;
    const at = orbitPoint(ship.angle, ship.radius);
    const heading = ship.angle + Math.PI / 2;
    const blink = ship.invulnerable > 0 && Math.floor(world.time * 12) % 2 === 0;
    const flame = control.radial !== 0 || control.tangential !== 0;
    drawShip(ctx, at.x, at.y, heading, flame, blink, world.time);
  }

  function drawParticles(world) {
    for (const p of world.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPopups(world) {
    ctx.textAlign = 'center';
    ctx.font = '800 18px ' + FONT;
    for (const p of world.popups) {
      const left = Math.max(0, p.until - world.time);
      ctx.globalAlpha = Math.min(1, left / 0.9);
      ctx.fillStyle = PALETTE.amber;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }

  function draw(world, screen, best, control) {
    ctx.save();
    if (world.shake > 0) {
      const s = world.shake * 7;
      ctx.translate(Math.sin(world.time * 47) * s, Math.cos(world.time * 39) * s);
    }
    drawBackground(world.time);
    drawOrbitGuides();
    drawVoid(world.time);
    drawMotes(world);
    drawAsteroids(world);
    drawTrailAndShip(world, control);
    drawParticles(world);
    drawPopups(world);
    if (world.flash > 0) {
      ctx.fillStyle = `rgba(255, 60, 40, ${world.flash * 0.22})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    ctx.restore();
    drawScreenOverlay(ctx, world, screen, best);
  }

  return { draw, resize };
}
