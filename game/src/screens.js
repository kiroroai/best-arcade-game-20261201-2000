// The screens: everything drawn as text over the world. The HUD every live screen needs
// (score at the top, lives in a corner, the wave number), the toasts and banners, and the
// title, pause and game-over panels. The world itself is painted by render.js; this file
// owns only what the player reads.

import { CENTRE, COMBO, FIELD, FONT, LIVES, PALETTE } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

function drawLivesIcon(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = PALETTE.ship;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(8, 8);
  ctx.lineTo(0, 4);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHud(ctx, world) {
  // Score, top centre. Lives, top left as ship icons. Wave, top right.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 13px ' + FONT;
  ctx.fillText('SCORE', CENTRE.x, 30);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 34px ' + FONT;
  ctx.fillText(String(world.score).padStart(6, '0'), CENTRE.x, 64);
  if (world.combo > 1) {
    ctx.fillStyle = PALETTE.amber;
    ctx.font = '800 16px ' + FONT;
    ctx.fillText(`COMBO x${world.combo}`, CENTRE.x, 88);
    // The combo's remaining time, as a bar: it drains, so the player can see the chain
    // is about to break and hurry for the next mote.
    const frac = Math.max(0, world.comboTimer / COMBO.windowSeconds);
    ctx.fillStyle = 'rgba(238, 241, 245, 0.18)';
    ctx.fillRect(CENTRE.x - 45, 96, 90, 5);
    ctx.fillStyle = PALETTE.amber;
    ctx.fillRect(CENTRE.x - 45, 96, 90 * frac, 5);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 13px ' + FONT;
  ctx.fillText('LIVES', 28, 30);
  for (let i = 0; i < LIVES; i += 1) {
    if (i < world.lives) drawLivesIcon(ctx, 40 + i * 28, 54);
    else {
      ctx.strokeStyle = PALETTE.muted;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(40 + i * 28, 54, 9, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 13px ' + FONT;
  ctx.fillText('WAVE', FIELD.width - 28, 30);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 34px ' + FONT;
  ctx.fillText(String(world.wave), FIELD.width - 28, 64);
  ctx.textAlign = 'center';
}

function drawNotice(ctx, world) {
  // A death toast names its reason once; on the game-over screen the panel below says
  // it again, so the toast stays out of that screen.
  if (world.toast !== null && !world.over) {
    const left = Math.max(0, world.toast.until - world.time);
    ctx.globalAlpha = Math.min(1, left);
    ctx.fillStyle = PALETTE.danger;
    ctx.font = '800 22px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(world.toast.text, CENTRE.x, 132);
    ctx.globalAlpha = 1;
  }
  if (world.banner !== null) {
    const left = Math.max(0, world.banner.until - world.time);
    ctx.globalAlpha = Math.min(1, left);
    ctx.fillStyle = PALETTE.amber;
    ctx.font = '800 26px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(world.banner.text, CENTRE.x, 168);
    ctx.globalAlpha = 1;
  }
  if (world.nearVoid && !world.over) {
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(world.time * 6);
    ctx.fillStyle = PALETTE.danger;
    ctx.font = '800 18px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('TOO CLOSE: PULL OUT', CENTRE.x, FIELD.height - 52);
    ctx.globalAlpha = 1;
  }
}

function drawPanel(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(2, 3, 10, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const panelW = 640;
  const panelH = 150 + lines.length * 34;
  const x = (FIELD.width - panelW) / 2;
  const y = (FIELD.height - panelH) / 2;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, panelW, panelH);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, panelW, panelH);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '800 44px ' + FONT;
  ctx.fillText(title, CENTRE.x, y + 72);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '400 18px ' + FONT;
  lines.forEach((line, i) => {
    ctx.fillText(line, CENTRE.x, y + 118 + i * 34);
  });
}

function drawTitle(ctx, world, best) {
  ctx.fillStyle = 'rgba(2, 3, 10, 0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 84px ' + FONT;
  ctx.fillText('VOID', CENTRE.x, 250);
  ctx.fillStyle = PALETTE.amber;
  ctx.fillText('ANCHOR', CENTRE.x, 340);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '400 22px ' + FONT;
  ctx.fillText('Orbit the void. Grab the dust. Don\'t fall in.', CENTRE.x, 392);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '400 17px ' + FONT;
  ctx.fillText('Up: fly OUT, away from the void. Down: dive IN, toward it.', CENTRE.x, 440);
  ctx.fillText('Left / Right: speed up or slow the orbit. Mouse: steer by pointer.', CENTRE.x, 468);
  ctx.fillText('Inner dust pays 30, mid 20, outer 10. Chain pickups to raise the combo.', CENTRE.x, 496);
  ctx.fillText('P or Esc pauses. M mutes.', CENTRE.x, 524);
  const pulse = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '800 24px ' + FONT;
  ctx.fillText('PRESS SPACE OR CLICK TO FLY', CENTRE.x, 578);
  ctx.globalAlpha = 1;
  if (best > 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '400 17px ' + FONT;
    ctx.fillText(`BEST ${String(best).padStart(6, '0')}`, CENTRE.x, 614);
  }
}

function drawOver(ctx, world, best) {
  ctx.fillStyle = 'rgba(2, 3, 10, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.danger;
  ctx.font = '800 64px ' + FONT;
  ctx.fillText('GAME OVER', CENTRE.x, 250);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '800 24px ' + FONT;
  ctx.fillText(world.deathReason === 'void' ? 'PULLED INTO THE VOID' : 'SHATTERED BY ASTEROID', CENTRE.x, 300);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 15px ' + FONT;
  ctx.fillText('FINAL SCORE', CENTRE.x, 360);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 56px ' + FONT;
  ctx.fillText(String(world.score).padStart(6, '0'), CENTRE.x, 424);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '400 18px ' + FONT;
  ctx.fillText(`BEST ${String(best).padStart(6, '0')}   WAVE ${world.wave}`, CENTRE.x, 466);
  const pulse = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '800 22px ' + FONT;
  ctx.fillText('PRESS SPACE TO FLY AGAIN', CENTRE.x, 528);
  ctx.globalAlpha = 1;
}

/**
 * Everything text over the world for one screen. The HUD (score, lives, wave) shows only
 * while playing or paused: the title screen is the game's name, and the game-over panel
 * already carries the final score, so neither repeats it.
 */
export function drawScreenOverlay(ctx, world, screen, best) {
  if (screen === SCREEN_TITLE) {
    drawNotice(ctx, world);
    drawTitle(ctx, world, best);
  } else if (screen === SCREEN_PLAY) {
    drawHud(ctx, world);
    drawNotice(ctx, world);
  } else if (screen === SCREEN_PAUSED) {
    drawHud(ctx, world);
    drawNotice(ctx, world);
    drawPanel(ctx, 'PAUSED', ['P or Esc to resume. M to mute.'], PALETTE.text);
  } else if (screen === SCREEN_OVER) {
    drawOver(ctx, world, best);
  }
}
