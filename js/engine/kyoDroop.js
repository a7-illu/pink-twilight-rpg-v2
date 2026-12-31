// js/engine/kyoDroop.js
// Kyo being lifted from his heap (generated from the droop tester).
import { gameState }      from '../game/gameState.js';
import { KYO_WORLD_SIZE } from './constants.js';

// Your tester settings. Edit here to tune.
const S = {"blend": 0.25, "shiftAt": 0.1, "shiftLen": 0.34, "maskStart": -2.75, "maskLen": 13.5, "maskWide": 12.5, "dur": 3.0, "height": 110.0, "size": 0.29, "x": 0.0, "y": 18.0, "rot": 7.0, "back": 1.6, "lag": 0.0, "x4": -0.25, "y4": -3.0, "round": 2.5, "pivotAng": 20.0, "pivotIn": 0.15, "x5": 1.5, "y5": 0.0, "x6": 2.25, "y6": -0.75, "root6": -3.0, "hatMid": -4.5, "hatX": -4.0, "hatY": 0.0, "hatAt": 0.14, "hatSpeed": 2.5, "sway": 2.0, "speed": 1.4, "hair": 8.0, "hairAt": 0.19, "hairLen": 0.32, "hem": 8.0, "wind": 3.25, "shift": 0.5, "windSpeed": 3.0};

export const DROOP_SECONDS = S.dur;

const holder = document.createElement('div');
holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
holder.innerHTML = `<svg id="Ebene_1" data-name="Ebene 1" xmlns="http://www.w3.org/2000/svg" width="211.106" height="200.257" viewBox="0 0 211.106 200.257">
  <path d="M54.068,73.559c-1.979-18.805,13.788-33.536,28.059-46.87C93.829,15.755,108.334,2.203,124.331.25c30.263-3.695,68.277,33.825,86.774,94.416-2.314,10.054-6.539,23.252-14.626,37.274-13.773,23.88-31.8,38.102-42.738,45.404,2.948-18.563,4.259-48.334-11.169-76.683-4.699-8.635-16.119-29.509-29.923-28.909-16.161.702-20.805,30.851-35.606,30.697-10.771-.112-21.535-15.204-22.975-28.89Z" style="fill: #151128;"/>
  <path d="M71.003,55.447c-2.958-5.543,8.022-22.607,19.866-23.43,19.126-1.329,38.328,39.905,45.441,67.65,6.945,27.088,4.741,50.582,2.252,64.875-5.226-.25-20.053-.276-35.071,9.331-14.171,9.065-20.391,21.512-22.523,26.384-14.588-47.614-9.785-78.472-2.216-98.174,3.808-9.912,14.898-34.354,6.631-42.119-4.611-4.331-12.391-.794-14.379-4.518Z" style="fill: #221a3b;"/>
  <path d="M48.667,62.066c3.01-3.672,7.966-8.751,15.33-12.854,12.831-7.149,25.204-7.006,30.624-6.607,2.475,5.916,5.299,14.762,5.717,25.735.752,19.738-6.729,34.584-10.575,41.125-1.173-5.767-4.651-18.849-15.828-30.837-9.398-10.08-19.784-14.61-25.269-16.561Z" style="fill: #151128;"/>
  <g>
    <circle cx="59.849" cy="88.346" r="21.118" style="fill: #67635f;"/>
    <path d="M77.945,166.046c-1.599-6.097-2.365-12.17-2.92-18.239-.517-6.068-.715-12.13-.653-18.189-.006-6.06.267-12.119.854-18.181.624-6.062,1.465-12.126,3.145-18.204,1.681,6.058,2.521,12.13,3.145,18.204.586,6.074.86,12.152.854,18.227-.071,6.075-.419,12.149-1.076,18.216-.698,6.066-1.606,12.128-3.348,18.166Z" style="fill: #67635f;"/>
    <path d="M83.998,107.084c-1.481-4.047-2.682-7.749-4.057-11.277-1.347-3.516-2.791-6.819-4.564-9.81-1.777-2.992-3.832-5.688-6.402-8.167-2.571-2.492-5.655-4.635-9.314-6.955,4.227-1.006,8.797-.26,12.849,1.752,4.049,2.039,7.489,5.412,9.761,9.317,2.303,3.908,3.493,8.273,3.804,12.568.263,4.297-.213,8.628-2.076,12.572Z" style="fill: #67635f;"/>
    <path d="M69.566,131.94c-.815-4.007-1.378-7.543-2.23-10.89-.873-3.323-1.886-6.424-3.298-9.233-.315-.727-.739-1.375-1.092-2.075-.426-.642-.797-1.335-1.259-1.953-.407-.672-.935-1.229-1.391-1.879-.53-.564-1.019-1.203-1.587-1.771-2.244-2.326-5.103-4.305-8.594-6.432,3.909-1.221,8.317-.693,12.2,1.278.972.49,1.869,1.11,2.768,1.745.855.678,1.696,1.396,2.434,2.203.792.771,1.414,1.667,2.078,2.539.571.921,1.179,1.836,1.622,2.819,1.937,3.882,2.615,8.193,2.37,12.294-.34,4.105-1.57,8.081-4.021,11.356Z" style="fill: #67635f;"/>
  </g>
  <g>
    <ellipse cx="50.56" cy="93.232" rx="15.22" ry="85.42" transform="translate(-15.724 10.437) rotate(-10.209)" style="fill: #151128;"/>
    <path d="M58.75,116.215c1.009-2.964,4.476-14.304-.676-27.179-4.684-11.707-13.603-17.458-16.482-19.156C16.839,81.107.355,101.617.006,123.402c-.082,5.08.67,13.026,5.356,22.378,2.673-3.852,6.155-8.037,10.676-12.039,15.725-13.921,34.029-16.792,42.711-17.525Z" style="fill: #090711;"/>
  </g>
</svg>`;
document.body.appendChild(holder);

