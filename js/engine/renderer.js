// engine/renderer.js
import { FOV, MAP_SIZE, PLAYER_RADIUS, PLAYER_DEPTH, PLAYER_DEFAULT_Z, KYO_WORLD_SIZE, GOLD_TENTACLES, } from './constants.js';
import { player } from './player.js';
import { worldObjects, fireflies } from './world.js';
import { gameState } from '../game/gameState.js';
import { monsters } from '../systems/monsterAI.js';
import { LEVEL_SKILL_POOLS, SKILL_INFO } from './constants.js';
import { projectiles, ARROW_HIT_RADIUS_MULT, ARROW_CRIT_RADIUS_MULT } from '../systems/skills.js';
import { drawArrowProjectile, drawLightningEffect } from '../systems/skillEffects.js';
import { 
  getFlashFrameDimensions, 
  drawLightningFlashFloorExtended, 
  ensureLightningScaleCache,
  svgImageCache
} from '../systems/skillEffects.js';
import { flyingEssences } from '../systems/flyingEssences.js';
import { drawMagicCircle2, drawMagicCircleParticles,drawMagicCircle2Flood, drawAscendVortexFront, drawAscendVortexBack } from './drawMagicCircle2.js';
import {tickAscendPool} from './ascendCinematic.js'
import { currentCraftSet, craftableSkills, craftBlockedReason, getSkillDef } from '../game/gameState.js';
import { drawGameOverScene, kyoOffset, ghostView, drawGhostInWorld, spiritItems, drawSpirit, showMessage } from './gameOverScene.js';
import { drawKyoDroop } from './kyoDroop.js';


const VORTEX_STOP = 150;   // when the swirl stops making particles (0–180, smaller = sooner)

const skillIds = ['dash', 'heal', 'stealth', 'magnet', 'lightning'];

skillIds.forEach(id => {
  // Preload standard icon
  const imgNormal = new Image();
  imgNormal.src = `js/systems/skillsymbols/${id}.svg`;

  // Preload active icon so it's cached in GPU memory with zero layout lag
  const imgActive = new Image();
  imgActive.src = `js/systems/skillsymbols/${id}_active.svg`;
});
///___

const canvas = document.getElementById('gameCanvas');
let ctx = canvas.getContext('2d');

function drawMonsterOn(target, ...args) {
  const main = ctx;
  ctx = target;
  drawMonsterAt(...args);
  ctx = main;
}
const SHOW_HITBOXES = false;
const SHOW_ARROW_HIT_RADII = false;
const draw_groundnoise = false;
const showTree = true; // or true
const showCloudLayers = true;


const VIRT_W = 960;
const VIRT_H = 540;

const KYO_FOOT_Y = 12;
const kyoFocusPoint = { x: 0, y: 0 };
let lastKyoFocusY = 0;
let visualVelocityY = 0;
let currentJumpLerp = 0;

export { canvas, ctx };

export function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  // Turn off expensive smoothing filters to keep rendering lightning-fast
  ctx.imageSmoothingEnabled = false;
  ctx.mozImageSmoothingEnabled = false;
  ctx.webkitImageSmoothingEnabled = false;
  ctx.msImageSmoothingEnabled = false;
}
window.addEventListener('resize', resize);
resize();

const ZOOM_OUT     = 0.20;   // how much to zoom out at most (0.10 = 10%)
const NARROW_SHAPE = 1.1;    // width ÷ height: this narrow or less = unchanged
const SCREEN_SHAPE = 1.7;    // strongest zoom-out here
const WIDE_SHAPE   = 2.3;    // this wide or more = unchanged again
const ZOOM_IN    = 0.25;   // how much to zoom in on narrow windows (0.25 = 25%)
const TALL_SHAPE = 0.6;    // full zoom-in at this shape or narrower

export function getViewport() {
  const shape = canvas.width / canvas.height;
  let t = shape < SCREEN_SHAPE
    ? (shape - NARROW_SHAPE) / (SCREEN_SHAPE - NARROW_SHAPE)
    : (WIDE_SHAPE - shape) / (WIDE_SHAPE - SCREEN_SHAPE);
  t = Math.max(0, Math.min(1, t));
  t = t * t * (3 - 2 * t);                    // smooth transition while resizing

  let n = (NARROW_SHAPE - shape) / (NARROW_SHAPE - TALL_SHAPE);
n = Math.max(0, Math.min(1, n));
n = n * n * (3 - 2 * n);                      // smooth transition

const zoom = 1 - ZOOM_OUT * t + ZOOM_IN * n;
const scale = Math.min(canvas.width / VIRT_W, canvas.height / VIRT_H) * zoom;
  const offX = (canvas.width - VIRT_W * scale) / 2;
  const offY = (canvas.height - VIRT_H * scale) / 2;
  return { scale, offX, offY };
}



export function lerpColor(c1, c2, t) {
  const r1 = parseInt(c1.substring(1, 3), 16);
  const g1 = parseInt(c1.substring(3, 5), 16);
  const b1 = parseInt(c1.substring(5, 7), 16);
  const r2 = parseInt(c2.substring(1, 3), 16);
  const g2 = parseInt(c2.substring(3, 5), 16);
  const b2 = parseInt(c2.substring(5, 7), 16);
  return `rgb(${Math.round(r1 + (r2 - r1) * t)},${Math.round(g1 + (g2 - g1) * t)},${Math.round(b1 + (b2 - b1) * t)})`;
}

function applyFog(hex, factor) {
  if (factor <= 0) return hex;
  return lerpColor(hex, '#963C73', factor);
}

// Perspective logic for camera space projection
const fovFactor = VIRT_W / (2 * Math.tan(FOV / 2));

function projectToCameraSpace(x, y, z) {
  const camX = player.x - Math.cos(player.dir) * PLAYER_DEPTH;
  const camY = player.y - Math.sin(player.dir) * PLAYER_DEPTH;
  const cosDir = Math.cos(-player.dir);
  const sinDir = Math.sin(-player.dir);

  // Project to camera space
  const dx = x - camX;
  const dy = y - camY;
  const dz = z - PLAYER_DEFAULT_Z;

  const depth = dx * cosDir + dy * sinDir + dz * 0; // Simplified for 2D perspective
  const screenX = (dx * sinDir - dy * cosDir) * fovFactor / depth;
  const screenY = (dz * fovFactor) / depth;

  return { screenX, screenY, depth };
}


function seededRandom(seed) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

function drawCloudLayers(w, h, time, zoom = 1, offsetY = 0) {
  ctx.save();
  
  ctx.translate(w / 2, h / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-w / 2, -h / 2);
  ctx.translate(0, offsetY);

  const startX = -w * 1.5;
  const endX   =  w * 2.5;
  const below  =  h * 3;

  for (let i = 0; i < 3; i++) {
    const layerOffset      = i * 600;
    ctx.fillStyle          = `rgba(255, 126, 179, ${0.06 + i * 0.04})`;
    const yBase            = h / 2 - 70 - i * 45;

    ctx.beginPath();

    for (let x = startX - layerOffset; x <= endX + layerOffset; x += 240) {
      const bigWave          = Math.sin(x * 0.0006 + time * (0.02 + i * 0.01)) * 60;
      const erraticWave      = Math.cos(x * 0.005  - time * 0.05) * 25;
      const curve            = bigWave + erraticWave;
      const baseRadius       = 150 + i * 30;
      const uniqueSizeFactor = Math.sin(x * 0.017) * 65 + Math.cos(x * 0.043) * 30;
      const dynamicRadius    = Math.max(50, baseRadius + uniqueSizeFactor);
      const cy               = yBase + curve;
      const r                = dynamicRadius;

      ctx.lineTo(x - r, below);
      ctx.lineTo(x + r, below);
      ctx.arc(x, cy, r, 0, Math.PI, true);
    }

    ctx.fill();
  }

  ctx.restore();
}

