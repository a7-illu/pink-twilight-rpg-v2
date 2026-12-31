// systems/controls2.js
import { player }    from '../engine/player.js';
import { gameState, skillReady } from '../game/gameState.js';
import { updateInventoryUI } from '../ui/InventoryUI.js';
import { PLAYER_JUMP_FORCE, SKILL_ARROW, SKILL_LIGHTNING, MAP_SIZE } from '../engine/constants.js';
import { activateSkill, fireArrow, fireLightning, ARROW_HIT_RADIUS_MULT, ARROW_CRIT_RADIUS_MULT } from './skills.js';
import { craftSkill } from '../game/crafting.js';
import { canvas, getViewport } from '../engine/renderer.js';
import { monsters } from './monsterAI.js';


//console.log('controls2.js executing');

export const keys = {};
let spaceLocked = false;

function screenToWorld(clientX, clientY) {
  const VIRT_W = 960, VIRT_H = 540;
  const scaleX = canvas.width  / VIRT_W;
  const scaleY = canvas.height / VIRT_H;
  const scale  = Math.min(scaleX, scaleY);
  const offX   = (canvas.width  - VIRT_W*scale) / 2;
  const offY   = (canvas.height - VIRT_H*scale) / 2;

  const vx = (clientX - offX) / scale;
  const vy = (clientY - offY) / scale;

  const FOV_LOCAL = Math.PI/2;
  const PLAYER_DEPTH_LOCAL = 0.55;
  const MAP_SIZE_LOCAL = 120;
  const fovFactor = VIRT_W / (2 * Math.tan(FOV_LOCAL / 2));
  const pX        = PLAYER_DEPTH_LOCAL;
  const pY        = (vx - VIRT_W/2) / fovFactor * pX;

  const cos = Math.cos(player.dir), sin = Math.sin(player.dir);
  const wx  = player.x + cos * pX - sin * pY;
  const wy  = player.y + sin * pX + cos * pY;
  return { wx: (wx + MAP_SIZE_LOCAL) % MAP_SIZE_LOCAL, wy: (wy + MAP_SIZE_LOCAL) % MAP_SIZE_LOCAL };
}

//console.log('canvas:', canvas);
//console.log('registering click listener');
canvas.addEventListener('click', e => {
    // click on a craft icon above Kyo's head
  const craftIcon = (gameState._craftIcons || []).find(r =>
    e.clientX >= r.x && e.clientX <= r.x + r.w &&
    e.clientY >= r.y && e.clientY <= r.y + r.h);
  if (craftIcon) { if (craftIcon.craftable) craftSkill(craftIcon.id); return; }

  //console.log('CLICK', {arrowActive: gameState.skillActive['arrow'],shotsLeft: gameState.arrowShotsLeft,essence: gameState.essence});
  const VIRT_W = 960, VIRT_H = 540;
  const { scale, offX, offY } = getViewport();
  const vx = (e.clientX - offX) / scale;
  const vy = (e.clientY - offY) / scale;

  if (gameState.skillActive['arrow'] && gameState.arrowShotsLeft > 0) {
    const costPerShot = SKILL_ARROW.useCost;
    if (gameState.essence >= costPerShot) {
      gameState.essence -= costPerShot;
      updateInventoryUI();

      // Try to hit a monster by screen proximity
      let target = null;
let bestDist = Infinity;
let isCritShot = false;


//console.log(`[CLICK] monsters onScreen:`, monsters.map(m => m.actualOnScreen));

for (const m of monsters) {
  if (!m.actualOnScreen) continue;

  if (!Number.isFinite(m.screenX)) continue;
  //console.log(`screenRadius=${m.screenRadius?.toFixed(1)} drawnRadius=${m._debugRadius?.toFixed(1)}`);
  const d = Math.hypot(m.screenX - vx, m.screenY - vy);
  const hitRadius  = m.screenRadius * ARROW_HIT_RADIUS_MULT;
  const critRadius = m.screenRadius * ARROW_CRIT_RADIUS_MULT;
  //console.log(`[HIT CHECK] screenRadius=${m.screenRadius?.toFixed(1)} hitRadius=${hitRadius?.toFixed(1)} dist=${d.toFixed(1)}`);
  if (d < hitRadius && d < bestDist) {
    bestDist = d;
    target = m;
    isCritShot = d < critRadius;
    //console.log(`[HIT] click=(${vx.toFixed(0)},${vy.toFixed(0)}) center=(${m.screenX.toFixed(0)},${m.screenY.toFixed(0)}) dist=${d.toFixed(1)} hitR=${hitRadius.toFixed(1)} CRIT=${isCritShot}`);
  }
}

      // If no onScreen target, check world-space proximity for nearby/overhead monsters
      if (!target) {
  const FOV = Math.PI / 2;
  const fovFactor = VIRT_W / (2 * Math.tan(FOV / 2));
  const angleOffset = (vx - VIRT_W / 2) / fovFactor;
  const fireAngle = player.dir + angleOffset;

  let closestDist = 3.0;
  for (const m of monsters) {
    let dx = m.x - player.x;
    let dy = m.y - player.y;
    if (dx > MAP_SIZE/2) dx -= MAP_SIZE;
    if (dx < -MAP_SIZE/2) dx += MAP_SIZE;
    if (dy > MAP_SIZE/2) dy -= MAP_SIZE;
    if (dy < -MAP_SIZE/2) dy += MAP_SIZE;
    const d = Math.hypot(dx, dy);
    if (d >= closestDist) continue;

    const monsterAngle = Math.atan2(dy, dx);
    let angleDiff = Math.abs(monsterAngle - fireAngle);
    if (angleDiff > Math.PI) angleDiff = Math.PI * 2 - angleDiff;
    if (angleDiff > Math.PI / 3) continue; // must be within 60 degrees of click direction

    closestDist = d;
    target = m;
  }
}

      if (target) {
        let tx = target.x - player.x;
        let ty = target.y - player.y;
        if (tx > MAP_SIZE/2) tx -= MAP_SIZE;
        if (tx < -MAP_SIZE/2) tx += MAP_SIZE;
        if (ty > MAP_SIZE/2) ty -= MAP_SIZE;
        if (ty < -MAP_SIZE/2) ty += MAP_SIZE;
        const worldDist = Math.hypot(tx, ty);
        //console.log('firing at target', target.id, 'worldDist:', worldDist);

        if (worldDist > SKILL_ARROW.maxRange) {
          const fireAngle = Math.atan2(ty, tx);
          const cappedX = player.x + Math.cos(fireAngle) * SKILL_ARROW.maxRange;
          const cappedY = player.y + Math.sin(fireAngle) * SKILL_ARROW.maxRange;
          fireArrow(cappedX, cappedY, player.z, vx, vy, target, isCritShot); //console.log('FIRING ARROW');
        } else {
          fireArrow(target.x, target.y, target.z, vx, vy, target, isCritShot); //console.log('FIRING ARROW');
        }
      } else {
        const FOV = Math.PI / 2;
        const fovFactor = VIRT_W / (2 * Math.tan(FOV / 2));
        const angleOffset = (vx - VIRT_W / 2) / fovFactor;
        const fireAngle = player.dir + angleOffset;
        const missDist = 12;
        const targetX = player.x + Math.cos(fireAngle) * missDist;
        const targetY = player.y + Math.sin(fireAngle) * missDist;
        fireArrow(targetX, targetY, player.z, vx, vy);
      }

      if (gameState.arrowShotsLeft <= 0 || gameState.essence < costPerShot) {
        gameState.skillActive['arrow'] = false;
        gameState.skillCooldownFrames['arrow'] = SKILL_ARROW.cooldownFrames;
      }
    } else {
      gameState.skillActive['arrow'] = false;
      gameState.skillCooldownFrames['arrow'] = SKILL_ARROW.cooldownFrames;
    }
    return;
  }

  // ── 2. LIGHTNING CLICK ATTACK (unchanged) ──────────────────────────────
  if (gameState.craftedSkills.has('lightning') && gameState.skillActive['lightning']) {
    // ... your existing lightning code unchanged ...
  }
});
//console.log('listener attached'); window.addEventListener('click', () => {console.log('WINDOW CLICK');});