let ctx;
const KYO_COLLAPSE = {
  // fall
  fallTime: 400,        // total fall time
  sinkDist: 14,         // how far he sinks first
  sinkShare: 0.65,      // share of the fall spent sinking
  tipStart: 0.15,       // when the tipping starts (0..1)
  breath: 0.2,          // breathing amplitude once collapsed

  // robe / heap
  robeLeft: 24,         // furthest left the robe can reach
  heapH: 1,             // heap height
  heapW: 1,             // heap width multiplier
  hemSpill: 0,          // extra hem spread

  // cape
  capeMove: 0.7,        // flutter strength (1 = standby cape)
  irregularity: 1.5,    // how much the flutter speed drifts
  capeLen: 26,          // length when lying
  capeEnd: 3,           // end bluntness (0 = pointed)
  capeLift: 0,          // flutter height
  capeRot: 6,           // rotation up around the root
  capeGustMs: 1050,     // fall gust duration
  capeRipple: 0.012,    // ripple speed in the gust

  // hair
  swingAmp: 5,         // swing to the left
  swingTipMul: 3,     // tips swing this much more than the middle
  swingMs: 500,        // swing duration
  hairStraightMs: 1500, // hair hangs straight this long before curling
  curlMs: 900,          // curling duration
  fallFlutter: 5,       // flutter strength during the fall
  hairGustMs: 600,      // fall gust duration
  hairTipFlutter: 0.2,  // tip flutter (relative to the cape)
  longStrandLen: 25,    // long strand reach to the right
  shortSpill: 4,        // short strands' spill

  // hat
  hatMove: 0.8,         // brim/tip flutter
  hatLeft: 18,          // how far the hat ends up to the left
  hatTilt: 33,          // tilt when lying
  brimPush: 6,          // left brim pushed in
  tipLeft: 24,          // tip flops to the left
  tipDroop: 9,          // tip droop
  tipRot: 13,           // tip rotation
  tipBrim: 3,           // tip sunk towards the brim
};

