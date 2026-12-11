import type { PlayerState, Rect } from './types';
import { PHYSICS } from './constants';

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function playerRect(p: PlayerState): Rect {
  return { x: p.x + 6, y: p.y + 4, w: p.w - 12, h: p.h - 6 };
}

export function resolvePlatformCollisions(
  player: PlayerState,
  prevY: number,
  platforms: Rect[],
): PlayerState {
  let { x, y, vx, vy, onGround } = player;
  onGround = false;

  for (const plat of platforms) {
    const pr = { x, y, w: player.w, h: player.h };
    if (!rectsOverlap(pr, plat)) continue;

    const prevBottom = prevY + player.h;
    const landedFromAbove = prevBottom <= plat.y + 6 && vy >= 0;

    if (landedFromAbove) {
      y = plat.y - player.h;
      vy = 0;
      onGround = true;
      continue;
    }

    const overlapLeft = x + player.w - plat.x;
    const overlapRight = plat.x + plat.w - x;
    const overlapTop = y + player.h - plat.y;
    const overlapBottom = plat.y + plat.h - y;
    const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);

    if (minOverlap === overlapTop && vy >= 0) {
      y = plat.y - player.h;
      vy = 0;
      onGround = true;
    } else if (minOverlap === overlapBottom && vy < 0) {
      y = plat.y + plat.h;
      vy = 0;
    } else if (minOverlap === overlapLeft) {
      x = plat.x - player.w;
      vx = 0;
    } else if (minOverlap === overlapRight) {
      x = plat.x + plat.w;
      vx = 0;
    }
  }

  return { ...player, x, y, vx, vy, onGround };
}

export function stepPlayer(
  player: PlayerState,
  input: { left: boolean; right: boolean; jumpHeld: boolean; jumpPressed: boolean },
  platforms: Rect[],
  worldW: number,
  modifiers?: { gravityScale?: number; wind?: number; screenWrap?: boolean },
): PlayerState {
  let {
    x, y, vx, vy, onGround, facing, coyote, jumpBuf, invuln, squashX, squashY,
  } = player;
  const prevY = y;
  const wasInAir = !onGround;

  if (input.left) facing = -1;
  if (input.right) facing = 1;

  const accel = onGround ? PHYSICS.moveAccel : PHYSICS.airAccel;
  if (input.left) vx -= accel;
  if (input.right) vx += accel;
  if (!input.left && !input.right) {
    vx *= onGround ? PHYSICS.friction : 0.88;
    if (onGround && Math.abs(vx) < 0.45) vx = 0;
  }

  // Viento horizontal (ej. tormenta tropical)
  if (modifiers?.wind) {
    vx += modifiers.wind;
  }

  if (Math.abs(vx) < 0.08) vx = 0;
  vx = Math.max(-PHYSICS.maxSpeedX, Math.min(PHYSICS.maxSpeedX, vx));

  if (onGround) {
    coyote = PHYSICS.coyoteFrames;
  } else if (coyote > 0) {
    coyote -= 1;
  }

  if (input.jumpPressed) jumpBuf = PHYSICS.jumpBufferFrames;
  else if (jumpBuf > 0) jumpBuf -= 1;

  const canJump = onGround || coyote > 0;
  if (jumpBuf > 0 && canJump) {
    const jumpPower = PHYSICS.jumpVelocity * Math.sqrt(modifiers?.gravityScale ?? 1.0);
    vy = jumpPower;
    onGround = false;
    coyote = 0;
    jumpBuf = 0;
    squashX = 0.8;
    squashY = 1.25;
  }

  if (!input.jumpHeld && vy < -3) {
    vy *= PHYSICS.jumpCut;
  }

  const grav = PHYSICS.gravity * (modifiers?.gravityScale ?? 1.0);
  vy += grav;
  vy = Math.min(vy, PHYSICS.terminalVy);

  x += vx;
  y += vy;

  if (modifiers?.screenWrap) {
    if (x < -player.w + 4) {
      x = worldW - 4;
    } else if (x > worldW) {
      x = -player.w + 8;
    }
  } else {
    x = Math.max(-8, Math.min(worldW - player.w + 8, x));
  }

  if (invuln > 0) invuln -= 1;

  let next = resolvePlatformCollisions(
    { ...player, x, y, vx, vy, onGround, facing, coyote, jumpBuf, invuln, squashX, squashY },
    prevY,
    platforms,
  );

  // Squash al aterrizar
  if (wasInAir && next.onGround) {
    next.squashX = 1.28;
    next.squashY = 0.74;
  }

  next.squashX += (1.0 - next.squashX) * 0.18;
  next.squashY += (1.0 - next.squashY) * 0.18;

  return next;
}
