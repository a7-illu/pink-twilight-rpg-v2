// js/engine/gameOverScene.js
// The game over animation: the spirits call a monster, turn it white,
// and it carries Kyo out of the forest.
import { gameState }    from '../game/gameState.js';
import { worldObjects } from './world.js';
import { monsters }     from '../systems/monsterAI.js';
import { player } from './player.js';
import { MAP_SIZE, PLAYER_DEPTH, VIRT_W, VIRT_H } from './constants.js';

// The renderer moves lying Kyo by this much
export const kyoOffset = { x: 0, y: 0, lift: 0, t: 0 };

// ── Timing in seconds after fainting (edit freely) ──
const RELOAD    = 2.5;   // same as the 2500 in monsterAI.js
const READ_TIME = 8;     // how long the message stays after the reload
const FADE_TIME = 1;     // how long it takes to fade
const ARRIVE    = RELOAD + READ_TIME + FADE_TIME;   // then the scene starts
const APPROACH   = 21;   // seconds it takes to reach Kyo (smaller = faster)
const WHITEN = ARRIVE + 12;   // seconds after the scene starts
const WHITE_TIME = 3;    // how long turning white takes
const LIFT  = ARRIVE + APPROACH;   // picks him up as soon as it arrives
const LEAVE = LIFT + 1;            // leaves once he's fully up
const END   = LEAVE + 5;           // final text

const MONSTER_SIZE = 80;   // bigger = bigger monster
const FLOAT_HEIGHT = 120;   // bigger = monster floats higher over Kyo
const BOX = 700;            // drawing space around the monster

let ghost = null;           // the pretend monster
let spirits = null;         // the pretend essence
const sheet = document.createElement('canvas');
const sheetCtx = sheet.getContext('2d');

const ease = v => { const c = Math.max(0, Math.min(1, v)); return c * c * (3 - 2 * c); };
const mix = (a, b, t) => a + (b - a) * t;

const START_Y = 270;       // where it appears: smaller = higher up
const START_DIST = 60;     // how far away it starts
const START_SIDE = -22;    // negative = left, positive = right
const START_SIZE = 1;   // size when it appears (1 = full size)
const DISTANT_SIZE = 1;    // size while far away: 1 = true to distance, 2 = twice as big
const BOB = 0;             // up-down bobbing (was 8)
const FLY_HEIGHT = 15;      // bigger = flies in a higher arc on the way
const FAR = 60;       // starting distance in the world

const FLIGHT = 14;  // seconds each takes to fly over

export const ghostView = { on: false, t: 0, x: 0, y: 0, grow: 0, depth: FAR };

export function drawGhostInWorld(ctx, drawMonsterOn) {
  const v = ghostView;
  ctx.save();
  ctx.globalAlpha = v.alpha;
  drawGhost(ctx, v.scale, v.x, v.y, v.white, v.grow, drawMonsterOn);
  ctx.restore();
}

// Swap the essence you can see for pretend ones that can fly (takes two frames)
function gatherSpirits(left, right) {
  const camX = player.x - Math.cos(player.dir) * PLAYER_DEPTH;
  const camY = player.y - Math.sin(player.dir) * PLAYER_DEPTH;
  const c = Math.cos(-player.dir), n = Math.sin(-player.dir);
  const wrap = v => v > MAP_SIZE / 2 ? v - MAP_SIZE : v < -MAP_SIZE / 2 ? v + MAP_SIZE : v;
  const add = (depth, x, z, size, red, old) => {
    const k = VIRT_H / depth, height = k * size;
    spirits.push({ depth, x, y: VIRT_H / 2 + (player.z - z) * k - height / 2,
                   r: Math.max(1, height / 2), red, old });
  };
  spirits = [];
  for (let i = worldObjects.length - 1; i >= 0; i--) {
    const o = worldObjects[i];
    if (o.type !== 'essence' && o.type !== 'red_essence') continue;
    const dx = wrap(o.x - camX), dy = wrap(o.y - camY);
    const pX = dx * c - dy * n, pY = dx * n + dy * c;
    const sx = VIRT_W / 2 + (pY / pX) * (VIRT_W / 2);
    if (pX < 1 || pX > 30 || sx < left || sx > right) continue;
    add(pX, sx, o.z || 0, o.size, o.type === 'red_essence', true);
    spirits[spirits.length - 1].wave = o.phase;
    worldObjects.splice(i, 1);
  }

  for (const s of spirits) {
    s.delay  = Math.random() * 2.5;
    s.speed  = 2 + Math.random() * 4;
    s.phase  = Math.random() * 7;
    s.radius = 50 + Math.random() * 110;
    s.size   = 9 + Math.random() * 12;
    s.front  = Math.random() < 0.5;
  }
}