// The collapsed Kyo: sinks, tips over and settles into a heap with the hat on top.
// The collapsed Kyo: sinks, tips over and settles into a heap with the hat on top.
// Standing pose now carries the same idle motion as drawKyo (bob, robe sway, cape,
// hair and hat sway), fading out as he collapses -> forward AND reverse are seamless.
function drawKyoHeap(x, groundY, projScale) {
  const K = KYO_COLLAPSE;
  const now = performance.now();

  // --- timing ---------------------------------------------------------------
  // Dead: ms counts up from the death. Reviving: the same timeline played backwards.
  const REVIVE_SPEED = 0.5;                         // 0.5 = half speed
  const collapseEnd = K.hairStraightMs + K.curlMs;  // after this nothing changes any more
  let ms;
  if (gameState.isReviving) {
    const played = (now - gameState.reviveStart) * REVIVE_SPEED;
    gameState._reviveProgress = Math.min(1, played / collapseEnd);   // 0 -> 1 over the revive
    if (played >= collapseEnd) { gameState.isReviving = false; ms = 0; }
    else ms = collapseEnd - played;
  } else {
    ms = now - gameState.deathStart;
  }

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const ease = (v) => { const c = clamp01(v); return c * c * (3 - 2 * c); };

  const t = clamp01(ms / K.fallTime);
  const sink = ease(t / K.sinkShare);                          // 0 -> 1 while sinking
  const p = ease((t - K.tipStart) / (1 - K.tipStart));         // 0 = standing, 1 = lying
  const drop = K.sinkDist * sink;
  const breath = Math.sin(now * 0.0015 * 0.8) * K.breath * p;
  const curl = ease((ms - K.hairStraightMs) / K.curlMs);       // hair: hanging -> curled

  // gusts during the fall
  const hairFlap = K.fallFlutter
    * Math.sin(Math.PI * clamp01(ms / K.hairGustMs))
    * (1 + 0.3 * Math.sin(ms * 0.03));
  const capeFlap = 5
    * Math.sin(Math.PI * clamp01(ms / K.capeGustMs))
    * (1 + 0.3 * Math.sin(ms * K.capeRipple));
  // hair swings to the left once, then settles
  const swing = -K.swingAmp * Math.sin(Math.PI * clamp01(ms / K.swingMs));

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


// Records each filled shape of the heap as a list of points, in Kyo units.
function recorder(){
  let m=new DOMMatrix(), stack=[], pts=[], cur, marks=[];
  const shapes=[], T=(x,y)=>{const q=m.transformPoint({x,y});return[q.x,q.y]};
  const curve=(c)=>{const a=cur;for(let i=1;i<=12;i++){const t=i/12;let l=[a,...c];while(l.length>1)l=l.slice(1).map((b,j)=>[l[j][0]+(b[0]-l[j][0])*t,l[j][1]+(b[1]-l[j][1])*t]);pts.push(l[0])}cur=c[c.length-1];marks.push(pts.length-1)};
  return{shapes,fillStyle:'',save(){stack.push(m)},restore(){m=stack.pop()},
    translate(x,y){m=m.translate(x,y)},scale(x,y){},rotate(a){m=m.rotate(a*180/Math.PI)},
    beginPath(){pts=[];marks=[]},moveTo(x,y){cur=T(x,y);pts.push(cur);marks.push(0)},lineTo(x,y){cur=T(x,y);pts.push(cur);marks.push(pts.length-1)},
    quadraticCurveTo(a,b,c,d){curve([T(a,b),T(c,d)])},bezierCurveTo(a,b,c,d,e,f){curve([T(a,b),T(c,d),T(e,f)])},
    arc(x,y,r){for(let i=0;i<48;i++){const a=i/48*Math.PI*2;pts.push(T(x+r*Math.cos(a),y+r*Math.sin(a)))}},
    fill(){shapes.push({p:pts.slice(),marks:marks.slice(),c:this.fillStyle})}};
}
function heap(){
  const since=gameState.deathStart, old=ctx;
  gameState.deathStart=performance.now()-100000;   // the fully fallen heap
  ctx=recorder(); drawKyoHeap(0,0,1); const shapes=ctx.shapes;
  gameState.deathStart=since; ctx=old; return shapes;
}
// Landmarks: [heap drawing command, x, y in your SVG]. Same body part on both ends.
const PINS=[
 [[0,124,0],[1,82,34],[3,54,73],[4.5,117,60],[6,154,176],[8,211,95]],          // robe
 [[0,71,55],[1,91,32],[1.5,136,100],[3,81,200],[6,79,102]],                    // cape
 [[0,48.7,62],[1,89.7,109],[2,100,68],[3,80,43]],                              // collar
 null,                                                                         // head (circle)
 [[0,78,93],[.5,73,130],[1,78,166]],                                           // long strand
 [[0,58,67],[.5,74,82],[1,84,107]],
 [[0,54,106],[.5,64,112],[1,69.6,132]],
 [[0,65.7,177],[.5,35.6,96],[1,35.4,9],[1.5,65.5,90]],                         // brim
 [[0,58.75,116],[1,5.4,146],[2,42,70]]                                         // hat: base, TIP, base
];
const centre=p=>p.reduce((a,q)=>[a[0]+q[0]/p.length,a[1]+q[1]/p.length],[0,0]);
const M=720, STEP=48;
// The nine SVG shapes are in the same order as the nine heap shapes.
const target=[...holder.querySelectorAll('path,circle,ellipse')].map(el=>{
  const L=el.getTotalLength(), t=el.transform.baseVal.consolidate();
  return{c:el.style.fill,p:Array.from({length:M},(_,i)=>{let q=el.getPointAtLength(L*i/M);if(t)q=q.matrixTransform(t.matrix);return[q.x,q.y]})};
});
// keep the strands in order: the heap's left one ends up lowest, its right one highest
[target[5],target[6]]=[target[6],target[5]];[PINS[5],PINS[6]]=[PINS[6],PINS[5]];
function along(q,n){ // n points spread evenly along an open line
  const L=[0];for(let i=1;i<q.length;i++)L.push(L[i-1]+Math.hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1]));
  let j=1;return Array.from({length:n},(_,k)=>{const d=L[L.length-1]*k/n;while(j<q.length-1&&L[j]<d)j++;const f=(d-L[j-1])/(L[j]-L[j-1]||1);
    return[q[j-1][0]+(q[j][0]-q[j-1][0])*f,q[j-1][1]+(q[j][1]-q[j-1][1])*f]});
}
const walk=(p,a,b,d)=>{const out=[p[a]];for(let i=a;i!=b;){i=(i+d+p.length)%p.length;out.push(p[i])}return out};
function pairs(shape,i){
  const t=target[i].p, pins=PINS[i];
  if(!pins)return[0,...Array(95).keys()].slice(1).map(k=>[shape.p[Math.floor(k*48/95)%48],t[Math.floor(k*M/95)%M]]);
  const j=pins.map(([,x,y])=>t.reduce((b,q,n)=>Math.hypot(q[0]-x,q[1]-y)<Math.hypot(t[b][0]-x,t[b][1]-y)?n:b,0));
  const loop=d=>j.reduce((s,v,k)=>s+((d*(j[(k+1)%j.length]-v))%M+M)%M,0);
  const d=loop(1)<=loop(-1)?1:-1;
  const at=c=>{const a=Math.floor(c),m=shape.marks,e=m[a+1]??shape.p.length-1;return Math.round(m[a]+(e-m[a])*(c-a))};
  return pins.flatMap(([c],k)=>{const n=(k+1)%pins.length;
    const a=along(walk(shape.p,at(c),at(pins[n][0]),1),STEP), b=along(walk(t,j[k],j[n],d),STEP);
    return a.map((q,x)=>[q,b[x]])});
}
const rgb=s=>{if(s[0]=='#')return[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));return s.match(/\d+/g).map(Number)};
const clamp=v=>Math.max(0,Math.min(1,v)), ease=v=>{v=clamp(v);return v*v*(3-2*v)};