window.addEventListener('keydown', e => {
  //console.log('keydown fired:', e.code);
  const activeEl = document.activeElement;
  if (activeEl && activeEl.tagName === 'INPUT') return;

  if (e.code === 'Space') {
    e.preventDefault();
      if (!spaceLocked && !player.isJumping && gameState.ascendPhase === 0 && !gameState.isDead && !gameState.isReviving) {
      player.vV = PLAYER_JUMP_FORCE;
      player.isJumping = true;
      player.landTimer = 0;
      spaceLocked = true;
    }
  }

  if (e.code === 'KeyI') {
    document.getElementById('inventory-ui').classList.toggle('hidden-ui');
  }

  if (e.code === 'KeyE' && gameState.canAscend && gameState.ascendPhase === 0) {
    //console.log('E pressed:', 'canAscend:', gameState.canAscend, 'ascendPhase:', gameState.ascendPhase);
  gameState.ascendPhase = 1;
  gameState.ascendTimer = 0;
  const prompt = document.getElementById('ascend-prompt');
  //console.log('hiding prompt, element:', prompt);
  if (prompt) prompt.style.display = 'none';
}
if (gameState.ascendPhase === 0 && !gameState.isDead && !gameState.isReviving) {
 // 🌟 FIXED: Accept both location codes so QWERTY and QWERTZ keyboards trigger instantly!
  if (e.code === 'Digit1') { if (skillReady('dash')) activateSkill('dash'); }
  if (e.code === 'KeyH')   { if (skillReady('heal')) activateSkill('heal'); }
  if (e.code === 'Digit2') { if (skillReady('arrow')) activateSkill('arrow'); }
  // Triggers if you press the key next to T OR if the system registers a 'z' character!
  if (e.code === 'KeyY' || e.code === 'KeyZ' || e.key.toLowerCase() === 'y' || e.key.toLowerCase() === 'z') { 
    if (skillReady('stealth')) activateSkill('stealth'); 
  }
  if (e.code === 'Digit3') { if (skillReady('lightning')) activateSkill('lightning'); }
  if (e.code === 'Digit4') { if (skillReady('magnet')) activateSkill('magnet'); }
}
  keys[e.code] = true;
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
});

window.addEventListener('keyup', e => {
  if (e.code === 'Space') spaceLocked = false;
  keys[e.code] = false;
});