function drawGroundNoise(w, h) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 209, 220, 0.04)';
  ctx.lineWidth = 1;
  const centerX = w / 2;
  const horizonY = h / 2;
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI - player.dir;
    ctx.beginPath();
    ctx.moveTo(centerX, horizonY);
    ctx.lineTo(centerX + Math.cos(ang) * w * 3, horizonY + Math.sin(ang) * h * 3);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCloudPuff(ox, oy, radius, seed, vw, fog, time) {
  const horizonPink = '#963C73';
  const pink = lerpColor('#f7a8c1', horizonPink, fog);
  const purple = lerpColor('#a387e0', horizonPink, fog);
  const blue = lerpColor('#4e7df0', horizonPink, fog);

  const grad = ctx.createLinearGradient(0, 0, vw, 0);
  grad.addColorStop(0, pink);
  grad.addColorStop(0.5, purple);
  grad.addColorStop(1, blue);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(ox, oy, radius, Math.PI, 0);
  ctx.fill();

  const showhighlights = true;
  const multiplehighlights = true;

  if (showhighlights) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(ox, oy, radius, Math.PI, 0);
    ctx.clip();

    const slowTime = time * 1;
    const highlightAlpha = 0.12 * (1 - fog);
    ctx.fillStyle = `rgba(255, 255, 255, ${highlightAlpha})`;

    if (multiplehighlights) {
      const highlightCount = 3;
      ctx.beginPath();
      for (let i = 0; i < highlightCount; i++) {
        const hSeed = seed + (i * 13.5);
        const hOffset = (seededRandom(hSeed) - 0.5) * (radius * 1.2);
        const hSway = Math.sin(slowTime + seed + i * 0.6) * (radius * 0.3);
        const hRadius = radius * (0.4 + seededRandom(hSeed + 1) * 0.2);
        ctx.arc(ox + hSway + hOffset, oy, hRadius, Math.PI, 0);
      }
      ctx.fill();
    } else {
      const hOffset = (seededRandom(seed) - 0.5) * (radius * 0.4);
      const hRadius = radius * 0.25;
      const highlightsway = Math.sin(slowTime + seed) * (radius * 0.5);
      ctx.beginPath();
      ctx.arc(ox + highlightsway + hOffset, oy - 2 * hRadius - hOffset, hRadius, Math.PI * 2, 0);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawSVGTree(x, y, h, palette, time, seed, fog) {
  const sway = Math.sin(time + seed) * (h / 40);

  const leafColor = applyFog(palette.main, fog);
  const trunkColor = applyFog(palette.trunk, fog);

  ctx.fillStyle = trunkColor;
  ctx.beginPath();
  const bW = Math.min(h / 18, 15);
  ctx.moveTo(x - bW, y);
  ctx.quadraticCurveTo(x, y - h / 2, x - h / 80, y - h * 0.8);
  ctx.lineTo(x + h / 80, y - h * 0.8);
  ctx.quadraticCurveTo(x + bW, y - h / 2, x + bW, y);
  ctx.fill();

  ctx.fillStyle = leafColor;
  const tx = x + sway;
  const ty = y - h * 0.85;

  ctx.beginPath(); ctx.ellipse(tx - h * 0.3, ty + h * 0.1, h * 0.4, h * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(tx + h * 0.3, ty + h * 0.1, h * 0.4, h * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(tx, ty - h * 0.15, h * 0.5, h * 0.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(tx, ty - h * 0.45, h * 0.25, h * 0.35, 0, 0, Math.PI * 2); ctx.fill();

  for (let i = 0; i < 5; i++) {
    const s = seed + (i * 13.7);
    const secondarySway = Math.sin(time - 0.5 + s * 0.5) * (h / 50);
    const ox = (seededRandom(s) - 0.5) * (h * 1.2);
    const oy = (seededRandom(s + 50) - 0.5) * (h * 0.8);
    const rC = h * (0.08 + seededRandom(s + 100) * 0.12);
    ctx.beginPath();
    ctx.ellipse(tx + ox + secondarySway, ty + oy, rC, rC, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}



// ── MAGIC CIRCLE BURN-UP (phase 6) ──────────────────────────────────────────
// The FLAT circle is snapshotted once and cut into irregular Voronoi shards of different sizes.
// Burning starts at a few hot spots and spreads outward unevenly: shards heat up (ember tint),
// crumble (shrink, tilt, rise a little, fade) and throw off embers + dust.
// Everything uses the SAME translate + scale(1, tilt) as drawMagicCircle2, so perspective matches.
const SHATTER_FRAMES        = 150;    // ticks the whole burn-up takes (phase 6 lasts 60 in ascendCinematic durations[6])
const SHATTER_EXTENT        = 1.0;   // circle art reaches past its radius (glow / text ring)
const SHATTER_SHARD_MIN     = 0.07;  // smallest shard size (x circle extent)
const SHATTER_SHARD_MAX     = 0.20;  // biggest shard size  (x circle extent)
const SHATTER_IGNITIONS     = 3;     // hot spots the burn spreads from
const SHATTER_BURN_LEN      = 0.35;  // how long ONE shard takes to burn (fraction of the whole burn)
const SHATTER_LIFT          = 0.05;  // how far shards float up while burning (x circle radius, screen space)
const SHATTER_SHRINK        = 0.8;   // how much shards shrink while burning
const SHATTER_SPIN          = 0.5;   // max tilt in radians while crumbling
const SHATTER_GLOW          = 0.85;  // ember tint strength on burning shards (0..1)
const SHATTER_EMBER_RGB     = '255, 190, 90';   // glowing shards + embers
const SHATTER_DUST_RGB      = '255, 150, 120';  // dust
const SHATTER_DUST_RISE     = 0.8;   // how far dust/embers drift up (x circle radius)
const shatterCanvas = document.createElement('canvas');
const shatterCtx = shatterCanvas.getContext('2d');
const shatterEmberCanvas = document.createElement('canvas');   // same art, tinted ember-orange
const shatterEmberCtx = shatterEmberCanvas.getContext('2d');
let shatterReady = false;
let shatterCells = null;
let shatterCellsExt = 0;

// 1 until the circle breaks (phase 6), then 1→0 over SHATTER_FRAMES, 0 afterwards.
// Used to fade out the vortex and the circle's particles.
function circleBreakFade() {
  const ap = gameState.ascendPhase;
  if (ap < 6) return 1;
  if (ap > 6) return 0;
  return Math.max(0, 1 - gameState.ascendTimer / SHATTER_FRAMES);
}

// keep points where nx*x + ny*y <= d
function clipHalfPlane(poly, nx, ny, d) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const da = nx * a[0] + ny * a[1] - d;
    const db = nx * b[0] + ny * b[1] - d;
    if (da <= 0) out.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

// Irregular shards of varying size: dart-throw sites with a random min-distance each,
// then cut every site's Voronoi cell by half-plane clipping. Built once per circle size.
function buildShatterCells(ext) {
  const TAU = Math.PI * 2;
  const R = ext * 1.35;            // sites live a bit outside the art so rim cells stay sane
  const B = R * 1.8;               // bounding square for the cells
  const sites = [];
  for (let n = 1; n < 8000 && sites.length < 420; n++) {
    const a = seededRandom(n * 12.9898) * TAU;
    const rr = Math.sqrt(seededRandom(n * 78.233 + 1)) * R;
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    const md = ext * (SHATTER_SHARD_MIN + (SHATTER_SHARD_MAX - SHATTER_SHARD_MIN) * seededRandom(n * 4.17 + 2));
    let ok = true;
    for (const q of sites) {
      if (Math.hypot(x - q.x, y - q.y) < (md + q.md) * 0.5) { ok = false; break; }
    }
    if (ok) sites.push({ x, y, md });
  }

  const ign = [];
  for (let i = 0; i < SHATTER_IGNITIONS; i++) {
    const a = seededRandom(i * 31.7 + 9) * TAU;
    const rr = ext * (0.15 + 0.7 * seededRandom(i * 17.3 + 4));
    ign.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }

  const cells = [];
  for (let i = 0; i < sites.length; i++) {
    const si = sites[i];
    if (Math.hypot(si.x, si.y) > ext * 1.1) continue;     // outside the art: nothing to draw

    const near = sites
      .map((q, j) => ({ j, d: Math.hypot(q.x - si.x, q.y - si.y) }))
      .filter(o => o.j !== i)
      .sort((u, v) => u.d - v.d);

    let poly = [[-B, -B], [B, -B], [B, B], [-B, B]];
    let maxR = Math.hypot(B, B) * 2;
    for (const o of near) {
      if (o.d > 2 * maxR) break;                           // too far to matter
      const q = sites[o.j];
      const nx = q.x - si.x, ny = q.y - si.y;
      const d = nx * (si.x + q.x) / 2 + ny * (si.y + q.y) / 2;
      poly = clipHalfPlane(poly, nx, ny, d);
      if (poly.length < 3) break;
      maxR = 0;
      for (const v of poly) maxR = Math.max(maxR, Math.hypot(v[0] - si.x, v[1] - si.y));
    }
    if (poly.length < 3) continue;

    let area = 0, mx = 0, my = 0, minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let k = 0; k < poly.length; k++) {
      const u = poly[k], w = poly[(k + 1) % poly.length];
      area += u[0] * w[1] - w[0] * u[1];
      mx += u[0]; my += u[1];
      minX = Math.min(minX, u[0]); maxX = Math.max(maxX, u[0]);
      minY = Math.min(minY, u[1]); maxY = Math.max(maxY, u[1]);
    }
    area = Math.abs(area) / 2;
    mx /= poly.length; my /= poly.length;

    // burn order: distance to the nearest hot spot, plus noise, so it spreads in uneven blotches
    let dMin = Infinity;
    for (const g of ign) dMin = Math.min(dMin, Math.hypot(mx - g[0], my - g[1]));
    const id = cells.length;
    const rnd1 = seededRandom(id * 7.13 + 1);
    const order = Math.min(1, Math.max(0, (dMin / (ext * 1.6)) * 0.75 + rnd1 * 0.25));

    cells.push({
      poly, mx, my, area, order, id, lt: 0,
      minX, minY, maxX, maxY,
      rnd1,
      rnd2: seededRandom(id * 3.71 + 2),
      rnd3: seededRandom(id * 5.17 + 3),
    });
  }
  return cells;
}

// build the shards ahead of time (~100 ms) so phase 6 doesn't hitch
function prepareMagicCircleShatter(radius) {
  const ext = radius * SHATTER_EXTENT;
  if (!shatterCells || Math.abs(ext - shatterCellsExt) > 0.5) {
    shatterCells = buildShatterCells(ext);
    shatterCellsExt = ext;
  }
}

function drawMagicCircleShatter(c, cx, cy, radius, tilt, t, paintCircle) {
  if (!isFinite(tilt) || tilt <= 0) tilt = 1;
  const ext = radius * SHATTER_EXTENT;
  const S = Math.ceil(ext * 2);
  const half = S / 2;
  if (shatterCanvas.width !== S || shatterCanvas.height !== S) {
    shatterCanvas.width = S;
    shatterCanvas.height = S;
    shatterEmberCanvas.width = S;
    shatterEmberCanvas.height = S;
    shatterReady = false;
  }
  if (!shatterCells || Math.abs(ext - shatterCellsExt) > 0.5) {
    shatterCells = buildShatterCells(ext);
    shatterCellsExt = ext;
  }
  if (!shatterReady) {                       // freeze the flat circle the moment phase 6 starts
    shatterCtx.setTransform(1, 0, 0, 1, 0, 0);
    shatterCtx.clearRect(0, 0, S, S);
    shatterCtx.globalCompositeOperation = 'source-over';
    shatterCtx.globalAlpha = 1;
    paintCircle(shatterCtx, half, half);     // painted with tilt = 1 (flat)

    // ember-tinted copy of the same art (keeps the art's exact shape, so glow never shows shard outlines)
    shatterEmberCtx.setTransform(1, 0, 0, 1, 0, 0);
    shatterEmberCtx.clearRect(0, 0, S, S);
    shatterEmberCtx.globalCompositeOperation = 'source-over';
    shatterEmberCtx.drawImage(shatterCanvas, 0, 0);
    shatterEmberCtx.globalCompositeOperation = 'source-in';
    shatterEmberCtx.fillStyle = `rgb(${SHATTER_EMBER_RGB})`;
    shatterEmberCtx.fillRect(0, 0, S, S);
    shatterEmberCtx.globalCompositeOperation = 'source-over';
    shatterReady = true;
  }

  const TAU = Math.PI * 2;
  const L = SHATTER_BURN_LEN;
  const clamp01 = (v) => Math.min(1, Math.max(0, v));

  const tracePoly = (poly) => {
    c.moveTo(poly[0][0], poly[0][1]);
    for (let k = 1; k < poly.length; k++) c.lineTo(poly[k][0], poly[k][1]);
    c.closePath();
  };

  const burning = [];
  const intact = [];
  for (const k of shatterCells) {
    const lt = clamp01((t - k.order * (1 - L)) / L);
    k.lt = lt;
    if (lt >= 1) continue;
    (lt === 0 ? intact : burning).push(k);
  }

  // pass 1: all not-yet-burning shards as ONE clip path, so there are no seams between them
  if (intact.length) {
    c.save();
    c.globalAlpha = 1;
    c.translate(cx, cy);
    c.scale(1, tilt);                        // same squish as drawMagicCircle2
    c.beginPath();
    for (const k of intact) tracePoly(k.poly);
    c.clip();
    c.drawImage(shatterCanvas, -half, -half);
    c.restore();
  }

  // pass 2: burning shards - heat up (ember tint), crumble, fade
  for (const k of burning) {
    const sx = Math.max(0, Math.floor(k.minX + half) - 1);
    const sy = Math.max(0, Math.floor(k.minY + half) - 1);
    const sw = Math.min(S - sx, Math.ceil(k.maxX - k.minX) + 3);
    const sh = Math.min(S - sy, Math.ceil(k.maxY - k.minY) + 3);
    if (sw <= 0 || sh <= 0) continue;

    const lt = k.lt;
    const fade = lt < 0.3 ? 1 : Math.pow(1 - (lt - 0.3) / 0.7, 1.4);          // holds, then crumbles away
    const glow = Math.sin(Math.PI * Math.min(1, lt / 0.85)) * SHATTER_GLOW;    // heats up, then cools
    const lift = radius * SHATTER_LIFT * (0.4 + k.rnd3) * lt;
    const rot = (k.rnd3 - 0.5) * 2 * SHATTER_SPIN * lt;
    const sc = 1 - SHATTER_SHRINK * lt;
    const drift = radius * 0.04 * lt;

    c.save();
    c.translate(cx, cy - lift);              // rise = screen space
    c.scale(1, tilt);                        // same squish as drawMagicCircle2
    c.translate(k.mx + (k.rnd1 - 0.5) * drift, k.my + (k.rnd2 - 0.5) * drift);
    c.rotate(rot);                           // crumble tilt, in flat space
    c.scale(sc, sc);
    c.translate(-k.mx, -k.my);
    c.beginPath();
    tracePoly(k.poly);
    c.clip();
    c.globalAlpha = fade;
    c.drawImage(shatterCanvas, sx, sy, sw, sh, -half + sx, -half + sy, sw, sh);
    c.globalAlpha = glow * Math.min(1, fade * 1.6);
    c.drawImage(shatterEmberCanvas, sx, sy, sw, sh, -half + sx, -half + sy, sw, sh);
    c.restore();
  }

  // pass 3: embers + dust lifting off burning shards (stateless: a function of the shard's burn progress)
  c.save();
  for (const k of shatterCells) {
    const lt = k.lt;
    if (lt <= 0 || lt >= 1) continue;
    const cap = Math.min(k.area, ext * ext * 0.04);
    const n = Math.max(1, Math.min(8, Math.round(cap / (ext * ext * 0.005))));
    const spread = Math.sqrt(cap) * 0.5;
    for (let m = 0; m < n; m++) {
      const q1 = seededRandom(k.id * 11.3 + m * 2.9 + 4);
      const q2 = seededRandom(k.id * 6.7 + m * 4.1 + 5);
      const q3 = seededRandom(k.id * 9.1 + m * 1.7 + 6);
      const q4 = seededRandom(k.id * 2.3 + m * 8.3 + 7);
      const mt = clamp01((lt - q4 * 0.4) / 0.6);          // each mote has its own start
      if (mt <= 0) continue;
      const isEmber = q3 < 0.35;
      const fx = k.mx + (q1 - 0.5) * 2 * spread;
      const fy = k.my + (q2 - 0.5) * 2 * spread;
      const rise = ext * SHATTER_DUST_RISE * (isEmber ? 1.3 : 0.7) * (0.4 + q3) * mt;
      const sway = Math.sin(mt * 7 + q1 * TAU) * radius * (isEmber ? 0.035 : 0.02);
      const x = cx + fx + sway;
      const y = cy + fy * tilt - rise;                     // ground position squished, rise in screen space
      let a = Math.sin(Math.PI * mt) * (isEmber ? 1.0 : 0.7);
      if (isEmber) a *= 0.65 + 0.35 * Math.sin(mt * 40 + q2 * TAU);   // ember flicker
      if (a <= 0.01) continue;
      const r = Math.max(0.7, radius * (isEmber ? 0.010 : 0.014) * (1 - 0.5 * mt) * (0.6 + q2));
      c.fillStyle = `rgb(${isEmber ? SHATTER_EMBER_RGB : SHATTER_DUST_RGB})`;
      c.globalAlpha = a * 0.25;                            // soft halo
      c.beginPath(); c.arc(x, y, r * 2.6, 0, TAU); c.fill();
      c.globalAlpha = a;                                   // core
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    }
  }
  c.restore();
}

//DRAWKYO
// Create a persistent hidden canvas for offscreen character rendering
const offscreenCanvas = document.createElement('canvas');
const offscreenCtx = offscreenCanvas.getContext('2d');
offscreenCtx.imageSmoothingEnabled = true;
offscreenCtx.mozImageSmoothingEnabled = true;
offscreenCtx.webkitImageSmoothingEnabled = true;
offscreenCtx.msImageSmoothingEnabled = true;

// Tuning values for Kyo's collapse (times in ms, angles in degrees).
const KYO_COLLAPSE = {
  // fall
  fallTime: 400, sinkDist: 14, sinkShare: 0.65, tipStart: 0.15, breath: 0.2,
  // robe / heap
  robeLeft: 24, heapH: 1, heapW: 1, hemSpill: 0,
  // cape
  capeMove: 0.7, irregularity: 1.5, capeLen: 26, capeEnd: 3, capeLift: 0,
  capeRot: 6, capeGustMs: 1050, capeRipple: 0.012,
  // hair
  swingAmp: 5, swingTipMul: 3, swingMs: 500, hairStraightMs: 1500, curlMs: 900,
  fallFlutter: 5, hairGustMs: 600, hairTipFlutter: 0.2, longStrandLen: 25, shortSpill: 4,
  // hat
  hatMove: 0.8, hatLeft: 18, hatTilt: 33, brimPush: 6,
  tipLeft: 24, tipDroop: 9, tipRot: 13, tipBrim: 3,
};

// The collapsed Kyo: sinks, tips over and settles into a heap with the hat on top.
// The collapsed Kyo: sinks, tips over and settles into a heap with the hat on top.
// Standing pose now carries the same idle motion as drawKyo (bob, robe sway, cape,
// hair and hat sway), fading out as he collapses -> forward AND reverse are seamless.
function drawKyoHeap(x, groundY, projScale) {
  const K = KYO_COLLAPSE;
  const now = performance.now();

    // --- timing ---------------------------------------------------------------
  // Dead: ms counts up from the death. Reviving: played backwards.
  const REVIVE_SPEED = 0.5;               // 0.5 = half speed
  const collapseEnd = K.capeGustMs;       // only used for getting up
  let ms;
  if (gameState.isReviving) {
    const played = (now - gameState.reviveStart) * REVIVE_SPEED;
    gameState._reviveProgress = Math.min(1, played / collapseEnd);
    if (played >= collapseEnd) { gameState.isReviving = false; ms = 0; }
    else ms = collapseEnd - played;
  } else {
    ms = now - gameState.deathStart;
  }

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const ease = (v) => { const c = clamp01(v); return c * c * (3 - 2 * c); };

  const t = clamp01(ms / K.fallTime);
  const sink = ease(t / K.sinkShare);                     // 0 -> 1 while sinking
  const p = ease((t - K.tipStart) / (1 - K.tipStart));    // 0 = standing, 1 = lying
  const drop = K.sinkDist * sink;
  const breath = Math.sin(now * 0.0015 * 0.8) * K.breath * p;
  // falling: hangs, then curls. Getting up: uncurls together with the rise
  const curl = gameState.isReviving ? p : ease((ms - K.hairStraightMs) / K.curlMs);

  // gusts during the fall
  const hairFlap = K.fallFlutter
    * Math.sin(Math.PI * clamp01(ms / K.hairGustMs))
    * (1 + 0.3 * Math.sin(ms * 0.03));
  const capeFlap = 5
    * Math.sin(Math.PI * clamp01(ms / K.capeGustMs))
    * (1 + 0.3 * Math.sin(ms * K.capeRipple));
  // hair swings left once; getting up, it waits for the head to move
  const swingTime = gameState.isReviving ? K.fallTime * 0.8 : K.swingMs;
  const swing = -K.swingAmp * Math.sin(Math.PI * clamp01(ms / swingTime));

  // standby-style cape flutter (wall clock, so it keeps moving once lying)
  const st = Date.now() * 0.004;
  const warp = st + K.irregularity * (Math.sin(st * 0.13) * 2.5 + Math.sin(st * 0.071 + 2) * 3);
  const gust = Math.max(0, 1 + 1.5 * (0.6 * Math.sin(st * 0.17) + 0.4 * Math.sin(st * 0.29 + 1)));

  // --- idle motion copied from drawKyo (standing, not walking) ---------------
  // "live" is 1 while standing and fades to 0 as he collapses.
  const live = 1 - p;
  const bobIdle    = Math.sin(st * 0.6) * 1.5 * live;           // whole body bob
  const w1         = Math.sin(st * 0.2) * 4 * live;             // robe hem sway
  const w2         = Math.sin(st * 0.6) * 4 * live;             // robe waist sway
  const w1c = -w1 / 3, w2c = -w2 / 3;
  const hairPointX = Math.sin(st * 0.6) * live;                 // hair sway
  const brimPointX = Math.sin(st * 0.6) * live;                 // brim ends bob
  const hatPointX  = Math.sin(st * 0.6) * 2 * live;             // hat tip sway
  const sWaveX = (y, phase, o) =>                               // standing cape wave
    Math.sin((st + o) * 0.4 - y * 0.05 + phase) * (8 * y / 45) * live;
  const sWaveY = (y, o) =>
    -Math.abs(Math.sin((st + o) * 0.4 - y * 0.05)) * (5 * y / 45) * live;

  // --- helpers --------------------------------------------------------------
  const mix = (a, b) => a + (b - a) * p;
  const down = (y) => Math.min(y - 12 + drop, 1);              // nothing goes through the floor
  // standing point -> lying point
  const P = (sx, sy, lx, ly) => ({ x: mix(sx, Math.max(lx, -K.robeLeft)), y: mix(down(sy), ly) });
  // same, for things hanging from the hat (they follow it sideways)
  const H = (sx, sy, lx, ly) => ({ x: mix(sx, lx + 30 - K.hatLeft), y: mix(down(sy), ly) });
  const move = (pt, dx, dy) => ({ x: pt.x + dx, y: pt.y + dy });
  const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const start = (pt) => { ctx.beginPath(); ctx.moveTo(pt.x, pt.y); };
  const quad = (c, e) => ctx.quadraticCurveTo(c.x, c.y, e.x, e.y);
  const bezier = (a, b, e) => ctx.bezierCurveTo(a.x, a.y, b.x, b.y, e.x, e.y);
  const waveX = (y, phase, o) =>
    gust * Math.sin((warp + o) * 0.4 - y * 0.05 + phase) * (8 * y / 45) * K.capeMove * p;
  const waveY = (y, o) =>
    -gust * Math.abs(Math.sin((warp + o) * 0.4 - y * 0.05)) * (5 * y / 45) * K.capeMove * p;

  ctx.save();
  ctx.translate(x, groundY);
  const u = projScale * KYO_WORLD_SIZE / 10;
  ctx.scale(u, u);

  // --- legs (planted: they don't bob; hidden once the robe reaches the floor) -
  if (drop < 9) {
    ctx.fillStyle = '#0a0712';
    ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(-1, 0); ctx.lineTo(-1, -17); ctx.lineTo(-8, -17); ctx.fill();
    ctx.beginPath(); ctx.moveTo(1, 0); ctx.lineTo(5, 0); ctx.lineTo(8, -17); ctx.lineTo(1, -17); ctx.fill();
  }

  // everything above the legs bobs
  ctx.translate(0, bobIdle);

  // --- robe -----------------------------------------------------------------
  {
    const spread = 45 * K.heapW + K.hemSpill;
    const sL = P(-10, -43, -8, -7 - breath), sR = P(10, -43, 10, -7 - breath);
    const waL = move(P(-12, -24, -26, -6 - breath), w1c, w2c), waR = move(P(12, -24, 28, -6 - breath), w1c, w2c);
    const heL = move(P(-15, 3, -spread, K.heapH), w1, 0), heR = move(P(15, 3, spread, K.heapH), w1, 0);
    const hiL = move(P(-14.25, -2, -40 * K.heapW, K.heapH - 2), w1 * 0.95, 0);
    const hiR = move(P(14.25, -2, 40 * K.heapW, K.heapH - 2), w1 * 0.95, 0);
    const mid = move(P(0, 6, 0, 4), w1 * 0.5, w2 * 0.3);
    const lift = 3 * (1 - p);

    ctx.fillStyle = '#16112a';
    const topMid = midpoint(sL, sR);
    start(topMid);
    quad(sL, midpoint(sL, waL)); quad(waL, midpoint(waL, hiL));
    quad(hiL, { x: heL.x, y: heL.y - lift }); quad(heL, midpoint(heL, mid));
    quad(mid, midpoint(heR, mid)); quad(heR, { x: heR.x, y: heR.y - lift });
    quad(hiR, midpoint(waR, hiR)); quad(waR, midpoint(sR, waR)); quad(sR, topMid);
    ctx.fill();
  }

  // --- cape: starts under the hat, stretches right ---------------------------
  {
    const lift = K.capeLift * p;
    const nL = H(-10, -43, -24, -4), nR = H(10, -43, -22, -5);
    const rc = move(P(10, 0, K.capeLen, 0),
      waveX(45, 1.2, 1.3) * 0.15 + capeFlap * 0.15 + sWaveX(45, 1.2, 1.3),
      waveY(35, 1.3) - lift - capeFlap * 0.6 + sWaveY(35, 1.3));
    const lc = move(P(-10, 0, -20, 1),
      waveX(45, 0, 0.8) + sWaveX(45, 0, 0.8),
      waveY(45, 0.8) * 0.3 + sWaveY(45, 0.8));
    const m = move(P(0, 0, 16, 1),
      Math.sin(st * 0.53) * 4,
      (Math.sin(st * 0.47 + 0.9) - 1) * 2.5 * 0.7 * p + Math.sin(st * 0.47 + 0.9) * 5 * live);
    const R = (pt) => ({ x: Math.max(pt.x, -K.hatLeft), y: pt.y }); // never left of the hat's middle

    ctx.fillStyle = '#241a3d';
    ctx.save();
    ctx.translate(-K.hatLeft, -5);
    ctx.rotate(-K.capeRot * p * Math.PI / 180);
    ctx.translate(K.hatLeft, 5);
    start(R(nL));
    quad(R(H(0, -53, -29, -9)), R(nR));
    bezier(
      move(P(10, -32, -4, -10),
        waveX(15, 1.2, 0) + capeFlap * 0.07 + sWaveX(15, 1.2, 0),
        waveY(15, 0) - lift * 0.6 - capeFlap * 0.3 + sWaveY(15, 0)),
      move(P(10, -13, K.capeLen * 0.5, -5),
        waveX(30, 1.2, 1.3) + capeFlap * 0.12 + sWaveX(30, 1.2, 1.3),
        waveY(30, 1.3) - lift - capeFlap * 0.5 + sWaveY(30, 1.3)),
      move(rc, 0, -K.capeEnd * p));
    quad(move(rc, K.capeEnd * 0.7 * p, -K.capeEnd * 0.4 * p), rc); // blunt end
    quad(m, midpoint(rc, m)); quad(R(m), R(midpoint(lc, m)));
    ctx.lineTo(R(lc).x, lc.y);
    bezier(
      R(move(P(-10, -13, -26, 0),
        waveX(30, 0, 0.8) + sWaveX(30, 0, 0.8),
        waveY(30, 0.8) * 0.3 + sWaveY(30, 0.8))),
      R(move(P(-10, -32, -33, -1),
        waveX(15, 0, 2.7) + sWaveX(15, 0, 2.7),
        waveY(15, 2.7) + sWaveY(15, 2.7))),
      R(nL));
    ctx.fill();
    ctx.restore();
  }

  // --- collar and head ------------------------------------------------------
  ctx.fillStyle = '#16112a';
  start(H(-12, -50, -38, -5));
  [H(0, -35, -28, 0), H(12, -50, -18, -5), H(0, -48, -28, -4)].forEach((pt) => ctx.lineTo(pt.x, pt.y));
  ctx.fill();

  ctx.fillStyle = '#68635f';
  const head = H(0, -52, -29, -3);
  ctx.beginPath(); ctx.arc(head.x, head.y, mix(6, 4), 0, Math.PI * 2); ctx.fill();

  // --- hair: root, sag point, tip (edges stay on opposite sides, no crossing) -
  const hair = (root, bend, end, width, o, len, tipSwayX = 0, tipSwayY = 0) => {
    // hangs straight down first; whatever doesn't fit above the floor lies along it
    const hang = Math.max(0, Math.min(len, 2 - root.y)), rest = len - hang;
    const hanging = { x: root.x + rest + 0.5 * Math.min(hang, rest), y: root.y + hang };
    const corner = {
      x: root.x,
      y: root.y + hang * (0.5 + 0.5 * Math.min(1, rest / (len * 0.3))),
    };
    const blend = (a, b) => ({ x: a.x + (b.x - a.x) * curl, y: a.y + (b.y - a.y) * curl });

    const sag = move(blend(corner, bend), swing + hairPointX, 0);
    const tip = move(blend(hanging, end),
      waveX(30, 0, o) * K.hairTipFlutter + hairFlap * 0.1 + swing * K.swingTipMul + tipSwayX,
      waveY(30, o) * K.hairTipFlutter - hairFlap * 0.1 + tipSwayY);

    const dx = tip.x - root.x, dy = tip.y - root.y, d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d * width, ny = dx / d * width;
    start(root);
    quad({ x: sag.x + nx, y: sag.y + ny }, tip);
    quad({ x: sag.x - nx, y: sag.y - ny }, root);
    ctx.fill();
  };
  hair(H(0, -48, -28, -5), H(0, -33, -27, 3), H(0, -18, -28 + K.longStrandLen, 3), 3, 0.4, 30, w1 * 2, hairPointX);
  hair(H(-6, -58, -34, -5), H(-6, -46, -35, 4), H(-6, -35, -25 + K.shortSpill, 2), 2.5, 1.9, 23, w1 * 0.5, 0);
  hair(H(6, -58, -24, -6), H(6, -49, -25, 4), H(6, -40, -15 + K.shortSpill, 2), 2.5, 3.1, 18, w1 * 0.5, 0);

  // --- hat ------------------------------------------------------------------
  ctx.translate(mix(0, -K.hatLeft), mix(-67 + drop, -4 - breath));
  ctx.rotate(-K.hatTilt * p * Math.PI / 180);
  const hm = gust * Math.sin((warp + 2) * 0.4) * K.hatMove * p;

  ctx.fillStyle = '#16112a'; // brim
  ctx.beginPath(); ctx.moveTo(-25 + K.brimPush * p, -2 * p + brimPointX);
  ctx.bezierCurveTo(-20 + 17 * p, -7 + 5 * p, 20, -7 + hm * 0.5, 25, hm + brimPointX);
  ctx.bezierCurveTo(20, 5 + hm * 0.5, -20 + 8 * p, 5, -25 + K.brimPush * p, -2 * p + brimPointX);
  ctx.fill();

  // tip: rotated around its base and sunk into the brim
  ctx.translate(0, -K.tipBrim * (1 - p));
  ctx.rotate(-K.tipRot * p * Math.PI / 180);
  ctx.fillStyle = '#0a0712';
  ctx.beginPath(); ctx.moveTo(-7, 0);
  const tx = 15 - K.tipLeft * p + hm * 0.6 + hatPointX;
  const ty = -27 + K.tipDroop * p + hm + hatPointX;
  // left edge's control stays below the tip and the right one's, so the lines can't cross
  ctx.quadraticCurveTo(-5, Math.max(-17 + 3 * p, ty + 3 * p), tx, ty);
  ctx.quadraticCurveTo(5, -17 - 2 * p, 7, 0);
  ctx.quadraticCurveTo(0, 4, -7, 0);
  ctx.fill();

  ctx.restore();
}

function drawKyo(w, h, groundY, projScale, keys, isStealth = false, isHealing = false) {
  const baseScale = projScale * KYO_WORLD_SIZE;
  const centerX = w / 2;
  
  const isDashing = !!gameState.skillActive['dash'];
    const limp = gameState.isDead ? Math.min(1, (performance.now() - gameState.deathStart) / 1200) : 0;
  const animSpeedMultiplier = gameState.isDead ? 0.001 : (isDashing ? 0.008 : 0.004); // smaller = slower
  const time = Date.now() * animSpeedMultiplier;

  if (player.walkFactor === undefined) player.walkFactor = 0;
  
  const ascending = gameState.ascendPhase > 0;
  const hasInput = !ascending && (keys['KeyW'] || keys['KeyS'] || keys['ArrowUp'] || keys['ArrowDown'] || keys['ArrowLeft'] || keys['ArrowRight']);
  const hasVelocity = Math.abs(player.vx || 0) > 0.1 || Math.abs(player.vy || 0) > 0.1;
  const isMoving = hasInput || hasVelocity;

  const targetWalk = isMoving ? 1.0 : 0.0;
  const lerpSpeed = isDashing ? 0.3 : 0.1;
  player.walkFactor += (targetWalk - player.walkFactor) * lerpSpeed;

  // historytracker___
  const view = typeof getViewport === 'function' ? getViewport() : { scale: 1 };
  const currentCenterY = groundY - (45 * view.scale);

  if (!player.centerHistory) player.centerHistory = [];
  player.centerHistory.push({ x: centerX, y: currentCenterY });
  
  if (player.centerHistory.length > 8) {
    player.centerHistory.shift();
  }
  // ___

  // ── 🌟 LIVE EFFECTS SMOOTH LERP TRACKING ──
  if (player.stealthLerp === undefined) player.stealthLerp = 0;
  if (player.healGlowLerp === undefined) player.healGlowLerp = 0;

  const fadeSpeed = 0.15; 
  player.stealthLerp += ((isStealth ? 1.0 : 0.0) - player.stealthLerp) * fadeSpeed;
  player.healGlowLerp += ((isHealing ? 1.0 : 0.0) - player.healGlowLerp) * fadeSpeed;

  // ── ASCEND LAUNCH (phase 5, right after the vortex opens in phase 4) ──
  // Kyo leaps up, never comes back down, thins out to 0 width while glowing
  // grass-yellow, then vanishes. Purely visual: physics (player.z etc.) is untouched.
  const LAUNCH_FRAMES  = 10;   // phase 5 lasts 180 ticks (ascendCinematic durations[5])
  const LAUNCH_RISE_PX = 230;   // how far up he flies, in 960x540 virtual px
  const ap = gameState.ascendPhase;
  const launching = ap >= 5;
  // Glow starts in phase 4 (vortex opens) and fades in slowly over its 120 ticks
  const GLOW_FADEIN_FRAMES = 120;   // = ascendCinematic durations[4]; raise/lower to fade in slower/faster
  const glowing = ap >= 4;
  const preGlowRaw = ap === 4 ? Math.min(1, gameState.ascendTimer / GLOW_FADEIN_FRAMES) : (ap > 4 ? 1 : 0);
  const preGlowT = preGlowRaw * preGlowRaw * (3 - 2 * preGlowRaw);   // smoothstep: gentle start, gentle end
  const launchT = ap === 5 ? Math.min(1, gameState.ascendTimer / LAUNCH_FRAMES) : (ap > 5 ? 1 : 0);
  const launchEase = launchT * launchT * (3 - 2 * launchT);          // width / stretch
  const launchRisePx = LAUNCH_RISE_PX * launchT * launchT;           // accelerating rise
  const launchAlpha = ap > 5 ? 0 : 1 - launchT;  // jump pose for robe/cape code: "going up" even though player.isJumping is false
  const jumpPose = launching ? true : player.isJumping;
  const vVPose   = launching ? 0.6  : player.vV;

  // Determine if we need the offscreen buffer
  const needsOffscreen = player.stealthLerp > 0.01 || player.healGlowLerp > 0.01 || glowing;
  let renderCtx = ctx;

  // 🌟 OFFSCREEN PADDING BUFFER CONFIGURATION 🌟
  // We allocate extra vertical space below the canvas dimensions to accommodate 
  // leg swings, robe flares, and heavy glows dropping beneath the baseline.
  const bottomPadding = 100; 

  // Device-pixel scale of the main ctx (viewport scale). The offscreen buffer must
  // match it, otherwise the glow/stealth is rendered at 960x540 and nearest-neighbour
  // upscaled (pixelation + shimmering column streaks).
  const mainT = ctx.getTransform();
  const devScale = mainT.a || 1;

  if (needsOffscreen) {
    const bw = canvas.width;
    const bh = canvas.height + Math.ceil(bottomPadding * devScale);
    if (offscreenCanvas.width !== bw || offscreenCanvas.height !== bh) {
      offscreenCanvas.width = bw;
      offscreenCanvas.height = bh;
    }
    offscreenCtx.setTransform(1, 0, 0, 1, 0, 0);
    offscreenCtx.clearRect(0, 0, bw, bh);
    offscreenCtx.imageSmoothingEnabled = true;

    offscreenCtx.shadowBlur = 0;
    offscreenCtx.shadowColor = 'transparent';

    // Same viewport transform the main ctx has (offset + scale), so all drawing
    // code below keeps using virtual 960x540 coordinates.
    offscreenCtx.setTransform(mainT);

    renderCtx = offscreenCtx;
  }

  renderCtx.save();
  // PIXEL SNAP
  if (player.stealthLerp > 0.01) {
  renderCtx.translate(centerX, groundY);
} else {
  renderCtx.translate(Math.round(centerX), Math.round(groundY));
}

  const currentMatrix = renderCtx.getTransform();
  player.realScreenX = currentMatrix.e; 
  player.realScreenY = currentMatrix.f - (45 * (view.scale || 1)); 

  const currentDt = (typeof dt !== 'undefined') ? dt : 1.0;

  let squash = 0, stretch = 0;
  if (player.isJumping) {
    if (player.vV > 0) stretch = player.vV * 0.7;
    else squash = Math.abs(player.vV) * 0.9 ;
  } else if (player.landTimer > 0) {
    const progress = 1.0 - (player.landTimer / 20);
    const bounceWave = Math.sin(progress * Math.PI * 1.5) * Math.cos(progress * Math.PI * 0.5) * (1.0 - progress);
    squash = bounceWave * 0.45; 
    player.landTimer -= currentDt;
  }

  let finalAnimX = Math.max(0.3, 1.0 - (stretch * 3.5) + (squash * 0.8));
  let finalAnimY = Math.max(0.4, 1.0 + (stretch * 0.2) - squash);
  if (launching) {
    finalAnimX = 1.0 - launchEase;   // squeeze to a thin line of light
    finalAnimY = 1.0 + launchEase * 0.7;                    // stretch upward
  }

  renderCtx.scale((baseScale / 10) * finalAnimX, (baseScale / 10) * finalAnimY);
  renderCtx.translate(0, -KYO_FOOT_Y);

  const jumpLiftWorld = player.z - PLAYER_DEFAULT_Z;
  const jumpLiftPx = jumpLiftWorld * projScale;
  const jumpLiftLocal = jumpLiftPx / (baseScale / 10);
  const launchRiseLocal = launching ? launchRisePx / ((baseScale / 10) * finalAnimY) : 0;
  const jumpOffset = -jumpLiftLocal * 1.1 - launchRiseLocal;

  const bobIdle = Math.sin(time * 0.6) * 1.5;
  const bobWalk = Math.sin(time * 2.5) * 4;
  const bob = bobIdle + (bobWalk - bobIdle) * player.walkFactor;

  const upperBobOnly = bobIdle * (1.0 - player.walkFactor);
  const fullBob = bob;

  renderCtx.translate(0, jumpOffset + bob);

 // ── DYNAMIC GLOWS (Completely isolated to prevent state bleeding) ──
  renderCtx.shadowBlur = 0;
  renderCtx.shadowColor = 'transparent';

  if (glowing) {
    const g = preGlowT;   // 0→1 across phase 4, stays 1 through the launch
    renderCtx.shadowBlur = (14 + 22 * launchT) * g * devScale;
    renderCtx.shadowColor = `rgba(255, 179, 71, ${g})`;   // grass yellow
  } else if (player.useEffectTimer > 0) {
    const blurVal = (player.useEffectTimer * 1.5) / (baseScale * 0.1);
    renderCtx.shadowBlur = Math.max(2, blurVal) * (needsOffscreen ? devScale : 1);
    renderCtx.shadowColor = '#ff7eb3';
    
    renderCtx.globalAlpha = Math.min(1.0, 0.8 + (player.useEffectTimer / 100));
    player.useEffectTimer--;
  } 
  else if (needsOffscreen) {
    const healBlur = player.healGlowLerp * 16;
    const stealthBlur = player.stealthLerp * 12;
    renderCtx.shadowBlur = Math.max(healBlur, stealthBlur) * devScale;

    const healStrength = player.healGlowLerp;
const stealthStrength = player.stealthLerp;

// Combined blur
renderCtx.shadowBlur =
  Math.max(healBlur, stealthBlur) * devScale;

// Heal should remain visible through stealth
if (healStrength > 0.01 && stealthStrength > 0.01) {
  renderCtx.shadowBlur *= 1.8;
  // Blend toward cyan-white magical glow
  const combinedAlpha =
    Math.min(1, healStrength * 1.9 + stealthStrength * 0.15);

  renderCtx.shadowColor =
    `rgba(180, 255, 240, ${combinedAlpha})`;

}
else if (healStrength > 0.01) {

  renderCtx.shadowColor =
    `rgba(0, 243, 200, ${healStrength})`;

}
else if (stealthStrength > 0.01) {

  renderCtx.shadowColor =
    `rgba(255, 255, 255, ${stealthStrength})`;

}
  }

  // --- CAPE CALCULATIONS CONTINUE DIRECTLY BELOW ---
  if (player.capeLift === undefined) player.capeLift = 0;
  if (player.capeBottomY === undefined) player.capeBottomY = 0;
  if (player.capeMidY === undefined) player.capeMidY = 0;
  if (player.capeFlareSmooth === undefined) player.capeFlareSmooth = 0;

  const isMidAir = jumpPose || player.z > PLAYER_DEFAULT_Z + 0.01;
  const isFalling = jumpPose && vVPose < 0;

  let targetLift = isMidAir
    ? (vVPose < 0 ? Math.abs(vVPose) * 35 : 8)
    : (player.landTimer > 0 ? 12 : 0);
  const capeEase = targetLift > player.capeLift ? 0.1 : 0.02;
  player.capeLift += (targetLift - player.capeLift) * capeEase;

  const targetFlareX = player.capeLift * 1.2;
  player.capeFlareSmooth += (targetFlareX - player.capeFlareSmooth) * 0.04;
  const capeFlareX = player.capeFlareSmooth;

  const targetBottomY = isFalling ? Math.abs(vVPose) * 80 : 0;
  const targetMidY = isFalling ? Math.abs(vVPose) * 50 : 0;
  const easeUp = 0.12;
  const easeDown = 0.008;
  player.capeBottomY += (targetBottomY - player.capeBottomY) * (targetBottomY > player.capeBottomY ? easeUp : easeDown);
  player.capeMidY += (targetMidY - player.capeMidY) * (targetMidY > player.capeMidY ? easeUp * 0.7 : easeDown * 0.6);

  const antiBob = -fullBob * 0.8;
  const capeFlareY = (player.capeLift * 1.2) + antiBob;

  const waveIntensity = 1.0 + (player.walkFactor * 0.8);
  const getWaveX = (yOffset, side, t = time) =>
    Math.sin(t * 0.4 - yOffset * 0.05 + (side === 'left' ? 0 : 1.2)) * (8 * (yOffset / 45)) * waveIntensity;
  const getWaveY = (yOffset, t = time) =>
    -Math.abs(Math.sin(t * 0.4 - yOffset * 0.05)) * (5 * (yOffset / 45)) * waveIntensity;

  const t1 = time + 0.0;
  const t2 = time + 1.3;
  const t3 = time + 2.7;
  const t4 = time + 0.8;

  const coreColor = '#0a0712';
  const layerColor = '#16112a';
  const accentColor = '#241a3d';
  const hairHex = '#68635f';

  const legSwingL = Math.sin(time * 1.25) * 3 * player.walkFactor;
  const legSwingR = Math.sin(time * 1.25 + Math.PI) * 3 * player.walkFactor;
  const legBobCancel = -upperBobOnly;

  renderCtx.fillStyle = coreColor;
  renderCtx.beginPath(); renderCtx.moveTo(-5, 12 + legSwingL + legBobCancel); renderCtx.lineTo(-1, 12 + legSwingL + legBobCancel); renderCtx.lineTo(-1, -5 + legBobCancel); renderCtx.lineTo(-8, -5 + legBobCancel); renderCtx.fill();
  renderCtx.beginPath(); renderCtx.moveTo(1, 12 + legSwingR + legBobCancel); renderCtx.lineTo(5, 12 + legSwingR + legBobCancel); renderCtx.lineTo(8, -5 + legBobCancel); renderCtx.lineTo(1, -5 + legBobCancel); renderCtx.fill();

  let robeFlareL = 0, robeFlareR = 0, robeFlareY = 0;
  if (jumpPose) {
    const flare = vVPose > 0 ? -vVPose * 14 : Math.abs(vVPose) * 25;
    robeFlareL = -flare;
    robeFlareR = flare;
    robeFlareY = vVPose > 0 ? -vVPose * 8 : Math.abs(vVPose) * 6;
  } else if (player.landTimer > 0) {
    const flare = (player.landTimer / 20) * 1.5;
    robeFlareL = -flare;
    robeFlareR = flare;
    robeFlareY = (player.landTimer / 20) * 3;
  }

  const w1 = (Math.sin(time * 0.2) * 4) + ((Math.sin(time * 1.2) * 4 - Math.sin(time * 0.2) * 4) * player.walkFactor);
  const w2 = (Math.sin(time * 0.6) * 4) + ((Math.sin(time * 1.4) * 4 - Math.sin(time * 0.6) * 4) * player.walkFactor);
  const w1c = -w1 / 3;
  const w2c = -w2 / 3;

  const rLeftHem = { x: -15 + w1 + robeFlareL, y: 3 + robeFlareY };
  const rRightHem = { x: 15 + w1 + robeFlareR, y: 3 + robeFlareY };

  const rLeftHip = { x: rLeftHem.x * 0.95, y: -2 };
  const rRightHip = { x: rRightHem.x * 0.95, y: -2 };

  const rLeftWaist = { x: -12 + w1c, y: -24 + w2c };
  const rRightWaist = { x: 12 + w1c, y: -24 + w2c };

  const robeMid = { x: w1 * 0.5, y: 6 + w2 * 0.3 + robeFlareY };
  const robeLeftHalf = { x: (rLeftHem.x + robeMid.x) / 2, y: (rLeftHem.y + robeMid.y) / 2 };
  const robeRightHalf = { x: (rRightHem.x + robeMid.x) / 2, y: (rRightHem.y + robeMid.y) / 2 };

  const lShoulder_Waist = { x: (-10 + rLeftWaist.x) / 2, y: (-43 + rLeftWaist.y) / 2 };
  const lWaist_Hip = { x: (rLeftWaist.x + rLeftHip.x) / 2, y: (rLeftWaist.y + rLeftHip.y) / 2 };
  const rWaist_Hip = { x: (rRightWaist.x + rRightHip.x) / 2, y: (rRightWaist.y + rRightHip.y) / 2 };
  const rShoulder_Waist = { x: (10 + rRightWaist.x) / 2, y: (-43 + rRightWaist.y) / 2 };

  const cornerR = 3;

  renderCtx.fillStyle = layerColor;
  renderCtx.beginPath();
  renderCtx.moveTo(-10, -43);

  renderCtx.quadraticCurveTo(rLeftWaist.x, rLeftWaist.y, lShoulder_Waist.x, lShoulder_Waist.y);
  renderCtx.quadraticCurveTo(rLeftWaist.x, rLeftWaist.y, lWaist_Hip.x, lWaist_Hip.y);
  renderCtx.quadraticCurveTo(rLeftHip.x, rLeftHip.y, rLeftHem.x, rLeftHem.y - cornerR);
  renderCtx.quadraticCurveTo(rLeftHem.x, rLeftHem.y, robeLeftHalf.x, robeLeftHalf.y);

  renderCtx.quadraticCurveTo(robeMid.x, robeMid.y, robeRightHalf.x, robeRightHalf.y);

  renderCtx.quadraticCurveTo(rRightHem.x, rRightHem.y, rRightHem.x, rRightHem.y - cornerR);
  renderCtx.quadraticCurveTo(rRightHip.x, rRightHip.y, rWaist_Hip.x, rWaist_Hip.y);
  renderCtx.quadraticCurveTo(rRightWaist.x, rRightWaist.y, rShoulder_Waist.x, rShoulder_Waist.y);
  renderCtx.quadraticCurveTo(rRightWaist.x, rRightWaist.y, 10, -43);

  renderCtx.fill();

  const midWaveX = Math.sin(time * 0.31 + 1.7) * 6;
  const midWaveY = Math.sin(time * 0.47 + 0.9) * 5;
  const midPoint = { x: Math.sin(time * 0.53) * 4, y: 0 + midWaveY - player.capeMidY };

  const rightCornerRaw = { x: 10 + getWaveX(45, 'right', t2) + capeFlareX * 0.5, y: getWaveY(35, t2) - player.capeBottomY };
  const leftCornerRaw = { x: -10 + getWaveX(45, 'left', t4) - capeFlareX * 0.5, y: getWaveY(45, t4) - player.capeBottomY };
  const rightCorner = { x: Math.max(midPoint.x + 2, rightCornerRaw.x), y: rightCornerRaw.y };
  const leftCorner = { x: Math.min(midPoint.x - 2, leftCornerRaw.x), y: leftCornerRaw.y };

  const rightMid = { x: (rightCorner.x + midPoint.x) / 2, y: (rightCorner.y + midPoint.y) / 2 };
  const leftMid = { x: (leftCorner.x + midPoint.x) / 2, y: (leftCorner.y + midPoint.y) / 2 };

  renderCtx.fillStyle = accentColor;
  renderCtx.beginPath();
  renderCtx.moveTo(-10, -43);
  renderCtx.quadraticCurveTo(0, -53, 10, -43);
  renderCtx.bezierCurveTo(
    10 + getWaveX(15, 'right', t1), -32 + getWaveY(15, t1) - (player.capeLift * 0.03),
    10 + getWaveX(30, 'right', t2) + (capeFlareX * 1), -13 + getWaveY(30, t2) - (player.capeLift * 0.6),
    rightCorner.x, rightCorner.y
  );
  renderCtx.quadraticCurveTo(midPoint.x, midPoint.y, rightMid.x, rightMid.y);
  renderCtx.quadraticCurveTo(midPoint.x, midPoint.y, leftMid.x, leftMid.y);
  renderCtx.lineTo(leftCorner.x, leftCorner.y);
  renderCtx.bezierCurveTo(
    -10 + getWaveX(30, 'left', t4) - (capeFlareX * 1), -13 + getWaveY(30, t4) - (player.capeLift * 0.6),
    -10 + getWaveX(15, 'left', t3), -32 + getWaveY(15, t3) - (player.capeLift * 0.03),
    -10, -43
  );
  renderCtx.fill();

  renderCtx.fillStyle = layerColor;
  renderCtx.beginPath(); renderCtx.moveTo(-12, -50); renderCtx.lineTo(0, -35); renderCtx.lineTo(12, -50); renderCtx.lineTo(0, -48); renderCtx.fill();
  renderCtx.fillStyle = hairHex;
  renderCtx.beginPath(); renderCtx.arc(0, -52, 6, 0, Math.PI * 2); renderCtx.fill();

  const currentHeadMatrix = renderCtx.getTransform();
  kyoFocusPoint.x = currentHeadMatrix.e + (0 * currentHeadMatrix.a) + (-52 * currentHeadMatrix.c);
  kyoFocusPoint.y = currentHeadMatrix.f + (0 * currentHeadMatrix.b) + (-52 * currentHeadMatrix.d);

  const hairPointX = Math.sin(time * 0.6) * 1;
  renderCtx.beginPath(); renderCtx.moveTo(0, -48); renderCtx.quadraticCurveTo(-3 + hairPointX, -33, 0 + w1 * 2, -18 + hairPointX); renderCtx.quadraticCurveTo(3 + hairPointX, -33, 0, -48); renderCtx.fill();
  renderCtx.beginPath(); renderCtx.moveTo(-6, -58); renderCtx.quadraticCurveTo(-8.5 + hairPointX, -45, -6 + w1 * 0.5, -35); renderCtx.quadraticCurveTo(-3.5 + hairPointX, -45, -6, -58); renderCtx.fill();
  renderCtx.beginPath(); renderCtx.moveTo(6, -58); renderCtx.quadraticCurveTo(8.5 + hairPointX, -48, 6 + w1 * 0.5, -40); renderCtx.quadraticCurveTo(3.5 + hairPointX, -48, 6, -58); renderCtx.fill();

  const brimIdle = Math.sin(time * 0.6) * 1;
  const brimWalk = Math.sin(time * 3) * 2;
  const brimPointX = brimIdle + (brimWalk - brimIdle) * player.walkFactor;
  renderCtx.fillStyle = layerColor;
  renderCtx.beginPath(); renderCtx.moveTo(-25, -55 + brimPointX); renderCtx.bezierCurveTo(-20, -62, 20, -62, 25, -55 + brimPointX); renderCtx.bezierCurveTo(20, -50, -20, -50, -25, -55 + brimPointX); renderCtx.fill();

  const hatIdle = Math.sin(time * 0.6) * 2;
  const hatWalk = Math.sin(time * 2.5) * 2;
  const hatPointX = hatIdle + (hatWalk - hatIdle) * player.walkFactor;
  renderCtx.fillStyle = coreColor;
  renderCtx.beginPath(); renderCtx.moveTo(-7, -58); renderCtx.quadraticCurveTo(-5, -75, 15 + hatPointX, -85 + hatPointX); renderCtx.quadraticCurveTo(5, -75, 7, -58); renderCtx.quadraticCurveTo(0, -54, -7, -58); renderCtx.fill();
// ── Animated hat mask data for vortex clipping ───────────────

const hatM = renderCtx.getTransform();

function toScreen(x, y) {
  return {
    x: hatM.e + x * hatM.a + y * hatM.c,
    y: hatM.f + x * hatM.b + y * hatM.d,
  };
}

player.hatMask = {
  leftBase:  toScreen(-7, -58),
  leftCtrl:  toScreen(-5, -75),
  tip:       toScreen(15 + hatPointX, -85 + hatPointX),
  rightCtrl: toScreen(5, -75),
  rightBase: toScreen(7, -58),
  brimMid:   toScreen(0, -54),
  brimLeft:     toScreen(-25, -55 + brimPointX),
  brimRight:    toScreen( 25, -55 + brimPointX),
  brimTopCtrlL: toScreen(-20, -62),
  brimTopCtrlR: toScreen( 20, -62),
  brimBotCtrlL: toScreen(-20, -50),
  brimBotCtrlR: toScreen( 20, -50),
  intLeft:  toScreen(-6.7, -60),   // ← add this
  intRight: toScreen( 6.8, -60),   // ← add this
};
  renderCtx.restore();
  if (launching && launchAlpha <= 0) player.hatMask = null;   // nothing left to cut out of the vortex

  // ── 🌟 DRAW SPIRIT ORB HERE INTO THE CORRECT CONTEXT ──
  ctx.save();

const orbCtx =
  needsOffscreen ? offscreenCtx : ctx;
orbCtx.save();
if (launching) orbCtx.translate(0, -launchRisePx);   // orbs fly up with Kyo

// NORMAL SPIRIT ORB
drawSpiritOrb(
  w,
  h,
  keys,
  orbCtx,
  {
    side: 'right',
    breakthroughAnim: player.breakthroughAnim,
    scaleMult: 1.0,
    glowColor: '#ffd1dc',
    coreColor: '#ffffff',
    fillColor: '#ffd1dc',
    essenceValue: gameState.essence,
    essenceGoal: gameState.goalEssence || 10,
  }
);

// RED ORB
if (gameState.craftedSkills.has('redOrb')) {
  const ap = gameState.ascendPhase;
  const at = gameState.ascendTimer;
  //console.log("drawSpiritOrb called", ap);

  if (ap === 0) {
    // Normal red orb — nothing changes
    drawSpiritOrb(w, h, keys, orbCtx, {
      side: 'left',
      breakthroughAnim: player.redBreakthroughAnim || 0,
      bobSpeedMult: 1.32,
      waveShift: Math.PI,
      glowColor: '#ff2222',
      coreColor: '#fff0f0',
      fillColor: '#ff6363',
      liquidColor: '#A53262',
      essenceValue: gameState.redEssence,
      essenceGoal: gameState.goalRedEssence || 5,
    });


  } else if (ap === 1 || ap === 2) {
    // Phase 1: orb overcharging — lerp glow from red → blue-white, pulse bigger
    const phase2 =
  ap === 2;

const t =
  phase2
    ? at / 60
    : at / 120;

const phase2T =
  Math.pow(t, 2.2);

  const glowNow =
  phase2
    ? lerpColor('#aaddff', '#ff2222', phase2T)
    : lerpColor('#ff2222', '#aaddff', t);

  const fillNow =
  phase2
    ? lerpColor('#aaaaff', '#ff6363', phase2T)
    : lerpColor('#ff6363', '#aaaaff', t);

  const liquidNow =
  phase2
    ? lerpColor('#6688ff', '#A53262', phase2T)
    : lerpColor('#A53262', '#6688ff', t);


const scaleNow =
  phase2
    ? (1.0 * (1.0 - phase2T))
    : 1.0;

const alphaNow =
  phase2
    ? (1.0 - phase2T)
    : 1.0;

orbCtx.save();

orbCtx.globalAlpha = alphaNow;

drawSpiritOrb(w, h, keys, orbCtx, {

  side: 'left',

  breakthroughAnim: 1.0,

  scaleMult: scaleNow,

  // KEEP NORMAL FLOATING
  bobSpeedMult: 1.32,

  waveShift: Math.PI,

  glowColor: glowNow,

  coreColor: '#ffffff',

 fillColor: fillNow,

liquidColor: liquidNow,

  essenceValue: gameState.redEssence,

  essenceGoal:
    gameState.goalRedEssence || 5,
});

orbCtx.restore();

  } else if (ap === 3) {

  drawSpiritOrb(w, h, keys, orbCtx, {

    side: 'left',

    scaleMult: 0.0001,

    breakthroughAnim: 1.0,

    bobSpeedMult: 1.32,

    waveShift: Math.PI,

    glowColor: '#ff2222',

    coreColor: '#ffffff',

    fillColor: '#ff6363',

    liquidColor: '#A53262',

    essenceValue: gameState.redEssence,
    essenceGoal: gameState.goalRedEssence || 5,
  });

}
}

orbCtx.restore();
ctx.restore();

  // ── FINAL UNIFORM COMPOSITE DRAW WITH LERPED OPACITY ──
  if (needsOffscreen) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);   // 1:1 device pixels, no resampling
    ctx.globalAlpha = (1.0 - (player.stealthLerp * 0.65)) * launchAlpha;
    ctx.drawImage(offscreenCanvas, 0, 0);
    ctx.restore();
  }
  
}

///DRAWKYO END___

// ── Broken orb and mending glow ─────────────────────────────
// shapes taken from orbbroken.svg
const ORB_MID = { x: 250.9, y: 234, r: 143.25 };
const ORB_HOLE = [[197.6,101],[182,115],[193,136],[138,180],[164.4,168],[206,170],[189,216],[215,179],
  [232,179],[251.2,270],[243.2,184],[281.7,152.5],[312,156],[262,128],[285.4,97.7],[228.3,92.5]];
const ORB_LINES = [
  [[251.2,270],[249,289.6],[273.1,303],[291.6,306.3]], [[276.4,324.7],[273.1,303]],
  [[260,170],[260,194],[291.6,201]], [[312,156],[338.8,161.8],[348.3,194.5],[370.6,201],[372,241.5]],
  [[138,180],[125.6,191.5],[130,223]], [[115.5,208.8],[125.6,191.5]],
  [[170,254.5],[189,216],[197.3,237],[192.5,270],[170,299],[172.6,307.8]],
  [[164.4,168],[170,198.7],[183.8,194.8],[189,216]], [[280.8,138.5],[269,119]],
  [[211,184],[237,202.5]], [[200,200],[222,192]], [[187.7,125.8],[175,150.4],[164.4,133.5],[155,140]],
];

const fallingBits = [];
let lastMend = 0;

// a hidden drawing surface, so we can cut cracks out of the glass
const glassCanvas = document.createElement('canvas');
glassCanvas.width = glassCanvas.height = 400;
const glassCtx = glassCanvas.getContext('2d');

function drawOrbCracks(c, r) {
  const mend  = gameState._mend || 0;   // 0 = broken, 1 = repaired
  const now   = performance.now();
  const flash = (now - gameState._mendFlash) / 1200;

  // the repair slipped back: sometimes a piece breaks off
  if (gameState.orbBroken && mend < lastMend && Math.random() < 0.4) {
    const [x, y] = ORB_HOLE[Math.floor(Math.random() * ORB_HOLE.length)];
    const s = r / ORB_MID.r;
    fallingBits.push({ x: (x - ORB_MID.x) * s, y: (y - ORB_MID.y) * s,
      vx: (Math.random() - 0.5) * r * 2, born: now });
  }
  lastMend = mend;

  c.save();
  c.lineCap = c.lineJoin = 'round';

  if (gameState.orbBroken) {
    const s = r / ORB_MID.r;
    const shake = gameState._releasing ? r * 0.09 : 0;
    c.save();
    c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    c.scale(s, s);
    c.translate(-ORB_MID.x, -ORB_MID.y);

    const angle = ([x, y]) => Math.atan2(y - ORB_MID.y, x - ORB_MID.x);
    const from = angle(ORB_HOLE[0]), to = angle(ORB_HOLE[ORB_HOLE.length - 1]);

       // 1.45 = bigger than your drawing, 1 = your drawing, 0 = closed
    const open = mend < 0.5 ? 1.45 - 0.9 * mend : 2 * (1 - mend);
    const edge = ORB_HOLE.map(([x, y], i) => {
      const a = from + (to - from) * i / (ORB_HOLE.length - 1);
      const rimX = ORB_MID.x + Math.cos(a) * ORB_MID.r;
      const rimY = ORB_MID.y + Math.sin(a) * ORB_MID.r;
      let dx = rimX + (x - rimX) * open - ORB_MID.x;
      let dy = rimY + (y - rimY) * open - ORB_MID.y;
      const keep = Math.min(1, ORB_MID.r * 0.98 / Math.hypot(dx, dy));  // stay inside the orb
      if (i === 0 || i === ORB_HOLE.length - 1) return [rimX, rimY];
      return [ORB_MID.x + dx * keep, ORB_MID.y + dy * keep];
    });

    const glow = gameState._glow || 0;                  // grows with the repair
    const pulse = 1 + 0.15 * Math.sin(now * 0.005);
    const outline = (ctx2) => {
      ctx2.beginPath();
      ctx2.arc(ORB_MID.x, ORB_MID.y, ORB_MID.r, to, from);
      edge.forEach(([x, y]) => ctx2.lineTo(x, y));
      ctx2.closePath();
    };
    const cracks = (ctx2) => {
      for (const line of ORB_LINES) {
        let len = 0;
        for (let i = 1; i < line.length; i++)
          len += Math.hypot(line[i][0] - line[i-1][0], line[i][1] - line[i-1][1]);
        ctx2.setLineDash([len * (1 - mend), len * 2]);
        ctx2.beginPath();
        line.forEach(([x, y], i) => i ? ctx2.lineTo(x, y) : ctx2.moveTo(x, y));
        ctx2.stroke();
      }
      ctx2.setLineDash([]);
    };

    // 1. paint the glass on the hidden surface, then cut the cracks out
    const g = glassCtx;
    g.clearRect(0, 0, 400, 400);
    g.save();
    g.translate(200 - ORB_MID.x, 200 - ORB_MID.y);
    outline(g);
    g.fillStyle = `rgba(255,255,255,${0.39 - 0.19 * mend + 0.12 * glow * pulse})`;
    g.fill();
    g.globalCompositeOperation = 'destination-out';     // "erase" mode
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = '#000';
    g.lineWidth = 5;                                    // width of the crack gaps
    cracks(g);
    g.restore();

    // 2. put it on the orb (no glow around the round outline)
    c.shadowBlur = 0;
    c.drawImage(glassCanvas, ORB_MID.x - 200, ORB_MID.y - 200);

    // 3. only the jagged edge and the cracks glow
    if (glow > 0.01) {
      c.save();
      c.globalAlpha *= glow;
      c.strokeStyle = c.shadowColor = '#fff';
      c.shadowBlur = 35 * glow * pulse;
      c.lineWidth = (0.5 + 2 * glow) / s;               // lines get heavier
      c.beginPath();
      edge.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
      c.stroke();
      cracks(c);
      c.restore();
    }

    // remember where the glowing corners are on screen
    const m = c.getTransform();
    glowPoints = edge.map(([x, y]) => m.transformPoint({ x, y }));
    c.restore();
  }

  // pieces that fell off
  c.fillStyle = '#fff';
  for (let i = fallingBits.length - 1; i >= 0; i--) {
    const b = fallingBits[i], t = (now - b.born) / 1000;
    if (t > 1) { fallingBits.splice(i, 1); continue; }
    c.save();
    c.globalAlpha *= 1 - t;
    c.translate(b.x + b.vx * t, b.y + r * 7 * t * t);
    c.rotate(t * 6);
    c.beginPath();
    c.moveTo(0, -r * 0.18); c.lineTo(r * 0.13, r * 0.1); c.lineTo(-r * 0.1, r * 0.07);
    c.fill();
    c.restore();
  }

  // final burst once repaired
  if (flash < 1) {
    c.shadowBlur = 30; c.shadowColor = '#ffdaa6';
    c.strokeStyle = `rgba(255,227,168,${1 - flash})`;
    c.lineWidth = r * 0.2 * (1 - flash);
    c.beginPath(); c.arc(0, 0, r * (1 + 3 * flash), 0, Math.PI * 2); c.stroke();
    c.fillStyle = `rgba(255,255,255,${0.9 * (1 - flash)})`;
    c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

let glowPoints = [];
const repairBits = [];

// ✏️ your settings from the particle lab
const REPAIR_FX = {"sway":100,"len2":887,"amp3":76,"len3":510,"ampRnd":0,"lenRnd":30,"scatter":0,"lean":40,"leanRnd":117,"speed":156,"speedRnd":76,"rate":157,"size0":6,"size":1.5,"sizeRnd":100,"strays":60,"strayW":32};
const SPAWN_INSET = 4;   // how far inside the end of the bar they start

let lastBitTime = 0, bitsDue = 0;
const drift = { from: 0.5, to: 0.5, start: 0, dur: 0 };

// a number that glides between random values from 0 to 1
function wander(now) {
  if (now >= drift.start + drift.dur) {
    Object.assign(drift, { from: drift.to, to: Math.random(), start: now,
      dur: 1200 + Math.random() * 2000 });
  }
  const u = (now - drift.start) / drift.dur;
  return drift.from + (drift.to - drift.from) * u * u * (3 - 2 * u);
}

const TAIL_SECONDS = 1.5;   // how long new particles keep trickling after the repair is paid
let finishStart = null;

const CARRY_SECONDS = 0.3;   // how long they keep going straight after you faint
const TURN_SECONDS  = 0.8;   // how gradually they bend away (bigger = lazier curve)
const SCATTER_LIFE  = 0;     // 0 = same lifespan as before, otherwise seconds left
const WAVE_SIZE    = 30;    // how far they sway sideways, in pixels
const WAVE_SECONDS = 3;   // time for one full wiggle (smaller = wigglier)

function drawRepairParticles() {
  const now = performance.now(), F = REPAIR_FX;
  const dt = Math.min(0.05, (now - lastBitTime) / 1000);
  lastBitTime = now;

    if (!gameState.orbBroken) {
    repairBits.length = 0;
    gameState._glow = 0;
    gameState._glowStart = null;
    return;
  }
  let timeLeft = 0;   // seconds until the last particle lands

  const vary = (v, pct) => v * Math.max(0.05, 1 + (Math.random() * 2 - 1) * pct / 100);
  const pct = gameState.hp / gameState.maxHp;

  if (!gameState._finishing) finishStart = null;
else finishStart ??= now;
// 1 = full stream, sliding down to 0 during the tail
const flow = finishStart ? Math.max(0, 1 - (now - finishStart) / 1000 / TAIL_SECONDS) : 1;

  // new particles only while you are holding H
    if (gameState._mend > 0 && !gameState._releasing && !gameState.isDead && glowPoints.length) {
    const [a, b, t] = pct > 0.5
      ? [[127,60,104], [54,61,114], (pct - 0.5) * 2]
      : [[255,51,68], [127,60,104], pct * 2];
    bitsDue += dt * F.rate * flow;
    while (bitsDue >= 1) {
      bitsDue--;
      repairBits.push({
        x: window.innerWidth / 2 - hpBarWidth() / 2 + hpBarWidth() * pct - SPAWN_INSET + Math.random() * 10 - 5,
        y: window.innerHeight - 35 + Math.random() * 8 - 4,
        p: 0,
        spot: Math.floor(Math.random() * glowPoints.length),
        rgb: a.map((v, i) => v + (b[i] - v) * t),
        amp3: vary(F.amp3, F.ampRnd),
        len2: vary(F.len2, F.lenRnd),
        len3: vary(F.len3, F.lenRnd),
        ph: [2,4].map(v => v + (Math.random() - 0.5) * Math.PI * 2 * F.scatter / 100),
        lean: vary(F.lean, F.leanRnd),
        speed: vary(F.speed, F.speedRnd),
        fade: 0.25 + Math.random() * 0.75,
        start: F.size + (F.size0 - F.size) * (1 - Math.random() * F.sizeRnd / 100),
        stray: Math.random() * 100 < F.strays ? (Math.random() * 2 - 1) * F.strayW : 0,
        rush: 0.3 + Math.random() * 0.5,
      });
    }
  }

  const width2 = F.sway * wander(now);

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = repairBits.length - 1; i >= 0; i--) {

if (gameState.isDead) {
  const b = repairBits[i];
  if (!b.fly) {                        // first moment: remember where it was heading
    const to = glowPoints[b.spot];
    const dist = Math.hypot(to.x - b.x, to.y - b.y) || 1;
    const angle = Math.random() * Math.PI * 2, push = 40 + Math.random() * 160;
    b.fly = {
      x: b.cx ?? b.x, y: b.cy ?? b.y,
      vx: b.vx || 0, vy: b.vy || 0,                             // current motion
      newVx: Math.cos(angle) * push, newVy: Math.sin(angle) * push,   // where it drifts to
      age: 0,
      life: SCATTER_LIFE || (1 - b.p) * dist / b.speed,          // time it still had
      phase: Math.random() * Math.PI * 2,
    };
  }
  const f = b.fly;
  f.age += dt;
  if (f.age >= f.life) { repairBits.splice(i, 1); continue; }
  if (f.age > CARRY_SECONDS) {         // now bend slowly towards the new direction
    const turn = 1 - Math.exp(-dt / TURN_SECONDS);
    f.vx += (f.newVx - f.vx) * turn;
    f.vy += (f.newVy - f.vy) * turn;
  }
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  ctx.fillStyle = ctx.shadowColor = b.col;
  ctx.shadowBlur = 6;
  ctx.globalAlpha = Math.min(1, (f.life - f.age) / 0.3);   // fade at the very end
  ctx.beginPath();
  const len = Math.hypot(f.vx, f.vy) || 1;
  const sway = WAVE_SIZE * Math.min(1, f.age / 0.5)       // eases in, so no sudden jump
           * Math.sin(f.age / WAVE_SECONDS * Math.PI * 2 + f.phase);
  ctx.arc(f.x - f.vy / len * sway, f.y + f.vx / len * sway, b.r, 0, Math.PI * 2);
  ctx.fill();
  continue;
}

    const q = repairBits[i], to = glowPoints[q.spot];   // follows the orb bob
    const dx = to.x - q.x, dy = to.y - q.y;
    const dist = Math.hypot(dx, dy) || 1;
    q.p += Math.max(q.speed / dist, gameState._finishing ? q.rush : 0) * dt;
        timeLeft = Math.max(timeLeft,
      (1 - q.p) / Math.max(q.speed / dist, gameState._finishing ? q.rush : 0));
    if (q.p >= 1) {
      gameState._glowStart ??= now;   // first arrival switches the glow on
      repairBits.splice(i, 1);
      continue;
    }

    const waves = width2 * Math.sin(q.p * dist / q.len2 * Math.PI * 2 + q.ph[0])
                + q.amp3 * Math.sin(q.p * dist / q.len3 * Math.PI * 2 + q.ph[1]);
    const snake = waves * Math.sin(q.p * Math.PI)
                + q.lean * Math.sin(Math.PI * Math.pow(q.p, 0.6));
    const jiggle = q.stray * Math.sin(Math.PI * Math.min(1, q.p / 0.4))
                 * (1 + 0.35 * Math.sin(q.p * 45 + q.ph[0]));
    const side = snake + jiggle;
    const radius = F.size + (q.start - F.size) * Math.pow(1 - Math.min(1, q.p / q.fade), 3);
    const white = Math.min(1, q.p * 1.4);

    ctx.fillStyle = ctx.shadowColor =
      `rgb(${q.rgb.map(v => Math.round(v + (255 - v) * white)).join(',')})`;
    ctx.shadowBlur = 6;
    ctx.globalAlpha = q.p > 0.9 ? (1 - q.p) / 0.1 : 1;
    ctx.beginPath();
    const x = q.x + dx * q.p - dy / dist * side;
    const y = q.y + dy * q.p + dx / dist * side;
    q.vx = q.cx === undefined ? 0 : (x - q.cx) / Math.max(dt, 0.001);
    q.vy = q.cy === undefined ? 0 : (y - q.cy) / Math.max(dt, 0.001);
    q.cx = x;
    q.cy = y;
    q.r = radius;
    q.col = ctx.fillStyle;
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
    const fading = gameState._releasing || gameState._finishing || !(gameState._mend > 0);
  const glowNow = gameState._glow || 0;
  if (fading) {
    gameState._glow = glowNow * (1 - Math.min(1, dt / Math.max(timeLeft, 0.6)));
    if (!repairBits.length) gameState._glowStart = null;
  } else if (gameState._glowStart) {
    gameState._glow = Math.min(1, glowNow + dt / 0.8);   // 0.8 s to full glow
  }
    gameState._bitsInAir = repairBits.length;
  ctx.restore();
}

function drawSpiritOrb(
  w,
  h,
  keys,
  targetCtx = ctx,
  options = {}
) {
  const centerX = w / 2;
  const projectionScale = h / 0.4;
  const {
  side = 'right',
  scaleMult = 1.0,
  glowColor = '#ffd1dc',
  coreColor = '#ffffff',
  fillColor = '#ffd1dc',
  liquidColor = null,
  essenceValue = gameState.essence,
  essenceGoal = gameState.goalEssence || 10,
  breakthroughAnim = 0,
} = options;

  if (player.orb.smoothedZ === undefined) player.orb.smoothedZ = player.z;
  if (player.orb.walkInfluence === undefined) player.orb.walkInfluence = 0;

  let tempo = player.isJumping ? 0.05
    : (player.z < 0.19 && player.orb.smoothedZ > 0.19) ? 0.02 : 0.08;
  player.orb.smoothedZ += (player.z - player.orb.smoothedZ) * tempo;

  let zLag = player.z - player.orb.smoothedZ;
  if (zLag < 0) zLag = 0;
  const maxVisualLag = 0.0012;
  if (zLag > maxVisualLag) zLag = maxVisualLag;
  const verticalLagPixels = zLag * projectionScale * 0.45;

  const ascending = gameState.ascendPhase > 0;
  const isMoving = !ascending && (keys['KeyW'] || keys['KeyS'] || keys['ArrowUp'] || keys['ArrowDown']);
  const targetInfluence = isMoving ? 1.0 : 0.0;

player.orb.walkInfluence += (targetInfluence - player.orb.walkInfluence) * 0.1;

  const {
  bobSpeedMult = 1.0,
  waveShift = 0,
} = options;

const orbTime =
  (Date.now() * 0.002 * bobSpeedMult) + waveShift;

const finalMult =
  1.0 + (player.orb.walkInfluence * 1.5);

const swayX =
  Math.cos(orbTime * 0.6) *
  (0.008 * projectionScale * finalMult);

const swayY =
  Math.sin(orbTime) *
  (0.0085 * projectionScale * finalMult);

  targetCtx.save();
  const sideDir = side === 'left' ? -1 : 1;
  const screenX =
  centerX + (0.11 * projectionScale * sideDir);
  const screenY = h * 0.65;
  if (side === 'left') {
    gameState.redOrbScreenX = screenX + swayX;
    gameState.redOrbScreenY = screenY + swayY - verticalLagPixels;
  }
  if (side === 'right') {
    gameState.whiteOrbScreenX = screenX + swayX;
    gameState.whiteOrbScreenY = screenY + swayY - verticalLagPixels;
    gameState.whiteOrbVirtW   = w;   // always 960
    gameState.whiteOrbVirtH   = h;   // always 540
  }
  targetCtx.translate(screenX + swayX, screenY + swayY - verticalLagPixels);

  const orbRadius = 0.015 * projectionScale * scaleMult;
const grassYellowHex = '#ffb347';
const spiritHex = '#ffd1dc';
const GOAL_ESSENCE = 10;

const progress = Math.min(
  1.0,
  essenceValue / Math.max(1, essenceGoal)
);

const currentColor = lerpColor(
  grassYellowHex,
  fillColor,
  progress
);

const finalLiquidColor =
  liquidColor || currentColor;

  targetCtx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  targetCtx.beginPath();
  targetCtx.arc(0, 0, orbRadius, 0, Math.PI * 2);
    if (!(side === 'right' && gameState.orbBroken)) targetCtx.fill();

  if (breakthroughAnim > 0) {
    const isAscendOrb =
  gameState.ascendPhase === 1 ||
  gameState.ascendPhase === 2;
    const glowOpacity = breakthroughAnim;
    const expansionPulse = isAscendOrb
  ? 1.0
  : 1.0 + Math.sin(breakthroughAnim * Math.PI) * 0.8;
    targetCtx.save();
    targetCtx.shadowBlur =
  isAscendOrb
    ? 28 + Math.sin(Date.now() * 0.0015) * 2
    : (25 + 10 * Math.sin(Date.now() * 0.003)) * expansionPulse;
    targetCtx.shadowColor = glowColor;
    targetCtx.globalAlpha = glowOpacity;
    targetCtx.fillStyle = coreColor;
    targetCtx.beginPath();
    targetCtx.arc(0, 0, orbRadius * 1.1 * expansionPulse, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.fillStyle = finalLiquidColor;
    targetCtx.globalAlpha = glowOpacity * 0.3;
    targetCtx.beginPath();
    targetCtx.arc(0, 0, orbRadius * 2.5 * expansionPulse, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.restore();
  }

  if (essenceValue > 0 && breakthroughAnim < 0.95) {

  targetCtx.save();

  targetCtx.beginPath();
  targetCtx.arc(0, 0, orbRadius, 0, Math.PI * 2);
  targetCtx.clip();

  const fillLevel = 0.1 + progress * 0.9;
  const liquidTop = orbRadius - fillLevel * orbRadius * 2;

  targetCtx.fillStyle = finalLiquidColor;

  targetCtx.beginPath();

  targetCtx.moveTo(-orbRadius - 2, orbRadius + 2);

  for (let lx = -orbRadius - 2; lx <= orbRadius + 2; lx += 1) {

    const wave =
      Math.sin(player.liquidPhase + lx * 0.1) * 4.0;

    targetCtx.lineTo(lx, liquidTop + wave);
  }

  targetCtx.lineTo(orbRadius + 2, orbRadius + 2);

  targetCtx.fill();

  targetCtx.restore();
}


// <<< PARTICLES GO HERE AFTER THE ENTIRE LIQUID BLOCK >>>
if (
  side === 'left' &&
  gameState.ascendParticles.length > 0
) {

  targetCtx.save();
  targetCtx.globalAlpha = 1.0;

  targetCtx.globalCompositeOperation = 'screen';

  const c = gameState.ascendParticleColor || { r: 0, g: 190, b: 255 };

  //let maxAlpha = 0;
//let maxRadius = 0;

  for (const p of gameState.ascendParticles) {

    //if (p.alpha > maxAlpha) maxAlpha = p.alpha;
  //if (p.radius > maxRadius) maxRadius = p.radius;

    const localX =
  p.relativeToOrb
    ? p.x
    : p.x - (screenX + swayX);

const localY =
  p.relativeToOrb
    ? p.y
    : p.y - (screenY + swayY - verticalLagPixels);

    targetCtx.beginPath();

    targetCtx.fillStyle =
      `rgba(${c.r}, ${c.g}, ${c.b}, ${p.alpha})`;

    targetCtx.shadowBlur = 20;

    targetCtx.shadowColor =
      `rgba(${c.r}, ${c.g}, ${c.b}, ${p.alpha})`;

    targetCtx.arc(
      localX,
      localY,
      p.radius,
      0,
      Math.PI * 2
    );

    targetCtx.fill();
  }
//console.log(   "drawing particles",  gameState.ascendPhase,gameState.ascendParticles.length);
//console.log("maxAlpha", maxAlpha, "maxRadius", maxRadius);
//console.log(targetCtx === offscreenCtx);
//console.log( "phase", gameState.ascendPhase, "particles", gameState.ascendParticles.length);
//console.log( 'phase', gameState.ascendPhase, 'alpha', targetCtx.globalAlpha);
//console.log(targetCtx.globalAlpha);
  targetCtx.restore();
}
  

  player.orbWorldX = player.x + Math.sin(player.dir) * 0.044;
  player.orbWorldY = player.y - Math.cos(player.dir) * 0.044;

if (options.side === 'left') {
  window._ascendOrbScreenX = screenX + swayX;
  window._ascendOrbScreenY = screenY + swayY;
}
  if (side === 'right') drawOrbCracks(targetCtx, orbRadius);

  targetCtx.restore();
}

// ===== NEW MONSTER RENDERING FUNCTIONS =====
// Blob shape (from preview canvas)
function _drawBlobShape(ctx, x, y, radius, wobbleStrength, blobWobbleSpeedVal, timeMs,fog, overrideColor = null) {
  const points = [];
  const pointCount = 12;
  const blobSpeed = blobWobbleSpeedVal * 0.00018;

  for (let i = 0; i < pointCount; i++) {
    const angle = (i / pointCount) * Math.PI * 2;
    const squash = Math.sin(timeMs * blobSpeed * 0.55 + i * 0.65) * radius * (wobbleStrength * 0.012);
    const ripple = Math.cos(timeMs * blobSpeed * 2.2 + i * 2.4) * radius * (wobbleStrength * 0.008);
    const pulse = Math.sin(timeMs * blobSpeed * 1.15 + angle * 3.2) * radius * (wobbleStrength * 0.01);
    const drag = Math.sin(timeMs * blobSpeed * 0.32 + angle * 1.1) * radius * (wobbleStrength * 0.006);
    const r = radius + squash + ripple + pulse + drag;
    points.push({ x: x + Math.cos(angle) * r, y: y + Math.sin(angle) * r * 0.82 });
  }

  ctx.fillStyle =
  overrideColor ??
  lerpColor('#000000', '#963C73', fog);
  ctx.beginPath();

  const first = points[0];
  const second = points[1];
  ctx.moveTo((first.x + second.x) / 2, (first.y + second.y) / 2);
  for (let i = 0; i < points.length; i++) {
    const current = points[(i + 1) % points.length];
    const next = points[(i + 2) % points.length];
    ctx.quadraticCurveTo(current.x, current.y, (current.x + next.x) / 2, (current.y + next.y) / 2);
  }
  ctx.closePath();
  ctx.fill();
}

// Tentacle shape (from preview canvas)
// NEW — triangulated strip, no self-intersections
// Tentacle shape — smooth chaikin curves, one isolated path per call
function _drawTentacleShape(ctx, sx, sy, ex, ey, ctrlX, ctrlY, thickness, sway, phase, movementAmount, sizeScale, fog, overrideColor = null) {
  const segments = 28;
  const leftSide = [];
  const rightSide = [];

  for (let i = 0; i <= segments; i++) {
    const p = i / segments;
    const wave1 = Math.sin(p * Math.PI * 2 + phase * 1.4);
    const wave2 = Math.sin(p * Math.PI * 5 + phase * 0.9);
    const movementScale = movementAmount * 0.08 * sizeScale;
    const rootLock = Math.min(1, Math.max(0, (p - 0.08) / 0.92));
    const offset = (wave1 * sway * 0.55 * movementScale + wave2 * sway * 0.22 * movementScale) * rootLock;

    const baseX = (1 - p) * (1 - p) * sx + 2 * (1 - p) * p * ctrlX + p * p * ex;
    const baseY = (1 - p) * (1 - p) * sy + 2 * (1 - p) * p * ctrlY + p * p * ey;
    const tangentX = 2 * (1 - p) * (ctrlX - sx) + 2 * p * (ex - ctrlX);
    const tangentY = 2 * (1 - p) * (ctrlY - sy) + 2 * p * (ey - ctrlY);
    const tangentAngle = Math.atan2(tangentY, tangentX);
    const normalX = Math.cos(tangentAngle + Math.PI / 2);
    const normalY = Math.sin(tangentAngle + Math.PI / 2);

    const x = baseX + normalX * offset;
    const y = baseY + normalY * offset;
    const tipBlendStart = 0.8;

let width;

if (p < tipBlendStart) {
  width =
    (1.8 +
      thickness * Math.pow(1 - p, 1.45) * 0.95)
    * sizeScale;
} else {
  const t = (p - tipBlendStart) / (1 - tipBlendStart);

  const bodyWidth =
    (1.8 +
      thickness * Math.pow(1 - p, 1.45) * 0.95)
    * sizeScale;

  width = bodyWidth * (1 - t * 0.4);
}
    leftSide.push({ x: x + normalX * width, y: y + normalY * width });
    rightSide.push({ x: x - normalX * width, y: y - normalY * width });
  }
  const endTangentX = ex - ctrlX;
const endTangentY = ey - ctrlY;

const endLength = Math.hypot(endTangentX, endTangentY);

if (endLength > 0) {
  const dirX = endTangentX / endLength;
  const dirY = endTangentY / endLength;

  const lastLeft = leftSide[leftSide.length - 1];
  const lastRight = rightSide[rightSide.length - 1];

  const tipX = (lastLeft.x + lastRight.x) * 0.5;
  const tipY = (lastLeft.y + lastRight.y) * 0.5;

  const tipExtension = thickness * sizeScale * 0.15;

  const collapsedTip = {
    x: tipX + dirX * tipExtension,
    y: tipY + dirY * tipExtension,
  };

  leftSide.push(collapsedTip);
  rightSide.push(collapsedTip);
}

  ctx.fillStyle =
  overrideColor ??
  lerpColor('#000000', '#963C73', fog);

  // Draw each segment as its own smooth quad.
  // Smooth each edge using its two neighbouring midpoints as the curve endpoints,
  // with the actual vertex as the quadratic control — same chaikin trick as before,
  // but scoped to one trapezoid at a time so sides can never cross-fill.
  for (let i = 0; i < leftSide.length - 1; i++) {
  const l0 = leftSide[i],     r0 = rightSide[i];
  const l1 = leftSide[i + 1], r1 = rightSide[i + 1];

  const overlap = 0.08;

  const nextL = leftSide[i + 2] ?? l1;
  const nextR = rightSide[i + 2] ?? r1;

  const lMid1 = {
    x: l0.x + (l1.x - l0.x) * (0.5 - overlap),
    y: l0.y + (l1.y - l0.y) * (0.5 - overlap),
  };

  const lMid2 = {
    x: l1.x + (nextL.x - l1.x) * (0.5 + overlap),
    y: l1.y + (nextL.y - l1.y) * (0.5 + overlap),
  };

  const rMid1 = {
    x: r0.x + (r1.x - r0.x) * (0.5 - overlap),
    y: r0.y + (r1.y - r0.y) * (0.5 - overlap),
  };

  const rMid2 = {
    x: r1.x + (nextR.x - r1.x) * (0.5 + overlap),
    y: r1.y + (nextR.y - r1.y) * (0.5 + overlap),
  };

  ctx.beginPath();
  ctx.moveTo(lMid1.x, lMid1.y);
  ctx.quadraticCurveTo(l1.x, l1.y, lMid2.x, lMid2.y);
  ctx.lineTo(rMid2.x, rMid2.y);
  ctx.quadraticCurveTo(r1.x, r1.y, rMid1.x, rMid1.y);
  ctx.closePath();
  ctx.fill();
}
}


function drawTentacles(
  ctx,
  m,
  cx,
  cy,
  wobble,
  radius,
  tentacleMovement,
  sizeScale,
  fogFactor,
  thicknessMultiplier = 1,
  overrideColor = null
) {
  if (!m.tentacles) return;

  for (let i = 0; i < m.tentacles.length; i++) {
    const tentacle = m.tentacles[i];

    const angle = (i / m.tentacles.length) * Math.PI * 2;
    const phase = m.tentaclePhases[i];

    const len =
      radius *
      tentacle.length *
      (1 + Math.sin(phase * 0.5) * 0.34);

    const swayOffset =
      Math.sin(phase * 0.7) *
      tentacle.sway *
      0.1;

    const sx = cx;
    const sy = cy + wobble;

    const ex =
      cx +
      Math.cos(angle) *
      (radius + len);

    const ey =
      cy +
      wobble +
      Math.sin(angle) *
      (radius + len);

    const ctrlX =
      cx +
      (ex - cx) * 0.45 +
      Math.cos(phase * 1.7) *
      swayOffset *
      tentacleMovement *
      sizeScale;

    const ctrlY =
      cy +
      wobble +
      (ey - (cy + wobble)) * 0.45 +
      Math.sin(phase * 1.9) *
      swayOffset *
      tentacleMovement *
      sizeScale;

    _drawTentacleShape(
      ctx,
      sx,
      sy,
      ex,
      ey,
      ctrlX,
      ctrlY,
      tentacle.thickness * thicknessMultiplier,
      tentacle.sway,
      phase,
      tentacleMovement,
      sizeScale,
      fogFactor,
      overrideColor ?? (m.gold && GOLD_TENTACLES.includes(i) ? '#ffb347' : null)
    );
  }
}

const whiteSheet = document.createElement('canvas');   // a hidden drawing surface

function drawWhiteMonster(m, cx, cy, radius, alpha, time, scale_) {
  const s = ctx.getTransform().a, half = radius * 5, white = m.white;
  whiteSheet.width = whiteSheet.height = Math.ceil(2 * half * s);
  const w = whiteSheet.getContext('2d');
  w.setTransform(s, 0, 0, s, 0, 0);

  m.white = 0;                                     // draw it normally first
  drawMonsterOn(w, m, half, half, radius, 1, time, scale_);
  m.white = white;

  w.globalCompositeOperation = 'source-atop';      // paint only over the monster
  w.fillStyle = `rgba(255,255,255,${0.9 * white})`;
  w.fillRect(0, 0, 2 * half, 2 * half);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.shadowColor = '#fff';
  ctx.shadowBlur = 30 * white;
  ctx.drawImage(whiteSheet, cx - half, cy - half, 2 * half, 2 * half);
  ctx.restore();
}

// Draw a single monster (replaces the old drawMonsters logic)
function drawMonsterAt(m, cx, cy, radius, alpha, time, scale_) {
  if (m.white > 0) return drawWhiteMonster(m, cx, cy, radius, alpha, time, scale_);

  const rp = m.renderProps ?? {};
  const vis = m.vis ?? {};
  const sizeScale = radius * 0.01;
  const fogFactor = Math.max(0, Math.min(1, (m.pX - 10) / 10));
  const horizonPink = '#963C73';

  // Wobble effect (for blob)
  const wobble = Math.sin(time * 2 + m.wobblePhase) * radius * 0.08
    + Math.sin(time * 0.002 * 1000 * 0.001) * (vis.wobble ?? 15) * sizeScale;


      const orig = monsters.find(mo => mo.id === m.id);
if (orig) {
orig.actualOnScreen = true;
  orig.screenY = cy + wobble;
}
  // =================================================================
  // 🎯 DYNAMIC OVERLAY SKILL HIT RADII VISUALIZER (PERFECTLY SYNCED)
  // =================================================================
  m._debugRadius = radius;
  const original2 = monsters.find(m2 => m2.id === m.id);
if (original2) original2.screenY = cy + wobble;

  if (typeof SHOW_ARROW_HIT_RADII !== 'undefined' && SHOW_ARROW_HIT_RADII) {
  const activeArrow = projectiles.find(p => p.type === 'arrow' && !p.hitDealt);
  
  ctx.save();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = alpha * 0.6;

  const screenHitRadius  = radius * ARROW_HIT_RADIUS_MULT;
  const screenCritRadius = radius * ARROW_CRIT_RADIUS_MULT;

  if (activeArrow && m.onScreen) {
    //console.log(`[RENDER] center=(${cx.toFixed(0)},${(cy+wobble).toFixed(0)}) drawnHitR=${screenHitRadius.toFixed(1)} drawnCritR=${screenCritRadius.toFixed(1)}`);
  }

  ctx.strokeStyle = '#ff3355';
  ctx.lineWidth = 1.5;
  //ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(cx, cy + wobble, screenHitRadius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 2;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(cx, cy + wobble, screenCritRadius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

  ctx.save();
  ctx.globalAlpha = alpha;

  // =================================================================
  // 🌟 TENTACLE CONTOUR GLOW ENGINE
  // =================================================================
 

  // ── 1. DRAW TENTACLES FIRST (Inherit contour glow flags) ──
  const tentacleMovement = m.animTentacleMovement ?? rp.tentacleMovement ?? vis.tentacleMovement ?? 11;
 if (m.hitFlashTimer > 0) {
  ctx.save();

  const duration = m.lastHitWasCrit ? 32 : 12;

  const progress = 1 - (m.hitFlashTimer / duration);

  const flashColor = m.lastHitWasCrit
    ? lerpColor('#ff1122', '#ffb347', progress)
    : '#ff1122';

  ctx.globalAlpha = 1.25 * (m.hitFlashTimer / duration);

  drawTentacles(
    ctx,
    m,
    cx,
    cy,
    wobble,
    radius,
    tentacleMovement,
    sizeScale,
    fogFactor,
    3.9,
    flashColor
  );

  ctx.restore();
}

  drawTentacles(
  ctx,
  m,
  cx,
  cy,
  wobble,
  radius,
  tentacleMovement,
  sizeScale,
  fogFactor
);






  // Clear shadow configuration states cleanly before the body renders
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';

  // ── 2. DRAW BLOB BODY (Clean, no glow bleeding) ──
  const blobRadius = (rp.blobSize ?? vis.blobSize ?? 70) * (radius * 0.01);
  const blobWobble = rp.blobWobble ?? vis.blobWobble ?? 10;
  const blobWobbleSpd = 30;
  //const blobWobbleSpd = m.animBlobWobbleSpeed ?? rp.blobWobbleSpeed ?? vis.blobWobbleSpeed ?? 14;
  _drawBlobShape(ctx, cx, cy + wobble, blobRadius, blobWobble, blobWobbleSpd, time * 1000, fogFactor,);
 
 if (m.hitFlashTimer > 0) {
  ctx.save();

  const duration = m.lastHitWasCrit ? 32 : 12;

  const progress = 1 - (m.hitFlashTimer / duration);

  const flashColor = m.lastHitWasCrit
    ? lerpColor('#ff1122', '#ffb347', progress)
    : '#ff1122';

  ctx.globalAlpha = 0.0 * (m.hitFlashTimer / duration);

  _drawBlobShape(
    ctx,
    cx,
    cy + wobble,
    blobRadius * 1.05,
    blobWobble,
    blobWobbleSpd,
    time * 1000,
    fogFactor,
    flashColor
  );

  ctx.restore();
}



  // ── 3. DRAW SPOTS ──
  if (m.spots) {
    const spotMovement = m.animSpotMovement ?? rp.spotMovement ?? vis.spotMovement ?? 6;
    const spotSizeNow = rp.spotSize ?? vis.spotSize ?? 5;

    for (const spot of m.spots) {
      const movementStrength = spotMovement * 0.01;
      const drift = Math.sin(time * 1000 * spot.speed + spot.offset) * radius * movementStrength * spot.movement * sizeScale;
      const localAngle = spot.angle + Math.sin(time * 1000 * spot.speed * 0.7 + spot.offset) * (0.12 + movementStrength * 2.4);
      const localDistance = radius * (spot.distance + drift / radius);

      const px = cx + Math.cos(localAngle) * localDistance;
      const py = cy + wobble + Math.sin(localAngle) * localDistance * 0.72;

      const alphaWave = (Math.sin(time * 1000 * spot.alphaSpeed + spot.alphaPhase) + 1) * 0.5;
      const a = spot.alphaMin + alphaWave * (1 - spot.alphaMin);
      const scaledRadius = spot.radius * (spotSizeNow / (vis.spotSize ?? 5)) * sizeScale;

      const g = m.gold ? (m.reveal || 0) : 0;    // 0 = normal, 1 = fully gold
      const baseSpotColor = '#' + [138 + 117 * g, 96 + 83 * g, 108 - 37 * g]
        .map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
      const foggedSpotColor = lerpColor(baseSpotColor, horizonPink, fogFactor);
      
      ctx.fillStyle = foggedSpotColor; 
      ctx.globalAlpha = alpha * a; 
      ctx.beginPath();
      ctx.arc(px, py, Math.max(0.5, scaledRadius), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();

  // =================================================================
  // 📊 HEALTH BAR INTERFACE CONTAINER
  // =================================================================
  const showHealthBar = m.aggroed || (typeof m.hpFlashTimer === 'number' && m.hpFlashTimer > 0);

  if (showHealthBar && m.hp > 0) {
    const playerProjScale = VIRT_H / PLAYER_DEPTH; 
    const worldBarW = 160 / playerProjScale; 
    const barW = worldBarW * scale_; 
    const barH = barW * (8 / 160); 
    
    const barX = cx - barW / 2;
    const barY = cy - radius * 1.1 + wobble;
    const hpPct = m.hp / m.maxHp;

    ctx.save();
    ctx.shadowBlur = 0; 
    ctx.globalAlpha = alpha * 0.85;

    const bgPadding = barH * 0.25;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); 
    ctx.roundRect(barX - bgPadding, barY - bgPadding, barW + (bgPadding * 2), barH + (bgPadding * 2), barH * 0.5); 
    ctx.fill();

    const COLOR_HEALTHY  = '#363d72';
    const COLOR_WARNING  = '#7f3c68';
    const COLOR_CRITICAL = '#ff3344';

    let mColor;
    if (hpPct > 0.5) {
      const t = (hpPct - 0.5) * 2;
      mColor = lerpColor(COLOR_WARNING, COLOR_HEALTHY, t);
    } else {
      const t = hpPct * 2;
      mColor = lerpColor(COLOR_CRITICAL, COLOR_WARNING, t);
    }

    ctx.shadowBlur = 6 * (barH / 8);
    ctx.shadowColor = mColor;
    ctx.fillStyle = mColor;
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW * hpPct, barH, barH * 0.35);
    ctx.fill();
    ctx.restore();
  }
 // monsters.forEach(m => { m.screenX = undefined; m.screenY = undefined; });
//console.log('[RESET] onScreen cleared');
}

//action lines for dash
function drawDashActionLines(keys) {
  const isDashing = !!gameState.skillActive['dash'];
  if (!isDashing) return;

  const isMoving = player.walkFactor && player.walkFactor > 0.1;
  if (!isMoving) return;

  const rw = canvas.width;
  const rh = canvas.height;

  const view = typeof getViewport === 'function' ? getViewport() : { scale: 1, offX: 0, offY: 0 };
  const scale = view.scale;

  // Track the head coordinate perfectly
  const centerX = kyoFocusPoint.x !== 0 ? kyoFocusPoint.x : (rw / 2);
  const centerY = kyoFocusPoint.y !== 0 ? kyoFocusPoint.y : ((rh / 2) - (45 * scale));

  // 🌟 RELIABLE WORLD-SPACE STATE SYNC:
  // Since physics.js updates player.z uniformly now, this trigger is 100% accurate!
  const isJumping = player.z && player.z > (PLAYER_DEFAULT_Z + 0.01); 
  
  // Smoothly morph values
  const targetLerp = isJumping ? 1.0 : 0.0;
  currentJumpLerp += (targetLerp - currentJumpLerp) * 0.15; 

  // Hard clamp baseline when flat on ground to prevent memory leaks
  if (!isJumping && currentJumpLerp < 0.01) {
    currentJumpLerp = 0;
  }
  
  // Clean, fast, linear transformations (Curves omitted for maximum performance)
  const thicknessBoost = 0.1 + 5.5 * currentJumpLerp;     
  const dynamicWiggle  = 0.008 + 0.002 * currentJumpLerp; 
  const dynamicAlpha   = 0.35 - 0.335 * currentJumpLerp;   
  const lengthMultiplier = 5.6 - 0.4 * currentJumpLerp;   

  const jitterTime = Date.now() * 0.018; 
  const morphTime = Date.now() * 0.005; 
  const lineCount = 50; 

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0); 
  ctx.globalCompositeOperation = 'source-over'; 
  ctx.globalAlpha = dynamicAlpha; 

  for (let i = 0; i < lineCount; i++) {
    const gapSeed = Math.sin(i * 437.21) * 4.4; 
    const baseAngle = (i / lineCount) * Math.PI * 2 + gapSeed;
    
    const wiggleAngle = Math.sin(jitterTime + i * 5.3) * dynamicWiggle; 
    const angle = baseAngle + wiggleAngle;

    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    const rawSeed = Math.abs(Math.sin(i * 729.45));
    const distributionSeed = Math.pow(rawSeed, 0.5); 
    const individualFluctuation = Math.sin(morphTime + i * 3.1) * (180 * distributionSeed);

    const targetBuffer = distributionSeed > 0.80 ? 130 : 380 + ((1.0 - distributionSeed) * 350); 
    const innerRadius = (targetBuffer + Math.sin(jitterTime * 1.5 + i) * 15) * scale;
    
    const startX = centerX + cos * innerRadius;
    const startY = centerY + sin * innerRadius;

    const maxScreenStretch = Math.max(rw, rh) * lengthMultiplier;
    const minLineLength = 20 * scale;
    const variableLength = minLineLength + (maxScreenStretch * distributionSeed) + (individualFluctuation * scale);
    
    const endX = centerX + cos * (innerRadius + variableLength);
    const endY = centerY + sin * (innerRadius + variableLength);

    const grad = ctx.createLinearGradient(startX, startY, endX, endY);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.0)');  
    const coreStop = 0.03 + (0.08 * distributionSeed);
    grad.addColorStop(coreStop, 'rgba(255, 255, 255, 0.45)'); 
    grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.5)');  
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)'); 

    ctx.lineWidth = (0.01 + (distributionSeed * 2.5) + thicknessBoost) * scale;
    ctx.strokeStyle = grad;
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
  }

  ctx.restore();
}

// ===== UPDATED DRAW FUNCTION (ONLY MONSTER INTEGRATION CHANGED) =====
export function draw(keys) {

  // 🌟 DYNAMIC VIEWPORT SCALING (No longer hardcoded to 960x540)
  const rw = canvas.width;
  const rh = canvas.height;
  const rawHorizon = rh / 2;

  // Sky and ground gradients (Using actual canvas size)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, rawHorizon);
  skyGrad.addColorStop(0, '#2e1a47');
  skyGrad.addColorStop(0.7, '#8c3a7d');
  skyGrad.addColorStop(1, '#ff5a8a');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, rw, rawHorizon);

  // Clouds scale to virtual space bounds
  if (showCloudLayers){
  const CLOUD_SCALE  = 0.5; // tweak this — lower = more zoomed out
  const cloudAspect  = (rw / rh) / (16 / 9);
  const howClose16x9 = Math.min(cloudAspect, 1 / cloudAspect);
  const cloudZoom    = CLOUD_SCALE * (1 - (howClose16x9 * -0.55));
  const CLOUD_OFFSET_Y = 80; // positive = down, negative = up
  drawCloudLayers(rw, rh, Date.now() * 0.001, cloudZoom, CLOUD_OFFSET_Y);
  }

  const gndGrad = ctx.createLinearGradient(0, rawHorizon, 0, rh);
  gndGrad.addColorStop(0, '#36407a');
  gndGrad.addColorStop(1, '#110c1f');
  ctx.fillStyle = gndGrad;
  ctx.fillRect(0, rawHorizon, rw, rh - rawHorizon);

  // Use your standard getViewport scale to keep sprite sizes proportionate
  const { scale, offX, offY } = getViewport();
  ctx.save();
  ctx.translate(Math.round(offX), Math.round(offY));
  ctx.scale(scale, scale);

  
  if (draw_groundnoise) drawGroundNoise(VIRT_W, VIRT_H);

  const camX = player.x - Math.cos(player.dir) * PLAYER_DEPTH;
  const camY = player.y - Math.sin(player.dir) * PLAYER_DEPTH;
  const cosDir = Math.cos(-player.dir);
  const sinDir = Math.sin(-player.dir);

  // Integrate elements for depth sorting
  const allWorldItems = [
    ...worldObjects,
    ...fireflies.map(f => ({
      x: f.x + Math.sin(Date.now() * 0.001 + f.offset) * 2,
      y: f.y + Math.cos(Date.now() * 0.001 + f.offset) * 2,
      z: f.z + Math.sin(Date.now() * 0.0005 + f.offset) * 0.5,
      type: 'firefly',
   })),
    ...(gameState.monstersActive ? monsters.map(m => ({ ...m, type: '__monster__' })) : [])
    // 🌟 CLEANED OUT: Removing the duplicate raw projectiles.map here handles type sorting cleanly!
  ];

  const projected = allWorldItems
    .map(obj => {
      let dx = obj.x - camX;
      let dy = obj.y - camY;
      if (dx > MAP_SIZE / 2) dx -= MAP_SIZE;
      if (dx < -MAP_SIZE / 2) dx += MAP_SIZE;
      if (dy > MAP_SIZE / 2) dy -= MAP_SIZE;
      if (dy < -MAP_SIZE / 2) dy += MAP_SIZE;
      const pX = dx * cosDir - dy * sinDir;
      const pY = dx * sinDir + dy * cosDir;
      return { ...obj, pX, pY };
    })
.filter(obj => obj.type === '__monster__' ? obj.pX < 120 : obj.pX > 0.1 && obj.pX < 120);

  const allItems = [
    ...projected,
    { type: '__player__', pX: PLAYER_DEPTH },
    { type: '__vortex_back__', pX: PLAYER_DEPTH + 0.003 }, // just behind player
  ];

  projectiles.forEach(p => {
    let dx = p.x - camX;
    let dy = p.y - camY;
    if (dx > MAP_SIZE / 2) dx -= MAP_SIZE;
    if (dx < -MAP_SIZE / 2) dx += MAP_SIZE;
    if (dy > MAP_SIZE / 2) dy -= MAP_SIZE;
    if (dy < -MAP_SIZE / 2) dy += MAP_SIZE;

    const pX = dx * cosDir - dy * sinDir;
    const pY = dx * sinDir + dy * cosDir;

    // 🚨 DEBUG ALERTS STAGE 1: Check memory array tracking values
    if (p.type === 'arrow') {
      //console.log(`%c[Memory Check] Active Arrow found! World Pos: (${p.x.toFixed(1)}, ${p.y.toFixed(1)}) | Depth pX: ${pX.toFixed(2)}`, "color: #00ffff; font-weight: bold;");
    }

    allItems.push({ 
      depth: pX, 
      type: 'skill_projectile', 
      pX, 
      pY, 
      projectile: p,
      z: p.z || 0 // 🌟 FIX: Bridge the arrow's height directly into the layout element!
    });
  });

if (gameState.gameOver && gameState.isDead) {
  allItems.push(...spiritItems());
  if (ghostView.on) allItems.push({ type: '__ghost__', pX: ghostView.depth });
}

  allItems.sort((a, b) => {
  let depthA = a.pX;
  let depthB = b.pX;

  if (a.type === 'skill_projectile' && a.projectile?.type === 'lightning') depthA = PLAYER_DEPTH + 0.001;
  if (b.type === 'skill_projectile' && b.projectile?.type === 'lightning') depthB = PLAYER_DEPTH + 0.001;

  // Collapse all monsters to just behind the arrow, preserving their relative order
  if (a.type === 'monster') depthA = Math.max(a.pX, PLAYER_DEPTH + 0.002);
  if (b.type === 'monster') depthB = Math.max(b.pX, PLAYER_DEPTH + 0.002);

  // Arrow always in front of monsters, behind player
  if (a.type === 'skill_projectile' && a.projectile?.type === 'arrow') depthA = PLAYER_DEPTH + 0.001;
  if (b.type === 'skill_projectile' && b.projectile?.type === 'arrow') depthB = PLAYER_DEPTH + 0.001;

  return depthB - depthA;
});

  // 🌟 FIXED MATHEMATICAL PROJECTIONS FOR THE VIEWPORT
  const playerProjScale = VIRT_H / PLAYER_DEPTH; 
  const playerGroundY = (VIRT_H / 2) + (player.z * playerProjScale);


let lightningRenderedThisFrame = false;


// ── MAGIC CIRCLE ─────────────────────────────────────────────
let vortexRealCX = 0, vortexRealCY = 0, vortexRB = 0, vortexReady = false;

if (gameState.ascendPhase >= 1) {
  
  const { scale, offX, offY } = getViewport();
  
  const camX   = player.x - Math.cos(player.dir) * PLAYER_DEPTH;
  const camY   = player.y - Math.sin(player.dir) * PLAYER_DEPTH;
  const cosDir = Math.cos(-player.dir);
  const sinDir = Math.sin(-player.dir);
  const fovF   = VIRT_W / (2 * Math.tan(FOV / 2));

  const WORLD_R = 0.2;
  let dx = player.x - camX, dy = player.y - camY;
  const pX = dx * cosDir - dy * sinDir;
  const pY = dx * sinDir + dy * cosDir;

  if (pX > 0.05) {
    const centerVX = (VIRT_W / 2) + (pY / pX) * fovF;
    const centerVY = (VIRT_H / 2) + (player.z * (VIRT_H / pX));

    // Project right point → screen width radius (rB)
    let rdx = (player.x - Math.sin(player.dir) * WORLD_R) - camX;
    let rdy = (player.y + Math.cos(player.dir) * WORLD_R) - camY;
    const rpX = rdx * cosDir - rdy * sinDir;
    const rpY = rdx * sinDir + rdy * cosDir;
    const rightVX = (VIRT_W / 2) + (rpY / rpX) * fovF;
    const rightVY = (VIRT_H / 2) + (player.z * (VIRT_H / rpX));

    // Project forward point → screen depth radius (rA)
    let fdx = (player.x + Math.cos(player.dir) * WORLD_R) - camX;
    let fdy = (player.y + Math.sin(player.dir) * WORLD_R) - camY;
    const fpX = fdx * cosDir - fdy * sinDir;
    const fpY = fdx * sinDir + fdy * cosDir;
    const fwdVX = (VIRT_W / 2) + (fpY / fpX) * fovF;
    const fwdVY = (VIRT_H / 2) + (player.z * (VIRT_H / fpX));

    const screenRadius = Math.hypot(rightVX - centerVX, rightVY - centerVY); // rB
    const rA = Math.hypot(fwdVX - centerVX, fwdVY - centerVY) * scale;
    const rB = screenRadius * scale;
    const tilt = rA / (rB || 1); // ← now computed after everything it needs

    const at = gameState.ascendTimer;
    const ap = gameState.ascendPhase;
    const intensity = 1.0;
    const realCX = centerVX * scale + offX;
    const realCY = centerVY * scale + offY;
    const realR  = rB; // already in real canvas pixels

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'screen';

    const floodT = Math.min(1, at / 180);

    if (ap === 3 && floodT < 1) {
      drawMagicCircle2Flood(ctx, realCX, realCY, realR, {
        color: '#ff6a72',
        colorW: '#ffffff',
        showText: true,
        tilt,
      }, floodT);
    } else if (ap >= 3 && ap < 6){
      drawMagicCircle2(ctx, realCX, realCY, realR, {
        alpha: intensity,
        color: '#ff6a72',
        colorW: '#ffffff',
        showText: true,
        tilt,
        time: performance.now() / 1000,
        skipMask: gameState.ascendPhase >= 3,
      });
    } else if (ap === 6) {
      drawMagicCircleShatter(
        ctx, realCX, realCY, realR, tilt, Math.min(1, at / SHATTER_FRAMES),
        (c, x, y) => drawMagicCircle2(c, x, y, realR, {
          alpha: intensity,
          color: '#ff6a72',
          colorW: '#ffffff',
          showText: true,
          tilt: 1,                       // flat snapshot - the shatter applies the squish itself
          time: performance.now() / 1000,
          skipMask: true,
        })
      );
    }
    if (ap !== 6) shatterReady = false;   // re-snapshot next time phase 6 runs
    if (ap >= 4 && ap < 6) prepareMagicCircleShatter(realR);   // pre-build shards while the vortex runs

    if (ap >= 1 ) {
      tickAscendPool(realCX, realCY, tilt, realR,);
      const c = { r: 255, g: 106, b: 114 };
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'screen';
      for (const p of gameState.ascendPoolParticles) {
        ctx.beginPath();
        ctx.fillStyle   = `rgba(${c.r},${c.g},${c.b},${p.alpha})`;
        ctx.shadowBlur  = 20;
        ctx.shadowColor = `rgba(${c.r},${c.g},${c.b},${p.alpha})`;
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (ap === 3){
    drawMagicCircleParticles(ctx, realCX, realCY, realR, intensity,);
    }

   

  // ── store for sentinels, while realCX etc. are still in scope ──
  vortexRealCX = realCX;
  vortexRealCY = realCY;
  vortexRB     = rB;
  vortexReady  = true;
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }
}






  // Render everything inside the un-choked scaling context
  allItems.forEach(obj => {
    if (obj.type === '__ghost__') {
  drawGhostInWorld(ctx, drawMonsterOn);
  return;
}
  if (obj.type === '__spirit__') { drawSpirit(ctx, obj.spirit); return; }

    // ── PLAYER RENDERING DELEGATION ──────────────────────────────
    if (obj.type === '__player__') {
      const isStealth = !!gameState.skillActive['stealth'];
      const isHealing = !!gameState.skillActive['heal'];
      
      // Pass both states down so drawKyo handles smooth canvas composite interpolation
      if (gameState.isDead || gameState.isReviving) {
        gameState._kyoGroundY = playerGroundY;
        const kx = VIRT_W / 2 + kyoOffset.x, ky = playerGroundY + kyoOffset.y;
        if (gameState.gameOver && kyoOffset.t > 0)
        drawKyoDroop(ctx, kx, ky, playerProjScale, kyoOffset.t);
        else
        drawKyoHeap(kx, ky, playerProjScale);
      } else {
        drawKyo(VIRT_W, VIRT_H, playerGroundY, playerProjScale, keys, isStealth, isHealing);
      }
      return;
    }

    const scale_ = VIRT_H / obj.pX;
    const screenX = (VIRT_W / 2) + (obj.pY / obj.pX) * (VIRT_W / (2 * Math.tan(FOV / 2)));
    const horizonOffset = player.z * scale_;
    const objBaseY = (VIRT_H / 2) + horizonOffset - ((obj.z || 0) * scale_);
    const spriteHeight = scale_ * (obj.size || 0);
    const fogFactor = Math.max(0, Math.min(1, (obj.pX - 25) / 10));

    ctx.globalAlpha = 1.0;


if (obj.type === '__vortex_back__') {
  if (gameState.ascendPhase >= 4 && gameState.ascendPhase <= 6 && vortexReady) {

    const t      = performance.now() / 1000;
    const phaseT = Math.min(1, gameState.ascendTimer / 120);

    ctx.save();
ctx.setTransform(1, 0, 0, 1, 0, 0);
ctx.globalCompositeOperation = 'screen';

// squish and reposition
const VORTEX_SCALE_X = 0.85;  // width squeeze, tune freely
const VORTEX_OFFSET_Y = -12;  // move up, tune freely

ctx.translate(vortexRealCX, vortexRealCY + VORTEX_OFFSET_Y);
ctx.scale(VORTEX_SCALE_X, 1);
ctx.translate(-vortexRealCX, -(vortexRealCY + VORTEX_OFFSET_Y));

drawAscendVortexBack(ctx, vortexRealCX, vortexRealCY + VORTEX_OFFSET_Y, vortexRB, { time: t, phaseT, alpha: circleBreakFade(), spawn: gameState.ascendPhase < 5 || (gameState.ascendPhase === 5 && gameState.ascendTimer < VORTEX_STOP) });

ctx.restore();
  }
  return;
}


// ── 2. NEW: SKILL PROJECTILES (ARROW / LIGHTNING FLOOR) ─────────

    // ── 2. NEW: SKILL PROJECTILES (ARROW / NATIVE LIGHTNING) ─────────
    if (obj.type === 'skill_projectile') {
      const p = obj.projectile;



      /// Arrow
      /// Arrow
/// Arrow
if (p && p.type === 'arrow') {
  const progress = p.currentTick / p.maxTicks;

  const spawnVX = VIRT_W / 2;
  const spawnVY = VIRT_H * 0.65;

  const arcHeight = p.peakJumpHeight * VIRT_H * 0.5;

  // Helper: get screen position at any progress value along the arc
  function arcPosAt(t) {
    const bx = spawnVX + (p.targetVX - spawnVX) * t;
    const by = spawnVY + (p.targetVY - spawnVY) * t;
    const arc = Math.sin(t * Math.PI) * arcHeight;
    return { x: bx, y: by - arc };
  }

  const head = arcPosAt(progress);

  const TAIL_SEGMENTS = 38;
  const TAIL_PROGRESS_SPAN = 0.85; // how far back along progress the tail reaches

  ctx.save();

  for (let t = 0; t < TAIL_SEGMENTS; t++) {
    const frac = t / TAIL_SEGMENTS;           // 0 = head, 1 = tail end
    const sampleProgress = Math.max(0, progress - frac * TAIL_PROGRESS_SPAN);
    const pos = arcPosAt(sampleProgress);

    const alpha = (1.0 - frac) * 0.85;
    const radius = 6 * (1.0 - frac * 0.85);

    ctx.globalAlpha = alpha;
    ctx.shadowBlur = 20 * (1.0 - frac);
    ctx.shadowColor = '#ff5a8a';
    ctx.fillStyle = t === 0 ? '#ffffff' : (frac < 0.3 ? '#ffdaa6' : '#ff7eb3');
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, Math.max(0.5, radius), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  return;
}
      // Exit out safely so it doesn't accidentally run lightning code below it!


      /// Lightning
      else if (p.type === 'lightning') {
        if (window.DEBUG_FREEZE_LIGHTNING) {
          p.timer = p.timer !== undefined ? p.timer : 15;
          obj.timer = 15;
        }

        // ⏱️ SLOW MOTION & TIMING CONTROLS:
        // totalDuration = Artificial duration. Higher number = slower animation speed.
        // totalFramesCount = Set to 12 so we read every single file in your cache!
        const totalDuration = 90; 
        const totalFramesCount = 12; 

        const currentTimer = (p.timer !== undefined) ? p.timer : 0;
        const elapsed = totalDuration - currentTimer;
        
        // 🎯 NEW MATH: Map the timer smoothly across all 12 indices (0 to 11)
        let frameIndex = Math.floor((elapsed / totalDuration) * totalFramesCount);
        
        // If frozen in debug mode, lock to the last frame (index 11)
        if (window.DEBUG_FREEZE_LIGHTNING) frameIndex = totalFramesCount - 1;
        
        // Clamp the index between 0 and 11 so it never looks for a missing array slot
        const finalIndex = Math.max(0, Math.min(frameIndex, totalFramesCount - 1));

        // Proportional viewport size logic
      // Lightning size (both still change as you walk)
const renderWidth  = scale_ * 20;  // bigger = fatter
const renderHeight = scale_ * 10;  // bigger = taller

        const drawX = screenX - (renderWidth / 2);
        const drawY = objBaseY - renderHeight; 

        const cachedAsset = svgImageCache[finalIndex];
        
        ctx.save();
        if (cachedAsset && cachedAsset.image && cachedAsset.image.complete) {
          ctx.drawImage(cachedAsset.image, drawX, drawY, renderWidth, renderHeight);
        } else {
          ctx.fillStyle = "rgba(0, 255, 255, 0.4)";
          ctx.fillRect(drawX, drawY, renderWidth, renderHeight);
          
          if (cachedAsset && cachedAsset.image) {
            cachedAsset.image.onload = () => {};
          }
        }
        ctx.restore();

        if (window.DEBUG_FREEZE_LIGHTNING) {
          if (p.timer <= 1) p.timer = 15;
          if (obj.timer <= 1) obj.timer = 15;
        }
      }

      return; 
    }

    if (obj.type === 'tree') {
      if (showTree){
      drawSVGTree(screenX, objBaseY, spriteHeight, obj.palette, Date.now() * 0.001, obj.seed, fogFactor);
      }
    } else if (obj.type === 'foreground_trunk') {

  const trunkW              = Math.min(spriteHeight / 6, scale_ * 0.8);
  const trunkPhysicalHeight = 2000;

  const horizonPink         = '#963C73';
  const trunkBaseColor      = '#0a0712';
  const horizonlightPurple  = '#2E183C';
  const horizonmiddlePurple = '#662E67';

  // IMPORTANT:
  // Use the actual visible screen top in local canvas space.
  // This preserves the cinematic fog gradient.
  const screenTopInLocal =
    ctx.getTransform().inverse().transformPoint({ x: 0, y: 0 }).y;

  const finalBase =
    lerpColor(trunkBaseColor, horizonPink, fogFactor);

  const middleColor =
    lerpColor(trunkBaseColor, horizonmiddlePurple, fogFactor);

  const finalTop =
    lerpColor(trunkBaseColor, horizonlightPurple, fogFactor);

  const grad = ctx.createLinearGradient(
    0,
    objBaseY,
    0,
    screenTopInLocal
  );

  grad.addColorStop(0,   finalBase);
  grad.addColorStop(0.5, middleColor);
  grad.addColorStop(1,   finalTop);

  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.rect(
    screenX - trunkW / 2,
    objBaseY,
    trunkW,
    -trunkPhysicalHeight
  );

  ctx.fill();
} else if (obj.type === 'grass') {
      ctx.strokeStyle = applyFog(obj.color, fogFactor);
      ctx.lineWidth = Math.max(1.4, 5 / obj.pX);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(screenX, objBaseY);
      ctx.quadraticCurveTo(screenX + Math.sin(Date.now() * 0.001 + obj.x) * (spriteHeight * 0.4), objBaseY - spriteHeight / 2, screenX, objBaseY - spriteHeight);
      ctx.stroke();
    } else if (obj.type === 'cloud_puff') {
      drawCloudPuff(screenX, objBaseY, spriteHeight, obj.seed, VIRT_W, fogFactor, Date.now() * 0.001);
    } else if (
  obj.type === 'essence' ||
  obj.type === 'red_essence' ||
  obj.type === 'firefly'
) {

  const glow =
    obj.type === 'red_essence'
      ? '#ffd1dc'
      : obj.type === 'essence'
      ? '#ffd1dc'
      : '#fff9c4';

  const fill =
    obj.type === 'red_essence'
      ? 'rgba(255, 99, 99, 0.55)'
      : '#fff';

  const floatOffset =
    (obj.type === 'essence' || obj.type === 'red_essence')
      ? (
          spriteHeight * 0.5 +
          Math.sin(Date.now() * 0.003 + obj.phase) *
          (spriteHeight * 0.15)
        )
      : 0;

  ctx.save();

  const scale = obj.collectScale ?? 1;

  const essenceRadius = Math.max(
    1,
    (spriteHeight / 2) * scale
  );

  ctx.shadowBlur =
    (obj.type === 'red_essence'
      ? 24
      : obj.type === 'essence'
      ? 10
      : 6) * scale;

  ctx.shadowColor = glow;
  ctx.fillStyle = fill;

  ctx.globalAlpha = scale;

  const sx = screenX;
  const sy = objBaseY - floatOffset;
//console.log('render id', obj.id);
//console.log( 'render',obj.type,obj.id);
//console.log('render stamp',obj.type,sx, sy);
  obj._lastScreenX = sx;
  obj._lastScreenY = sy;
 // if (obj.type === 'essence') { console.log('render stamp', sx, sy);}

  ctx.beginPath();
  ctx.arc(
    sx,
    sy,
    essenceRadius,
    0,
    Math.PI * 2
  );
  ctx.fill();

  ctx.globalAlpha = 1;
  ctx.restore();
} else if (obj.type === '__monster__') {
  const effectivePX = Math.max(0.3, obj.pX);
  const scale_ = VIRT_H / effectivePX;
  const screenX = (VIRT_W / 2) + (obj.pY / effectivePX) * (VIRT_W / (2 * Math.tan(FOV / 2)));
  const horizonOffset = player.z * scale_;
  const objBaseY = (VIRT_H / 2) + horizonOffset - ((obj.z || 0) * scale_);
  const radius = scale_ * obj.size;

  const original = monsters.find(m => m.id === obj.id);
if (original) {
  original.screenX = screenX;
  original.pX = obj.pX;
  original.screenRadius = radius;
      original.actualOnScreen = false; // ← reset here
}

  if (obj.pX > 60) return; // ← moved to after screen data is written

  if (obj.pX > 0.2) {
    drawMonsterAt(obj, screenX, objBaseY, radius, Math.max(0.3, 1 - fogFactor * 0.7), Date.now() * 0.001, scale_);
  }
}
  });


  if (SHOW_HITBOXES) drawDebugHitboxes(projected, VIRT_W, VIRT_H);

  ctx.restore(); // 🌟 Exit scaling cleanly before rendering UI

//particles on magic circle
if (gameState.ascendPhase >= 3) {
  const { scale, offX, offY } = getViewport();

  const camX   = player.x - Math.cos(player.dir) * PLAYER_DEPTH;
  const camY   = player.y - Math.sin(player.dir) * PLAYER_DEPTH;
  const cosDir = Math.cos(-player.dir);
  const sinDir = Math.sin(-player.dir);
  const fovF   = VIRT_W / (2 * Math.tan(FOV / 2));

  const WORLD_R = 0.2;
  const dx = player.x - camX, dy = player.y - camY;
  const pX = dx * cosDir - dy * sinDir;
  const pY = dx * sinDir + dy * cosDir;

  if (pX > 0.05) {
    const centerVX = (VIRT_W / 2) + (pY / pX) * fovF;
    const centerVY = (VIRT_H / 2) + (player.z * (VIRT_H / pX));

    const rdx = (player.x - Math.sin(player.dir) * WORLD_R) - camX;
    const rdy = (player.y + Math.cos(player.dir) * WORLD_R) - camY;
    const rpX = rdx * cosDir - rdy * sinDir;
    const rpY = rdx * sinDir + rdy * cosDir;
    const rightVX = (VIRT_W / 2) + (rpY / rpX) * fovF;
    const rightVY = (VIRT_H / 2) + (player.z * (VIRT_H / rpX));

    const rB   = Math.hypot(rightVX - centerVX, rightVY - centerVY) * scale;
    const at   = gameState.ascendTimer;
    const ap   = gameState.ascendPhase;
    const intensity = 1.0;

    const realCX = centerVX * scale + offX;
    const realCY = centerVY * scale + offY;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'screen';
    drawMagicCircleParticles(ctx, realCX, realCY, rB, intensity * circleBreakFade(), 1.0, { spawn: ap < 6 });   // phase 6: no new particles, existing ones run out
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();

 if (ap >= 4 && ap <= 6) {
  const t      = performance.now() / 1000;
  const phaseT = Math.min(1, gameState.ascendTimer / 120);

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'screen';

  // ── Hat clip mask ──────────────────────────────────────────
 if (player.hatMask) {
  const h = player.hatMask;

  ctx.beginPath();
  ctx.rect(0, 0, ctx.canvas.width, ctx.canvas.height);

  // Full hat silhouette — one continuous path:
  // start at intLeft, go up crown, down crown, along brim bottom, back up brim, close at intLeft
  ctx.moveTo(h.intLeft.x, h.intLeft.y);

  // up left side of crown → tip
  ctx.quadraticCurveTo(h.leftCtrl.x, h.leftCtrl.y, h.tip.x, h.tip.y);

  // down right side of crown → intRight
  ctx.quadraticCurveTo(h.rightCtrl.x, h.rightCtrl.y, h.intRight.x, h.intRight.y);

  ctx.quadraticCurveTo(
  (h.intRight.x + h.brimRight.x) / 2 + (h.brimTopCtrlR.x - (h.brimLeft.x + h.brimRight.x) / 2) * 0.35,
  (h.intRight.y + h.brimRight.y) / 2 + (h.brimTopCtrlR.y - (h.brimLeft.y + h.brimRight.y) / 2) * 0.2,
  h.brimRight.x, h.brimRight.y
);

  // brim bottom: brimRight → brimLeft
  ctx.bezierCurveTo(h.brimBotCtrlR.x, h.brimBotCtrlR.y, h.brimBotCtrlL.x, h.brimBotCtrlL.y, h.brimLeft.x, h.brimLeft.y);

  // brim top: brimLeft → intLeft  
ctx.quadraticCurveTo(
  (h.brimLeft.x + h.intLeft.x) / 2 + (h.brimTopCtrlL.x - (h.brimLeft.x + h.brimRight.x) / 2) * 0.35,
  (h.brimLeft.y + h.intLeft.y) / 2 + (h.brimTopCtrlL.y - (h.brimLeft.y + h.brimRight.y) / 2) * 0.2,
  h.intLeft.x, h.intLeft.y
);

  ctx.closePath();
  ctx.clip('evenodd');
}
// squish and reposition
const VORTEX_SCALE_X = 0.85;  // width squeeze, tune freely
const VORTEX_OFFSET_Y = -12;  // move up, tune freely

ctx.translate(realCX, realCY + VORTEX_OFFSET_Y);
ctx.scale(VORTEX_SCALE_X, 1);
ctx.translate(-realCX, -(realCY + VORTEX_OFFSET_Y));

drawAscendVortexFront(ctx, realCX, realCY + VORTEX_OFFSET_Y, rB, { time: t, alpha: intensity * circleBreakFade(), phaseT, spawn: ap < 5 || (ap === 5 && gameState.ascendTimer < VORTEX_STOP) });

ctx.restore();
}
  }
}

  // HUD elements now track native window coordinates perfectly without stretching!
  drawDashActionLines(keys);
  drawPlayerHUD(rw, rh);
  drawSkillDock(rw, rh);
  drawDeathNotif(rw, rh);
  drawGameOverScene(ctx, getViewport(), drawMonsterOn);
  drawCraftIcons();
  drawRepairParticles();
   // monsters.forEach(m => { m.onScreen = false; m.screenX = undefined; });

}

function _drawFlyingEssences() {
  if (!flyingEssences.length) return;

  const { scale, offX, offY } = getViewport();

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // Target: white orb is stored in virtual 960x540 space, convert to real screen pixels
  const bodyX = player.realScreenX;
  const bodyY = player.realScreenY;

const orbX = (gameState.whiteOrbScreenX * scale) + offX;
const orbY = (gameState.whiteOrbScreenY * scale) + offY;

// place target slightly between body center and orb
const tx = bodyX + (orbX - bodyX) * 0.65;
const ty = bodyY + (orbY - bodyY) * 0.65;

  for (const fe of flyingEssences) {
    if (fe.startX === undefined || fe.startY === undefined) continue;

    const t    = fe.frame / fe.duration;
    const scale = 1 - t * t;
    const ease = t * t; // ease-in: slow start, fast pull at end

    const x = fe.startX + (tx - fe.startX) * ease;
    const y = fe.startY + (ty - fe.startY) * ease;

    const radius = Math.max(0.5, 7 * (1 - ease));
    const alpha  = Math.max(0, 1 - ease * 0.4);

    ctx.globalAlpha = scale;
    ctx.shadowBlur  = 10 * (1 - ease);
    ctx.shadowColor = '#ffd1dc';
    ctx.fillStyle   = '#ffffff';
    ctx.beginPath();
ctx.arc(
  x,
  y,
  8 * scale,
  0,
  Math.PI * 2
);
ctx.fill();
  }

  ctx.shadowBlur  = 0;
  ctx.globalAlpha = 1;
  ctx.restore();
}

// 200px normally, shrinking to 140px as the window gets tall
function hpBarWidth() {
  const shape = window.innerWidth / window.innerHeight;
  const tall = Math.max(0, Math.min(1, (1.1 - shape) / 0.5));
  return 200 - 80 * tall;
}

// ===== EXISTING FUNCTIONS (UNCHANGED) =====
function drawPlayerHUD() {
  let bar = document.getElementById('hp-bar');
  if (!bar) {                       // build it the first time
    bar = document.createElement('div');
    bar.id = 'hp-bar';
    bar.innerHTML = '<div id="hp-text"></div><div id="hp-fill"></div>';
    document.body.appendChild(bar);
  }
  const show = gameState.level >= 2 || gameState.monstersActive;            // no bar in the intro level
  bar.style.display = show ? 'block' : 'none';
  if (!show) return;

  const maxHp = gameState.maxHp || 20;
  const hp = gameState.hp ?? maxHp;
  const pct = Math.max(0, Math.min(1, hp / maxHp));
  const color = pct > 0.5
    ? lerpColor('#7f3c68', '#363d72', (pct - 0.5) * 2)
    : lerpColor('#ff3344', '#7f3c68', pct * 2);

  bar.style.opacity = gameState.uiFade;
  const W = hpBarWidth();
  bar.style.width = W + 'px';
  const fill = document.getElementById('hp-fill');
  fill.style.width = pct * 100 + '%';
  fill.style.background = color;
  fill.style.boxShadow = `0 0 8px ${color}`;
  document.getElementById('hp-text').textContent = `${Math.ceil(hp)} / ${maxHp}`;

  // only the dark background stays on the canvas, so particles can fly over it
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = gameState.uiFade;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.roundRect(window.innerWidth / 2 - W / 2 - 4, window.innerHeight - 44, W + 8, 18, 5);
  ctx.fill();
  ctx.restore();
}

const SKILL_ICONS = {
  dash: '⚡',
  heal: '✚',
  orb1: '◎',
  arrow: '➶',
  stealth: '👁',
  orb2: '◉',
  lightning: '☇',
  magnet: '⊕',
  redOrb: '🔴',
};

function drawSkillDock(w, h) {

  const overlayContainer =
    document.getElementById('skill-dock-overlay');

  if (!overlayContainer) return;

  overlayContainer.style.opacity =
  gameState.uiFade;

  overlayContainer.style.pointerEvents = 'none';

  if (
  gameState.uiFade < 0.01 &&
  gameState.ascendPhase > 0
  ) {
    overlayContainer.innerHTML = '';
  }

  const allSkills =
    Object.values(LEVEL_SKILL_POOLS).flat();

  const crafted = allSkills.filter(
    s =>
      gameState.craftedSkills.has(s.id) &&
      !s.id.includes('orb') &&
      s.id !== 'redOrb'
  );

  // Clear overlay if there are no skills active
  if (crafted.length === 0) {
    overlayContainer.innerHTML = '';
    return;
  }

  const menuEl = document.querySelector('.controls-menu');
  if (!menuEl) return;
  const menuRect = menuEl.getBoundingClientRect();
  
  const startX = menuRect.left;
  const startY = menuRect.bottom + 45;

  const slotSize = 50; 
  const gap = 8;

  // STEP 1: RENDER THE FRAMES ON CANVAS
  ctx.save();
ctx.setTransform(1, 0, 0, 1, 0, 0);

ctx.globalAlpha = gameState.uiFade;
  
  crafted.forEach((skill, i) => {
    const x = startX;
    const y = startY + i * (slotSize + gap); 
    
    const isActive = !!gameState.skillActive[skill.id];
    
    // 🌟 FIXED: Look at frame cooldowns instead of old essence variables!
    const currentCD = gameState.skillCooldownFrames?.[skill.id] || 0;
    const onCd = currentCD > 0;

    // Slot background
    ctx.globalAlpha = gameState.uiFade;
    ctx.fillStyle = isActive ? 'rgba(255, 218, 166, 0.8)' : 'rgba(26,18,46,0.6)';
    ctx.shadowBlur = isActive ? 35 : 0;
    ctx.shadowColor = '#ff7eb3';
    ctx.beginPath(); ctx.roundRect(x, y, slotSize, slotSize, 11); ctx.fill();
  });
  ctx.restore();

  // STEP 2: UPDATE THE OVERLAY DOM STRING
  let htmlContent = '';
  
  crafted.forEach((skill, i) => {
    const x = startX;
    const y = startY + i * (slotSize + gap);
    const isActive = !!gameState.skillActive[skill.id];
    
    // 🌟 FIXED: Fetch frame cooldown data for the clock math
    const currentCD = gameState.skillCooldownFrames?.[skill.id] || 0;
    const maxCD     = skill.cooldownFrames || 1;
    const onCd      = currentCD > 0 && !isActive;
    
    // Check if player has enough essence to use it
    const hasEnoughMana = gameState.essence >= (skill.useCost || 0);
    
    // Choose icon file version
    const iconSrc = isActive 
      ? `js/systems/skillsymbols/${skill.id}_active.svg` 
      : `js/systems/skillsymbols/${skill.id}.svg`;
    
    // Choose layout filters based on states
    let filterCSS = 'filter: none; -webkit-filter: none;';
    let opacity = 1.0;

    if (isActive) {
      const glowStyle = 'drop-shadow(0px 0px 25px rgba(255, 218, 166, 1))';
      filterCSS = `filter: ${glowStyle}; -webkit-filter: ${glowStyle};`;
    } else if (onCd) {
      filterCSS = 'filter: grayscale(100%) brightness(70%); -webkit-filter: grayscale(100%) brightness(70%);';
      opacity = 0.4;
    } else if (!hasEnoughMana) {
      filterCSS = 'filter: brightness(25%) grayscale(40%); -webkit-filter: brightness(25%) grayscale(40%);';
      opacity = 0.55;
    }

    // Build the icon image container
    htmlContent += `
      <div style="
        position: absolute;
        left: ${x}px;
        top: ${y}px;
        width: ${slotSize}px;
        height: ${slotSize}px;
        border-radius: 10px;
        overflow: hidden;
        pointer-events: none;
        display: flex;          /* 🌟 NEW: Center alignment protects bounds */
        align-items: center;
       justify-content: center;
      ">
        <img 
          src="${iconSrc}" 
          style="
            width: 100%;
            height: 100%;
            opacity: ${opacity};
            ${filterCSS}
            transform: translateZ(0);
            image-rendering: auto;
          "
        />
    `;

    // 🌟 FIXED: Inject the sweeping clock overlay over the image!
    if (onCd) {
      const cdPercentage = (currentCD / maxCD) * 100;
      htmlContent += `
        <div style="
          position: absolute;
          top: 0; left: 0; width: 100%; height: 100%;
          background: conic-gradient(rgba(26, 18, 46, 0.75) ${cdPercentage}%, transparent 0%);
        "></div>
      `;
    }

    htmlContent += `</div>`;
  });

  overlayContainer.innerHTML = htmlContent;
}

export function showDeathNotif(message) {
  gameState._deathNotif = { msg: message, timer: 240 };
}

// ── Craft icons above Kyo's head (click to craft) ───────────────────────────
const CRAFT_ICON_FILES = {
  orb1: 'orbspace20',
  orb2: 'orbspace30',
};
// ✏️ KNOBS you can change
const CRAFT_ICON_SIZE = 50;   // box size (was 72)
const CRAFT_GAP       = 50;   // space between boxes (was 44)
const RESIZE_EFFECT   = 0.5; // 0 = never shrink, 1 = shrink fully with the window
const CRAFT_LIFT      = 95;   // height above the hat (was 70, bigger = higher)
const PROMPT_LIFT     = 0;   // moves the "new skill" text up
const HOVER_GROW      = 0.15; // 0.15 = 15% bigger on hover

// warm the cache so icons don't pop in
['dash','heal','arrow','stealth','lightning','magnet','orbspace20','orbspace30',
 'redorb','redorblocked','redorbglitter']
  .forEach(n => { new Image().src = `js/systems/skillsymbols/${n}.svg`; });

let craftFade = 0;
let craftLayer = null;
let infoBox = null;
const craftEls = {};

// remember where the mouse is, for hovering
let mouseX = -1, mouseY = -1;
window.addEventListener('mousemove', e => { mouseX = e.clientX; mouseY = e.clientY; });

const TEXT_STYLE = 'position:absolute;left:50%;transform:translateX(-50%);text-align:center;' +
  'color:#fff;font-family:Quicksand,sans-serif;text-shadow:0 0 6px rgba(0,0,0,0.9);';

function getCraftLayer() {
  if (!craftLayer) {
    craftLayer = document.createElement('div');
    craftLayer.style.cssText =
      'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:30;';
    document.body.appendChild(craftLayer);
  }
  return craftLayer;
}

function getCraftEl(id) {
  let el = craftEls[id];
  if (!el) {
    el = document.createElement('div');
    el.style.cssText = 'position:absolute;display:none;';
    el.innerHTML =
      // the see-through box with the picture inside
            '<div style="width:100%;height:100%;">' +
        '<img style="display:block;width:100%;height:100%;"></div>' +
      // title above
      `<div style="${TEXT_STYLE}bottom:100%;margin-bottom:8px;font-weight:700;` +
        'text-transform:uppercase;letter-spacing:0.12em;line-height:1.2;"></div>' +
      // costs below
      `<div style="${TEXT_STYLE}top:100%;margin-top:8px;font-weight:600;` +
        'line-height:1.4;white-space:nowrap;"></div>';
    el._hover = 0;
    getCraftLayer().appendChild(el);
    craftEls[id] = el;
  }
  return el;
}

// the hover window: borrows its look from your inventory window
function getInfoBox() {
  if (infoBox) return infoBox;
  infoBox = document.createElement('div');
  const inv = document.getElementById('inventory-ui');
  if (inv) {
    const s = getComputedStyle(inv);
    ['backgroundColor','backgroundImage','border','borderRadius','boxShadow',
     'backdropFilter','color','fontFamily','textShadow']
      .forEach(p => { infoBox.style[p] = s[p]; });
  }
  Object.assign(infoBox.style, {
    position: 'absolute', display: 'none', boxSizing: 'border-box',
    background: 'rgba(96,52,104,0.8)',            // a bit lighter
    boxShadow: '0 0 15px rgba(255,126,179,0.8)',  // same glow as a hovered icon
    backdropFilter: 'none',                       // drop any darkening copied from the inventory
    width: '250px', padding: '10px 14px', zIndex: '2',
    textAlign: 'center', fontSize: '13px', lineHeight: '1.45',
    whiteSpace: 'pre-line',
  });
  getCraftLayer().appendChild(infoBox);
  return infoBox;
}

function drawCraftIcons() {
  const set = currentCraftSet();
  const orbFull = gameState.essence >= gameState.goalEssence;
  const busy = gameState.isDead || gameState.isReviving || gameState.ascendPhase > 0 || gameState.canAscend;  const show = !!set && orbFull && !busy && craftableSkills().length > 0;

  const promptEl = document.getElementById('craft-prompt');
   if (promptEl) {
    if (!promptEl.dataset.fixed) {
      promptEl.style.translate = `0 -${PROMPT_LIFT}px`;
      promptEl.style.whiteSpace = 'pre-line';
      promptEl.style.textAlign = 'center';
      promptEl.dataset.fixed = '1';
    }
        const repair = gameState._repairText;
    const text = repair || '✦ New skill available — click on the icon to craft';
if (promptEl.textContent !== text) {
  // in the "Repairing… 45%" text, wrap every digit in its own slot
  if (text.includes('%')) {
    promptEl.innerHTML = text
    .replace(/\d/g, '<span class="digit">$&</span>')
    .replace('%', '<span class="percent">%</span>');
  } else {
    promptEl.textContent = text;
  }
}
    // fixed width while the % counts up; other messages size themselves
    promptEl.style.width = repair && gameState._repairStarted ? '200px' : '';
    const counting = repair && gameState._repairStarted;
promptEl.style.height    = counting ? '46px' : '';
promptEl.style.boxSizing = 'border-box';
//promptEl.style.animation = counting ? 'none' : '';        // no pulsing while counting
promptEl.style.fontVariantNumeric = 'tabular-nums';       // equal-width digits

       // remember the craft prompt's own colours, once
    if (!promptEl._look) {
      const s = getComputedStyle(promptEl);
      promptEl._look = {
        backgroundColor: s.backgroundColor, backgroundImage: s.backgroundImage,
        borderColor: s.borderColor, boxShadow: s.boxShadow, textShadow: s.textShadow,
      };
    }

    // pick the colour: pink warning, or the health bar colour while repairing
    let rgb = null;
    if (repair && !gameState._repairStarted) {
      rgb = [190, 80, 135];
    } else if (repair) {
      const pct = gameState.hp / gameState.maxHp;
      const [a, b, t] = pct > 0.5
        ? [[127,60,104], [54,61,114], (pct - 0.5) * 2]
        : [[255,51,68], [127,60,104], pct * 2];
      rgb = a.map((v, i) => Math.round(v + (b[i] - v) * t));
    }

    // swap only the colours, keep how see-through each part was
        for (const [part, value] of Object.entries(promptEl._look)) {
      // background stays the base colour, border and glows are mixed with white
      const brighten = part.startsWith('background') ? 0 : 0.4;
      promptEl.style[part] = !rgb ? '' : value.replace(/rgba?\(([^)]+)\)/g,
        (match, inside) => {
          const color = rgb.map(v => Math.round(v + (255 - v) * brighten));
          return `rgba(${color.join(',')},${inside.split(',')[3] ?? 1})`;
        });
    }
    const collecting = document.getElementById('collect-prompt').style.display === 'block';
    promptEl.style.display = (show || repair) && !collecting ? 'block' : 'none';
  }

  craftFade += ((show ? 1 : 0) - craftFade) * 0.12;
  gameState._craftIcons = [];

  if (!set || craftFade < 0.02) {
    for (const id in craftEls) craftEls[id].style.display = 'none';
    if (infoBox) infoBox.style.display = 'none';
    ctx.canvas.style.cursor = '';
    return;
  }
  const inSet = new Set(set.ids);
  for (const id in craftEls) if (!inSet.has(id)) craftEls[id].style.display = 'none';

  const { scale, offX, offY } = getViewport();
  const proj = VIRT_H / PLAYER_DEPTH;
  const groundY = VIRT_H / 2 + PLAYER_DEFAULT_Z * proj;
  const u = proj * KYO_WORLD_SIZE / 10;
    // the size the game would be if it filled your whole screen
  const fullScale = Math.min(window.screen.width / VIRT_W, window.screen.height / VIRT_H);
  // follow only part of the window shrinking
  let uiScale = fullScale + (scale - fullScale) * RESIZE_EFFECT;
  // but never let the row get wider than the window
  uiScale = Math.min(uiScale, window.innerWidth / (3 * CRAFT_ICON_SIZE + 3 * CRAFT_GAP));

  const size = CRAFT_ICON_SIZE * uiScale, gap = CRAFT_GAP * uiScale;
  const cx = offX + (VIRT_W / 2) * scale;
  // keep the row (and the cost text) above Kyo's hat
  const hatY = offY + (groundY - 97 * u) * scale;
  const boxBottom = hatY - Math.max((CRAFT_LIFT - CRAFT_ICON_SIZE / 2) * scale, 44 * uiScale);
  const cy = Math.max(boxBottom - size / 2, size / 2 + 30 * uiScale);

  let hovered = null;

  set.ids.forEach((id, i) => {
    const def      = getSkillDef(id);
    const done     = gameState.craftedSkills.has(id);
    const blocked  = !done && !!craftBlockedReason(id);
    const canCraft = !done && !blocked;

    const x = cx + (i - 1) * (size + gap) - size / 2;
    const y = cy - size / 2 + (1 - craftFade) * 12 * scale;

    let file = CRAFT_ICON_FILES[id] || id;
    if (id === 'redOrb') file = done ? 'redorb' : blocked ? 'redorblocked' : 'redorbglitter';
    const src = `js/systems/skillsymbols/${file}.svg`;

    const el = getCraftEl(id);
    const [box, title, cost] = el.children;
    const img = box.firstChild;
    if (img.getAttribute('src') !== src) img.setAttribute('src', src);

    el.style.display = 'block';
    el.style.left    = x + 'px';
    el.style.top     = y + 'px';
    el.style.width   = size + 'px';
    el.style.height  = size + 'px';
    el.style.opacity = craftFade;

    // is the mouse over this box?
    const isOver = show && mouseX >= x && mouseX <= x + size && mouseY >= y && mouseY <= y + size;
    el._hover += ((isOver ? 1 : 0) - el._hover) * 0.2;   // smooth in and out
    const h = el._hover;

    // background, same colour as the skill bar, brighter on hover
    box.style.background   = `rgba(${26 + 50 * h},${18 + 22 * h},${46 + 40 * h},${0.6 + 0.2 * h})`;
    box.style.borderRadius = (size * 0.22) + 'px';
    box.style.transform    = `scale(${1 + HOVER_GROW * h})`;
    box.style.boxShadow    = `0 0 ${30 * h}px rgba(255,126,179,${0.8 * h})`;
    box.style.opacity      = done ? 0.45 + 0.2 * h : 1;

    img.style.filter = done ? 'grayscale(100%)'
      : canCraft ? `drop-shadow(0 0 ${10 + 8 * h}px rgba(255,218,166,0.9))` : 'none';

    // text
    title.textContent    = def?.label || id;
    title.style.width    = (size + gap - 8 * uiScale) + 'px';
    title.style.fontSize = Math.max(10, Math.round(9 * uiScale)) + 'px';
    title.style.opacity  = done ? 0.6 : 1;
        const html = done
      ? 'already crafted'
      : `craft cost: ✦ ${def.craftCost}<br>use cost: ✦ ${def.useCost}` +
        (blocked ? `<br>${craftBlockedReason(id)}` : '');
    if (cost.dataset.html !== html) { cost.innerHTML = html; cost.dataset.html = html; }
    cost.style.fontSize = Math.max(9, Math.round(9 * uiScale)) + 'px';
    cost.style.opacity  = done ? 0.6 : 1;

    if (isOver) hovered = { id, centre: x + size / 2, top: y - title.offsetHeight - 8, canCraft };
    if (show) gameState._craftIcons.push({ id, x, y, w: size, h: size, craftable: canCraft });
  });

  ctx.canvas.style.cursor = hovered?.canCraft ? 'pointer' : '';

  const info = getInfoBox();
  if (hovered && SKILL_INFO[hovered.id]) {
    info.textContent   = SKILL_INFO[hovered.id];
    info.style.display = 'block';
        const rowWidth = 3 * size + 2 * gap;   // left edge of first icon to right edge of last
    info.style.width = rowWidth + 'px';
    info.style.left  = (cx - rowWidth / 2) + 'px';
        const INFO_LIFT = 34;   // gap above the title, bigger = higher
    info.style.top   = Math.max(8, hovered.top - info.offsetHeight - INFO_LIFT) + 'px';

    // grey out the window for skills you already have
    const greyed = gameState.craftedSkills.has(hovered.id);
        // remember the normal colours the first time
    if (info.dataset.color === undefined) {
      info.dataset.color  = info.style.color;
      info.dataset.border = info.style.borderColor;
      info.dataset.glow   = info.style.textShadow;
    }
    info.style.color       = greyed ? '#dddae2' : info.dataset.color;
    info.style.borderColor = greyed ? '#6f6a7a' : info.dataset.border;
    info.style.textShadow  = greyed ? 'none'    : info.dataset.glow;
        info.style.background = greyed ? 'rgba(96,52,104,0.52)' : 'rgba(96,52,104,0.8)';
    info.style.boxShadow  = greyed ? '0 0 30px rgba(255,126,179,0.52)' : '0 0 30px rgba(255,126,179,0.8)';
  } else {
    info.style.display = 'none';
  }
}

function drawDeathNotif(w, h) {
  showMessage('death-message', '', 0);
  if (gameState.gameOver && gameState.isDead) return;   // the scene draws its own
  const n = gameState._deathNotif;
  if (!n || n.timer <= 0) return;
        if (gameState.isDead || gameState.isReviving) {
    let fade = Math.min(1, (performance.now() - gameState.deathStart) / 1000);
    if (gameState.isReviving) fade *= 1 - (gameState._reviveProgress || 0); // fade out while he gets up
    ctx.fillStyle = `rgba(120, 0, 20, ${0.6 * fade})`; // 0.6 = how strong the red is
    ctx.fillRect(0, 0, w, h);
        n.timer = Math.max(n.timer, 60); // keeps the message up
  }
  n.timer--;
  let t = Math.min(1, n.timer / 30);
  if (gameState.isReviving) {
    // message fades out over the first half of the revive, then stays gone
    t = Math.max(0, 1 - (gameState._reviveProgress || 0) / 0.5);
    if (t <= 0) n.gone = true;
  }
  if (n.gone) return;
  showMessage('death-message', n.msg, t);
}

function drawDebugHitboxes(projected, w, h) {
  ctx.save();

  const fovFactor = w / (2 * Math.tan(FOV / 2));
  const SEGS = 32;

  function projectRingPoint(pX, pY, lx, ly, worldZ) {
    const ppX = pX + lx;
    if (ppX <= 0.05) return null;
    const ppY = pY + ly;
    const sScale = h / ppX;
    const sx = (w / 2) + (ppY / ppX) * fovFactor;
    const sy = (h / 2) + (player.z - worldZ) * sScale;
    return { x: sx, y: sy };
  }

  function drawRing(pX, pY, r, worldZ, color, lineW) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineW;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= SEGS; i++) {
      const ang = (i / SEGS) * Math.PI * 2;
      const pt = projectRingPoint(pX, pY, Math.cos(ang) * r, Math.sin(ang) * r, worldZ);
      if (!pt) continue;
      if (!started) { ctx.moveTo(pt.x, pt.y); started = true; }
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.closePath();
    ctx.stroke();
  }

  for (const obj of projected) {
    if (!obj.collidable || !obj.hitboxR) continue;

    const r = obj.hitboxR + (player.radius ?? PLAYER_RADIUS);
    const groundZ = obj.z || 0;
    const isInfinite = obj.objHeight === Infinity || obj.objHeight === undefined;

    drawRing(
      obj.pX, obj.pY, r, groundZ,
      isInfinite ? 'rgba(0,255,255,0.9)' : 'rgba(0,255,180,0.7)',
      isInfinite ? 2 : 1.5
    );

    if (!isInfinite) {
      drawRing(obj.pX, obj.pY, r, groundZ + obj.objHeight, 'rgba(255,200,0,0.5)', 1);
    }
  }

  drawRing(PLAYER_DEPTH, 0, PLAYER_RADIUS, 0, 'rgba(255,255,255,0.95)', 2);

  const centre = projectRingPoint(PLAYER_DEPTH, 0, 0, 0, 0);
  if (centre) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(centre.x - 6, centre.y); ctx.lineTo(centre.x + 6, centre.y);
    ctx.moveTo(centre.x, centre.y - 6); ctx.lineTo(centre.x, centre.y + 6);
    ctx.stroke();
  }

  ctx.restore();
}