// t = seconds since the lift began
export function drawKyoDroop(g, x, groundY, projScale, t) {
  const now=performance.now(), clock=t, raw=clamp(t/S.dur), P=ease(raw), U=projScale*KYO_WORLD_SIZE/10;
  const H=heap(), ang=(S.rot*Math.PI/180), sw=Math.sin(now/1000*S.speed)*S.sway*Math.PI/180*P;
  g.save();g.translate(x,groundY);g.scale(U,U);
  const up=S.height/U;
  const parts=H.map((s,i)=>{
      const pr=pairs(s,i);
    const to=pr.map(([,r])=>{ // where this point ends up
      const x=(r[0]-105)*S.size, y=(r[1]-200)*S.size;
      let tx=x*Math.cos(ang)-y*Math.sin(ang)+S.x, ty=x*Math.sin(ang)+y*Math.cos(ang)+S.y-up;
      const py=-200*S.size+S.y-up, dx=tx-S.x, dy=ty-py;
      tx=S.x+dx*Math.cos(sw)-dy*Math.sin(sw);ty=py+dx*Math.sin(sw)+dy*Math.cos(sw);
      if(i>=4&&i<=6)tx+=Math.sin(now/1000*S.speed*1.4+i)*S.hair*clamp((r[1]-90)/80)*ease((raw-S.hairAt)/S.hairLen);
      return[tx,ty];
    });
      return{pr,to};
  });
  const hat=[...parts[7].pr.map(x=>x[0])], hatTo=[...parts[7].to,...parts[8].to];
  hat.push(...parts[8].pr.map(x=>x[0]));
  const mh=ease((clock/S.dur-S.hatAt)*S.hatSpeed);
  const headPts=[]; // the head as drawn in this frame
  const k0=ease(raw/S.blend); // 0 = exactly the heap, 1 = fully animated
  if(raw<=0){ctx=g;drawKyoHeap(0,0,10/KYO_WORLD_SIZE)}
  else {const layers=[], brim=[], cone=[];
  H.forEach((s,i)=>{
    const t=target[i], c0=rgb(s.c), c1=rgb(t.c);
    g.fillStyle=`rgb(${c0.map((v,j)=>Math.round(v+(c1[j]-v)*P))})`;const path=new Path2D();
    const {pr,to}=parts[i];
    const from=pr.map(([q])=>q), isHat=i>=7, all=isHat?hat:from, allTo=isHat?hatTo:to, isHair=i>=4&&i<=6; let a=isHair?from[0]:centre(all), b=isHair?to[0]:centre(allTo); // hair pivots at its root
    if(i==4){const inside=pts=>{const r=pts[0];let t=r;for(const q of pts)if(Math.hypot(q[0]-r[0],q[1]-r[1])>Math.hypot(t[0]-r[0],t[1]-r[1]))t=q;return[r[0]+(t[0]-r[0])*S.pivotIn,r[1]+(t[1]-r[1])*S.pivotIn]};a=inside(from);b=inside(to)}
    // the turn that best carries the heap piece onto the droop piece
    let dot=0,cross=0;
    all.forEach((q,k)=>{const ax=q[0]-a[0],ay=q[1]-a[1],bx=allTo[k][0]-b[0],by=allTo[k][1]-b[1];dot+=ax*bx+ay*by;cross+=ax*by-ay*bx});
    const turn=Math.atan2(cross,dot);
    // cloth and hair (robe, cape, hair) give in to gravity a moment after the lift
    const loose=[0,1,4,5,6].includes(i), m=isHat?mh:(i>=4&&i<=6)?ease((raw-S.hairAt)/S.hairLen):loose?ease((raw-S.lag)/(1-S.lag)):P;
    const c=Math.cos(turn), n=Math.sin(turn), cm=Math.cos(turn*m), nm=Math.sin(turn*m);
    let cx=a[0]+(b[0]-a[0])*P, cy=0;
    if(isHat){ // ride on the head, sitting as it does in the end pose
      const h=parts[3], ah=centre(h.pr.map(v=>v[0])), bh=centre(h.to);
      const d=S.back*.1*clamp(centre(h.pr.map(v=>v[1]))[1]/200), rh=ease((raw-d)/(1-S.back*.1));
      const hx=ah[0]+(bh[0]-ah[0])*P, hy=ah[1]+(bh[1]-ah[1])*rh;
      const w=ease(raw/.2);
      const F=bh[0]+(a[0]-ah[0])+S.hatX; // final spot
      const off=P<.5?S.hatMid*P*2:S.hatMid+(S.hatX-S.hatMid)*(P*2-1);
      cx=hx+(a[0]-ah[0])+off;
      const edge=Math.min(...all.map((q,k)=>{const qx=q[0]-a[0],qy=q[1]-a[1],bx=allTo[k][0]-b[0],by=allTo[k][1]-b[1];
        return cx+(qx+(bx*c+by*n-qx)*mh)*cm-(qy+(-bx*n+by*c-qy)*mh)*nm}));
      const startEdge=Math.min(...all.map(q=>q[0])), endEdge=F+Math.min(...allTo.map(q=>q[0]))-b[0];
      cx+=Math.max(0,startEdge+(endEdge-startEdge)*P+off-S.hatX*P-edge);
      cy=hy+(a[1]-ah[1])*(1-mh)+(b[1]-bh[1])*mh+S.hatY*w;
    }
    if(isHair){ // the root stays on the head while the strand falls
      const h=parts[3], ah=centre(h.pr.map(v=>v[0])), bh=centre(h.to), w=ease((raw-S.hairAt)/S.hairLen);
      const d=S.back*.1*clamp(centre(h.pr.map(v=>v[1]))[1]/200), rh=ease((raw-d)/(1-S.back*.1));
      const wx=i==6?ease((raw-S.shiftAt)/S.shiftLen):w;
      cx=ah[0]+(bh[0]-ah[0])*P+(a[0]-ah[0])*(1-wx)+(b[0]-bh[0])*wx;
      cy=ah[1]+(bh[1]-ah[1])*rh+(a[1]-ah[1])*(1-w)+(b[1]-bh[1])*w;
    }
    if(i==4){ // that pivot stays on the head's edge for the whole animation
      const o=centre(headPts), R=headPts.reduce((t,q)=>t+Math.hypot(q[0]-o[0],q[1]-o[1])/headPts.length,0), th=S.pivotAng*Math.PI/180;
      cx=o[0]+R*Math.cos(th)+S.x4; cy=o[1]+R*Math.sin(th)+S.y4;
    }
    const own=[];
    from.forEach((q,k)=>{
      const bx=to[k][0]-b[0], by=to[k][1]-b[1];
      const ux=bx*c+by*n, uy=-bx*n+by*c; // droop shape, turned back to the heap's angle
      const x=q[0]-a[0]+(ux-q[0]+a[0])*m, y=q[1]-a[1]+(uy-q[1]+a[1])*m;
      const X=cx+x*cm-y*nm, rise=ease((raw-S.back*.1*clamp(pr[k][1][1]/200))/(1-S.back*.1)), raw_y=(isHat||isHair?cy:a[1]+(b[1]-a[1])*rise)+x*nm+y*cm, Y=isHat?raw_y:Math.min(1.5,raw_y);
      let fx=X, fy=Y;
      if(i<2){ // robe and cape, once they hang: the lower end sways, the cape catches wind
        const r=pr[k][1], low=clamp((r[1]-80)/120), hangs=ease((m-.7)/.3), t=now/1000;
        fx+=Math.sin(t*S.speed*1.3+i*1.7)*S.hem*low*low*hangs;
        { // the robe gets the same wind, shifted in time
          const wave=t*S.windSpeed-r[1]*.045-(i==0?S.shift*Math.PI*2:0), gust=.7+.3*Math.sin(t*.9);
          fx+=Math.sin(wave)*S.wind*gust*low*hangs;
          fy+=Math.cos(wave)*S.wind*.4*gust*low*hangs;
        }
      }
      if(isHair&&i!=4){const w=ease(raw/.2);fx+=S['x'+i]*(i==6?ease((raw-S.shiftAt)/S.shiftLen):w);fy+=S['y'+i]*w} // your strand offsets, eased in from the heap
      if(i==6){ // moves the root only: full at the root, fading to nothing at the tip
        const far=Math.max(...from.map(v=>Math.hypot(v[0]-from[0][0],v[1]-from[0][1])));
        fx+=S.root6*clamp(1-Math.hypot(q[0]-from[0][0],q[1]-from[0][1])/far)*ease((raw-S.shiftAt)/S.shiftLen);
      }
      fx=q[0]+(fx-q[0])*k0; fy=q[1]+(fy-q[1])*k0;
      if(i==7)brim.push([fx,fy]);if(i==8)cone.push([fx,fy]);
      if(i==4)own.push([fx,fy]);else k?path.lineTo(fx,fy):path.moveTo(fx,fy);if(i==3)headPts.push([fx,fy]);
    });
    if(i==4){ // the strand's own outline, with its upper point swapped for a round end
      const from0=own[0], far=q=>Math.hypot(q[0]-from0[0],q[1]-from0[1])>S.round*k0;
      let a=0,b=own.length-1; while(a<b&&!far(own[a]))a++; while(b>a&&!far(own[b]))b--;
      const p=own[a], q=own[b], mx=(p[0]+q[0])/2, my=(p[1]+q[1])/2, r=Math.hypot(p[0]-q[0],p[1]-q[1])/2;
      const t=Math.atan2(q[1]-my,q[0]-mx), d=Math.cos(t+Math.PI/2)*(from0[0]-mx)+Math.sin(t+Math.PI/2)*(from0[1]-my)>0?1:-1;
      own.slice(a,b+1).forEach((v,k)=>k?path.lineTo(v[0],v[1]):path.moveTo(v[0],v[1]));
      path.arc(mx,my,r,t,t+Math.PI*d,d<0);
    }
    layers.push([g.fillStyle,path]);
  });
  // nothing of the robe, cape or collar may show on the cone's side of the brim
  const far=o=>brim.reduce((m,q)=>Math.hypot(q[0]-o[0],q[1]-o[1])>Math.hypot(m[0]-o[0],m[1]-o[1])?q:m,o);
  const A=far(centre(brim)), B=far(A), len=Math.hypot(B[0]-A[0],B[1]-A[1])||1, u=[(B[0]-A[0])/len,(B[1]-A[1])/len];
  let n=[-u[1],u[0]];const c=centre(cone);if((c[0]-A[0])*n[0]+(c[1]-A[1])*n[1]<0)n=[u[1],-u[0]];
  // only a small box in the corner where the cone meets the upper brim
  const K=cone[0][1]<cone[96][1]?cone[0]:cone[96], top=A[1]<B[1]?A:B;
  const l=Math.hypot(top[0]-K[0],top[1]-K[1])||1, v=[(top[0]-K[0])/l,(top[1]-K[1])/l];
  let w=[-v[1],v[0]];if((c[0]-K[0])*w[0]+(c[1]-K[1])*w[1]<0)w=[v[1],-v[0]];
  const grow=ease((raw-.08)/.1), a0=S.maskStart, a1=a0+S.maskLen*grow, d=S.maskWide*grow;
  const box=[[a0,0],[a1,0],[a1,d],[a0,d]].map(([t,o])=>[K[0]+v[0]*t+w[0]*o,K[1]+v[1]*t+w[1]*o]);
  const mask=new Path2D();mask.rect(-500,-500,1000,1000);
  box.forEach((q,k)=>k?mask.lineTo(q[0],q[1]):mask.moveTo(q[0],q[1]));mask.closePath();
  layers.forEach(([fill,path],i)=>{g.save();if(i<3)g.clip(mask,'evenodd');g.fillStyle=fill;g.fill(path);g.restore()});
  }
  g.restore();
}