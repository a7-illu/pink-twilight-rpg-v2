import { gameState } from '../game/gameState.js';
import { showWinScreen } from '../game/crafting.js';
import { TEST }              from '../systems/leveltest.js';

function random(min, max) {
  return Math.random() * (max - min) + min;
}

export function spawnAscendParticle(x, y, options = {}) {

  const leak = options.leak ?? true;

  gameState.ascendParticles.push({

    x,
    y,
    spawnY: y,
    relativeToOrb: options.relativeToOrb ?? false,

    vx: leak
  ? (
      Math.random() < 0.24
        ? random(-2.2, 1.8)
        : random(-0.14, 0.14)
    )
  : random(-5.4, 5.4),

vy: leak
  ? (
      Math.random() < 0.15
        ? random(-1.2, -0.6)
        : random(0.2, 1.5)
    )
  : random(-2.0, 9.0),


    radius: leak
  ? random(7.0, 16.0)
  : random(2.0, 6.0),

shrinkRate: leak
  ? random(0.12, 0.28)
  : 0,

    alpha: 1.0,

    alphaDecay: leak
  ? random(0.002, 0.006)
  : random(0.01, 0.03),

    driftSeed: Math.random() * 1000,
age: 0,
  });
}

export function tickAscendCinematic() {
  gameState.ascendPoolParticles ??= [];
  gameState.ascendPoolStarted   ??= false;
  gameState.ascendPoolAge       ??= 0;
  if (
  gameState.ascendPhase === 0 &&
  gameState.ascendParticles.length === 0
) return;
  for (let i = gameState.ascendParticles.length - 1; i >= 0; i--) {

  const p = gameState.ascendParticles[i];
  p.age++;
  const gravityStrength =
  Math.max(0, p.age - 18) * 0.003;

p.vy += gravityStrength;

// inward pull toward tear center
if (p.vy > 0) {
  p.vx += (-p.x) * 0.0025;
}

  p.x +=
  p.vx +
  Math.sin(Date.now() * 0.001 + p.driftSeed) * 0.008;

  p.y +=
  p.vy +
  Math.cos(Date.now() * 0.0015 + p.driftSeed) * 0.01;

  p.radius -= p.shrinkRate;
  p.alpha -= p.alphaDecay;

  const maxTailLength = 150;

if (
  p.alpha <= 0 ||
  p.radius <= 0 ||
  (p.y - p.spawnY) > maxTailLength
) {
  gameState.ascendParticles.splice(i, 1);
}
}
  gameState.ascendTimer++;
  if (
  gameState.ascendPhase === 1 ||
  gameState.ascendPhase === 2
) {

  const orbX = gameState.redOrbScreenX;
  const orbY = gameState.redOrbScreenY;

  if (orbX !== undefined && orbY !== undefined) {

    for (let i = 0; i < 5; i++) {

      const angle =
  Math.random() * Math.PI * 2;

const downwardness =
  Math.max(0, Math.sin(angle));

const tearStretch =
  Math.pow(downwardness, 0.2) * 28;

const dist =
  Math.pow(Math.random(), 0.38) *
  (10 + tearStretch);

const localX =
  Math.cos(angle) * dist * 0.42;

const localY =
  Math.sin(angle) * dist;

spawnAscendParticle(
  localX,
  localY,
  {
    leak: true,
    relativeToOrb: true,
  }
);

    }
  }
}
  const durations = [0, 120, 60, 180, 120, 180, 180];
  if (gameState.ascendTimer >= durations[gameState.ascendPhase]) {
    gameState.ascendTimer = 0;
    if (!(TEST.enabled && TEST.debugMagicCircle)) {
      gameState.ascendPhase++;
    }
    if (gameState.ascendPhase === 3 && gameState.ascendTimer % 3 === 0) {
    }
    if (gameState.ascendPhase > 6) showWinScreen();
  }
}


const POOL_STEP = 1000 / 60;   // bigger = slower puddle
let lastPoolTime = 0;

export function tickAscendPool(cx, cy, tilt, radius) {
  const pool = gameState.ascendPoolParticles ??= [];

  // wait until it's time for the next puddle step
  const now = performance.now();
  if (now - lastPoolTime < POOL_STEP - 1) return;
  lastPoolTime = now;

  // Start when first tear particle hits the bottom
  if (!gameState.ascendPoolStarted) {
    const maxTailLength = 170;
    const triggered = gameState.ascendParticles.some(
      p => (p.y - p.spawnY) > maxTailLength * 0.85
    );
    if (!triggered) return;
    gameState.ascendPoolStarted = true;
  }

  // Spawn
  if (gameState.ascendPhase < 3) {
  gameState.ascendPoolAge = (gameState.ascendPoolAge ?? 0) + 1;
  const mature = Math.min(1, gameState.ascendPoolAge / 240);

  const SPAWN = Math.random() < mature * 0.8 ? 1 : 0;
  const originAngle = Math.PI + 0.23;

  const blobCx = cx + Math.cos(originAngle) * radius + (cx - (cx + Math.cos(originAngle) * radius)) * mature;
  const blobCy = cy + Math.sin(originAngle) * radius * tilt + (cy - (cy + Math.sin(originAngle) * radius * tilt)) * mature;
  const blobRx = radius * mature;
  const blobRy = radius * tilt * mature;

  for (let i = 0; i < SPAWN; i++) {
    const spawnX = cx + Math.cos(originAngle) * radius;
    const spawnY = cy + Math.sin(originAngle) * radius * tilt;

    const targetAngle = Math.random() * Math.PI * 2;
    const targetDist  = Math.pow(Math.random(), 0.5);
    const targetX = blobCx + Math.cos(targetAngle) * blobRx * targetDist;
    const targetY = blobCy + Math.sin(targetAngle) * blobRy * targetDist;

    pool.push({
      x: spawnX,
      y: spawnY,
      vx: 0,
      vy: 0,
      radius:      1 + Math.random() * 4.0,
      peakRadius:  3 + Math.random() * mature * 5,
      alpha:       0.0,
      alphaTarget: 0.8 + Math.random() * 0.2,
      life:        0,
      maxLife:     220 + Math.random() * 220,
      targetX,
      targetY,
      bounceSeed:  Math.random() * Math.PI * 2,
    });
  }
}

  // Tick + draw happens in the render — just update here
   for (let i = pool.length - 1; i >= 0; i--) {
    const p = pool[i];
    p.life++;
    const t = p.life / p.maxLife;

    const arrived = t > 0.25;

    if (t < 0.3) {
  // flow from origin toward target
  p.x += (p.targetX - p.x) * 0.08;
  p.y += (p.targetY - p.y) * 0.08;
} else {
  // bob at target
  p.x = p.targetX + Math.sin(p.life * 0.3 + p.bounceSeed) * 1.5;
  p.y = p.targetY + Math.sin(p.life * 0.2 + p.bounceSeed + 1) * 1.0;
}

    // radius grow/shrink
    p.radius = t < 0.3
      ? p.radius + (p.peakRadius - p.radius) * 0.15
      : t > 0.6
        ? p.peakRadius * (1 - (t - 0.6) / 0.4)
        : p.peakRadius;

    p.alpha = t < 0.2
      ? p.alphaTarget * (t / 0.2)
      : t > 0.7
        ? p.alphaTarget * (1 - (t - 0.7) / 0.3)
        : p.alphaTarget;

    if (p.life >= p.maxLife) pool.splice(i, 1);
  }
}