const SLOW_SPIN = 0.5;   // swirl speed once arrived: 1 = unchanged, 0 = stops

// a clock for the swirl that runs slower as the monster brakes
function spinTime(t) {
  const brakeStart = ARRIVE + SLOW_FROM * APPROACH;
  const length = LIFT - brakeStart;
  const u = Math.max(0, Math.min(length, t - brakeStart));
  return Math.min(t, brakeStart) + u - (1 - SLOW_SPIN) * u * u / (2 * length)
         + Math.max(0, t - LIFT) * SLOW_SPIN;
}

const ESSENCE_CLEARANCE = 0.35;   // space kept around trees and bushes
let solid = null;                 // trees and bushes, listed once

const GLIDE = 0.35;   // seconds to ease into a detour (bigger = smoother)
const MAX_DETOUR = 70;   // most an essence may swerve, in screen pixels

function dodge(s, depth, side, strength, t) {
  if (!solid) {
    const camX = player.x - Math.cos(player.dir) * PLAYER_DEPTH;
    const camY = player.y - Math.sin(player.dir) * PLAYER_DEPTH;
    const c = Math.cos(-player.dir), n = Math.sin(-player.dir);
    const wrap = v => v > MAP_SIZE / 2 ? v - MAP_SIZE : v < -MAP_SIZE / 2 ? v + MAP_SIZE : v;
    solid = worldObjects.filter(o => o.collidable).map(o => {
      const dx = wrap(o.x - camX), dy = wrap(o.y - camY);
      return { depth: dx * c - dy * n, side: dx * n + dy * c, r: o.hitboxR || 0.1 };
    });
  }

  s.pass ??= new Map();   // which side this essence chose for each obstacle
  let target = side;
  for (const o of solid) {
    const r = o.r + ESSENCE_CLEARANCE, ahead = depth - o.depth;
    if (Math.abs(ahead) >= r || Math.abs(target - o.side) > r * 1.5) {
      s.pass.delete(o);
      continue;
    }
    if (!s.pass.has(o)) s.pass.set(o, Math.sign(target - o.side) || 1);
    const dir = s.pass.get(o), width = Math.sqrt(r * r - ahead * ahead);
    if ((target - o.side) * dir < width) target = o.side + dir * width;
  }

  const half = VIRT_W / 2;
  if (s.dodgeT !== t) {   // ease towards the detour, once per frame
    const dt = Math.min(0.1, t - (s.dodgeT ?? t));
    const push = (target - side) / depth * half * strength;          // in screen pixels
    const want = Math.max(-MAX_DETOUR, Math.min(MAX_DETOUR, push));  // capped
    s.offset = mix(s.offset ?? 0, want, 1 - Math.exp(-dt / GLIDE));
    s.dodgeT = t;
  }
  return side + s.offset / half * depth;
}

// hovering -> flying -> circling the monster
function spiritNow(s) {
  const v = ghostView, t = v.t;
  const pull = ease((t - ARRIVE - s.delay) / FLIGHT);
  const calm = ease((t - WHITEN) / 3);
  const turn = spinTime(t) * s.speed, R = s.radius * v.grow * (1 + 0.4 * calm);
  const bob = -Math.sin(Date.now() * 0.003 + s.wave) * s.r * 0.3 * (1 - pull);
  const depth = s.depth * Math.pow(v.depth * (s.front ? 0.97 : 1.03) / s.depth, pull);
  const real = s.r * s.depth / depth;   // size a real essence has at this distance
  const x = mix(s.x, v.x + Math.cos(turn + s.phase) * R, pull);
  const y = mix(s.y, v.y + Math.sin(turn * 1.3 + s.phase * 2) * R * 0.6, pull) + bob
            - Math.sin(Math.PI * pull) * 40;
  const half = VIRT_W / 2;
  const side = dodge(s, depth, (x - half) / half * depth, Math.min(1, pull * 5), t);
  return {
    x: half + side / depth * half, y,
    r: mix(s.r, s.size * v.grow, pull),
    depth, pull, calm,
  };
}

// 0 = under the red tint, 1 = fully on top of it
const onTop = p => (ghostView.near ?? 0) * ease((p.pull - 0.8) / 0.2);

export function drawSpirit(ctx, s, overlay = false) {
  const p = spiritNow(s);
  const share = onTop(p);
  ctx.save();
  ctx.fillStyle = s.red && p.pull < 0.5 ? 'rgba(255,99,99,0.55)' : '#fff';
  ctx.shadowColor = '#ffd1dc';
  ctx.shadowBlur = mix(10, 30 * ghostView.grow, p.pull);
  ctx.globalAlpha = (s.old ? 1 : ease(ghostView.t / 1.5)) * (1 - 0.5 * p.calm)
                    * (overlay ? share : 1 - share ** 3);
  ctx.beginPath();
  ctx.arc(p.x, p.y, Math.max(1, p.r), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function spiritItems() {
  if (!spirits) return [];
  return spirits.map(s => ({ s, p: spiritNow(s) }))
    .filter(o => onTop(o.p) < 1)
    .map(o => ({ type: '__spirit__', pX: o.p.depth, spirit: o.s }));
}

function drawArrived(ctx, front) {
  for (const s of spirits) {
    if (s.front === front && onTop(spiritNow(s)) > 0) drawSpirit(ctx, s, true);
  }
}

const CLEARANCE = 1;   // space kept around trees and bushes (bigger = wider detours)
let route = null;
const SMOOTH = 10;   // bigger = rounder, calmer path
const CURVE = 0.14;   // 0 = straight, positive = bows left, negative = bows right
const EVENNESS = 15;   // big = same speed all the way, small = fast when far, slow when near
const SLOW_FROM = 0.5;   // when braking starts: 0.6 = after 60% of the trip

function planRoute() {
  const camX = player.x - Math.cos(player.dir) * PLAYER_DEPTH;
  const camY = player.y - Math.sin(player.dir) * PLAYER_DEPTH;
  const c = Math.cos(-player.dir), n = Math.sin(-player.dir);
  const wrap = v => v > MAP_SIZE / 2 ? v - MAP_SIZE : v < -MAP_SIZE / 2 ? v + MAP_SIZE : v;

  const obstacles = [];
  for (const o of worldObjects) {
    if (!o.collidable) continue;
    const dx = wrap(o.x - camX), dy = wrap(o.y - camY);
    obstacles.push({ depth: dx * c - dy * n, side: dx * n + dy * c,
                     r: (o.hitboxR || 0.1) + CLEARANCE });
  }

  let depth = START_DIST, side = START_SIDE, turn = 1;
  const points = [{ depth, side }];
  for (let k = 0; k < 800; k++) {
    const dist = Math.hypot(0.45 - depth, side);
    if (dist < 0.03) break;
    const step = Math.min(0.6, Math.max(0.02, dist * 0.04));
    const bend = CURVE * Math.min(1, Math.max(0, dist - 1.2) / 10);   // fades out near Kyo
    const heading = Math.atan2(-side, 0.45 - depth) + bend;
    let next = null;
    // straight ahead first, then wider and wider to one side or the other
    for (const a of [0, 0.5, 1, 1.5, 2, -0.5, -1, -1.5, -2]) {
      const dir = heading + a * turn;
      const d = depth + Math.cos(dir) * step, s = side + Math.sin(dir) * step;
      if (dist > 1.2 && obstacles.some(o => Math.hypot(d - o.depth, s - o.side) < o.r)) continue;
      if (a) turn = Math.sign(a * turn);
      next = { depth: d, side: s };
      break;
    }
    next ??= { depth: depth + Math.cos(heading) * step, side: side + Math.sin(heading) * step };
    ({ depth, side } = next);
    points.push(next);
  }
  points.push({ depth: 0.45, side: 0 });
    let path = points;
  for (let pass = 0; pass < 3; pass++) {
    path = path.map((_, i) => {
      const half = Math.min(SMOOTH, i, path.length - 1 - i);   // keeps start and end in place
      const part = path.slice(i - half, i + half + 1);
      return { depth: part.reduce((sum, q) => sum + q.depth, 0) / part.length,
               side:  part.reduce((sum, q) => sum + q.side, 0) / part.length };
    });
  }
  
    // how long each piece of the route should take
  const times = [0];
  for (let i = 1; i < path.length; i++) {
    const length = Math.hypot(path[i].depth - path[i - 1].depth, path[i].side - path[i - 1].side);
    const remaining = Math.hypot(path[i].depth - 0.45, path[i].side);
    times.push(times[i - 1] + length / (remaining + EVENNESS));
  }

  // cut the route into 400 pieces that each take equally long
  let j = 1;
  return Array.from({ length: 400 }, (_, k) => {
    const want = times[times.length - 1] * k / 399;
    while (j < path.length - 1 && times[j] < want) j++;
    const f = Math.max(0, Math.min(1, (want - times[j - 1]) / (times[j] - times[j - 1] || 1)));
    return { depth: mix(path[j - 1].depth, path[j].depth, f),
             side:  mix(path[j - 1].side,  path[j].side,  f) };
  });
}

function drawGhost(ctx, scale, x, y, white, grow, drawMonsterOn) {
  ghost.pX = ghostView.depth;
  // keep the tentacles moving
  for (let i = 0; i < ghost.tentaclePhases.length; i++) ghost.tentaclePhases[i] += 0.03;
  ghost.wobblePhase += 0.01;

  const size = Math.ceil(BOX * scale);
  if (sheet.width !== size) sheet.width = sheet.height = size;
  sheetCtx.setTransform(1, 0, 0, 1, 0, 0);
  sheetCtx.clearRect(0, 0, size, size);
  sheetCtx.setTransform(scale, 0, 0, scale, 0, 0);

  const time = performance.now() / 1000;
  drawMonsterOn(sheetCtx, ghost, BOX / 2, BOX / 2, MONSTER_SIZE, 1, time, MONSTER_SIZE / ghost.size);

  // paint white over the monster only
  sheetCtx.save();
  sheetCtx.globalCompositeOperation = 'source-atop';
  sheetCtx.fillStyle = `rgba(255,255,255,${0.92 * white})`;
  sheetCtx.fillRect(0, 0, BOX, BOX);
  // grass yellow spots
  sheetCtx.fillStyle = '#ffb347';
  sheetCtx.globalAlpha = white;
  for (const spot of ghost.spots) {
    const a = spot.angle + Math.sin(time * spot.speed * 700 + spot.offset) * 0.3;
    const d = spot.distance * MONSTER_SIZE;
    sheetCtx.beginPath();
    sheetCtx.arc(BOX / 2 + Math.cos(a) * d, BOX / 2 + Math.sin(a) * d * 0.72,
                 spot.radius * MONSTER_SIZE * 0.01, 0, Math.PI * 2);
    sheetCtx.fill();
  }
  sheetCtx.restore();

  ctx.save();
  ctx.shadowColor = '#fff';
  ctx.shadowBlur = 45 * white;
  const b = BOX * grow;
  ctx.drawImage(sheet, x - b / 2, y - b / 2, b, b);
  ctx.restore();
}

export function showMessage(id, text, opacity) {
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('div');
    el.id = id;
    el.className = 'red-message';
    document.body.appendChild(el);
  }
  if (el.textContent !== text) el.textContent = text;
  el.style.opacity = opacity;
}

export function drawGameOverScene(ctx, view, drawMonsterOn) {
  showMessage('over-message', '', 0);
  if (!gameState.gameOver || !gameState.isDead) return;

  const t = (performance.now() - gameState.deathStart) / 1000;
  const { scale, offX, offY } = view;
  const w = ctx.canvas.width, h = ctx.canvas.height;

  // red fades in, then stays softly
  const red = (0.6 * ease(t) - 0.3 * ease((t - ARRIVE) / 3))
              * (1 - 0.7 * ease((t - WHITEN) / WHITE_TIME));
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = `rgba(120,0,20,${red})`;
  ctx.fillRect(0, 0, w, h);

  // screen edges, measured in game units
  const left = -offX / scale;
  const right = (w - offX) / scale;
  const ground = gameState._kyoGroundY ?? 420;

  ghostView.t = t;                                 // runs every frame
  if (!spirits && t > ARRIVE) gatherSpirits(left, right);   // runs once, after waking up
  if (t > ARRIVE) {
    if (!ghost && monsters.length) {
      const m = monsters[0];
      ghost = { ...m, id: 'ghost', hp: m.maxHp, aggroed: false, pX: 1,
                hpFlashTimer: 0, hitFlashTimer: 0,
                tentaclePhases: [...m.tentaclePhases] };
    }
  }

  if (ghost && spirits) {
    const p      = Math.max(0, Math.min(1, (t - ARRIVE) / APPROACH));   // 0 = far, 1 = at Kyo
        const speed = 2 / (1 + SLOW_FROM);
    const arrive = p < SLOW_FROM
      ? speed * p                                                // steady pace
      : 1 - speed * (1 - p) * (1 - p) / (2 * (1 - SLOW_FROM));   // gentle braking
    const lift   = ease((t - LIFT) / 3);          // 3 seconds, same as Kyo
    const leave  = ease((t - LEAVE) / (END - LEAVE));
    const drift  = leave * (right - 480 + BOX / 2);
    const bob    = Math.sin(t * 2) * BOB;

        route ??= planRoute();
    const f = arrive * (route.length - 1), i = Math.floor(f);
    const from = route[i], to = route[Math.min(route.length - 1, i + 1)];
    const at = { depth: Math.max(0.45, mix(from.depth, to.depth, f - i)),
                 side: mix(from.side, to.side, f - i) };
    const x = VIRT_W / 2 + at.side / at.depth * VIRT_W / 2 + drift;
    const path = mix(START_Y, ground - 130 - FLOAT_HEIGHT, arrive); // from start to above Kyo
    const arc = FLY_HEIGHT * Math.sin(Math.PI * arrive);            // bulge on the way

    // size follows distance, like a real object
    const grow = Math.min(mix(START_SIZE, 1, arrive * arrive), DISTANT_SIZE * 0.45 / at.depth);

    // the tips of the tentacles may never hang below the ground at the monster's distance
    const longest = Math.max(...ghost.tentacles.map(q => q.length));
    const reach = MONSTER_SIZE * (1.3 + longest * 1.34) * grow + 4;
    const groundLine = VIRT_H / 2 + player.z * VIRT_H / at.depth;
    const y = Math.min(path - arc + bob, groundLine - reach) - 110 * lift - 60 * leave;

    kyoOffset.x = drift;
    kyoOffset.y = -60 * leave + bob * lift;  // the droop does its own 110 px lift
    kyoOffset.lift = lift;
    kyoOffset.t = t - LIFT;                  // seconds since the pickup began

    ctx.setTransform(scale, 0, 0, scale, offX, offY);
    drawArrived(ctx, false);
    const white = ease((t - WHITEN) / WHITE_TIME);
    const near = 0;          // stays in the world layer, so no more layer switching

    Object.assign(ghostView, {
  on: near < 1, x, y, grow, white, scale,
  depth: at.depth,
  near, alpha: 1 - near ** 3,     // no see-through fade any more
});

if (near > 0) {
  ctx.save();
  ctx.globalAlpha = near;
  drawGhost(ctx, scale, x, y, white, grow, drawMonsterOn);
  ctx.restore();
}
    drawArrived(ctx, true);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  const showing = 1 - ease((t - RELOAD - READ_TIME) / FADE_TIME);
showMessage('over-message',
  '✦ You fainted — one more blow would be your last.\n\nYour adventure in this forest ends here.\nOr does it?',
  Math.max(0, showing));
  if (t >= END) gameState._sceneDone = true;
  ctx.restore();
}