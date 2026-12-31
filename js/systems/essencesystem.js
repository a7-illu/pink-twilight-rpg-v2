// systems/essenceSystem.js
import {
  MAP_SIZE, ESSENCE_COLLECT_RANGE_H, ESSENCE_COLLECT_RANGE_V,
  ESSENCE_RESPAWN_DELAY, ESSENCE_FLEE_RANGE, ESSENCE_FLEE_SPEED_BASE,
  SKILL_MAGNET // Make sure to use the active skill settings if imported
} from '../engine/constants.js';
import { player }              from '../engine/player.js';
import { worldObjects, spawnEssence } from '../engine/world.js';
import { gameState} from '../game/gameState.js';
import { updateInventoryUI }   from '../ui/InventoryUI.js';
import { keys }                from './controls2.js';
import { checkLevelProgression } from '../game/crafting.js';
import { flyingEssences } from './flyingEssences.js';


function _launchEssenceToOrb(obj) {
  
  // Remove from world
  const idx = worldObjects.indexOf(obj);
  if (idx !== -1) worldObjects.splice(idx, 1);
  // Respawn after delay
  setTimeout(spawnEssence, ESSENCE_RESPAWN_DELAY);

  flyingEssences.push({
  type: obj.type,

  startX:
    obj._lastScreenX ??
    window.innerWidth * 0.5,

  startY:
    obj._lastScreenY ??
    window.innerHeight * 0.5,

  frame: 0,
  duration: 40,
  counted: false,
});
console.log('collect obj', obj);

console.log(
  'collect props',
  Object.keys(obj)
);
}

const collectPrompt = document.getElementById('collect-prompt');

export function updateEssenceSystem() {
  const isMagnetActive = !!gameState.skillActive['magnet'];
  // Pull the extreme radius from your configurations dynamically (fallback to 25 if needed)
   const magnetRadius = SKILL_MAGNET.radius;

  // ── 1. MOVEMENT & MAGNET TRAILING LOGIC ───────────────────────
  for (const obj of worldObjects) {
    if (obj.type !== 'essence' && obj.type !== 'red_essence') continue;
    obj.age = (obj.age || 0) + 1;
    
    obj.vx = obj.vx ?? 0;
    obj.vy = obj.vy ?? 0;

    let dx = obj.x - player.x; 
    let dy = obj.y - player.y;
    
    // Handle toroidal map wrapping
    if (dx > MAP_SIZE / 2) dx -= MAP_SIZE; 
    if (dx < -MAP_SIZE / 2) dx += MAP_SIZE;
    if (dy > MAP_SIZE / 2) dy -= MAP_SIZE; 
    if (dy < -MAP_SIZE / 2) dy += MAP_SIZE;
    
    const dist = Math.hypot(dx, dy);

    if (!isMagnetActive) obj.spooked = false; // forget once the magnet ends
    if (isMagnetActive && dist < magnetRadius && !obj.spooked) {
      // 🧲 MAGNET VACUUM BEHAVIOR
      if (dist > 0.1) {
        // Accelerate items smoothly toward the player profile core
        const pullStrength = 0.15;
        obj.vx += ((-dx / dist) * pullStrength - obj.vx) * 0.2;
        obj.vy += ((-dy / dist) * pullStrength - obj.vy) * 0.2;
        
        // 🌟 Z-AXIS CORRECTION: Vacuum items right into the height profile of the Spirit Orb
        const targetOrbZ = player.z + 0.45; 
        obj.z = obj.z ?? 0.5;
        obj.z += (targetOrbZ - obj.z) * 0.2;
      }
    } 
    else if (obj.fleeing) {
      // 🏃 STANDARD FLEEING BEHAVIOR
        if (dist < ESSENCE_FLEE_RANGE && dist > 0 && !gameState.skillActive['stealth']) {
        const push = (ESSENCE_FLEE_RANGE - dist) / ESSENCE_FLEE_RANGE;
        const targetSpeed = ESSENCE_FLEE_SPEED_BASE * (1 + push * 2);
        obj.vx += ((dx / dist) * targetSpeed - obj.vx) * 0.12;
        obj.vy += ((dy / dist) * targetSpeed - obj.vy) * 0.12;
        obj.z = Math.min(1.2, (obj.z || 0) + 0.02);
        obj.fleeTimer = 60;
      } else {
        obj.vx *= 0.95; 
        obj.vy *= 0.95;
        if (obj.z > 0.18) obj.z -= 0.005;
        obj.fleeTimer = Math.max(0, (obj.fleeTimer || 0) - 1);
      }
    } 
    else {
      // FRICTION FOR STATIONARY ITEMS
      obj.vx *= 0.95;
      obj.vy *= 0.95;
    }

    // Apply velocities with global wrapping
    obj.x = (obj.x + obj.vx + MAP_SIZE) % MAP_SIZE;
    obj.y = (obj.y + obj.vy + MAP_SIZE) % MAP_SIZE;
  }

  const isDashing = !!gameState.skillActive['dash'];
  const orbFull    = gameState.essence >= (gameState.goalEssence || 10);
  const redOrbFull = gameState.redEssence >= (gameState.goalRedEssence || 20);
  const hasRedOrb = gameState.craftedSkills.has('redOrb');
  const RED_AS_WHITE = 6; // what a red essence is worth before you have the red orb
  const pending = flyingEssences.filter(f => !f.counted).length; // still flying to the orb
  const whiteLimit = gameState.goalEssence - (isMagnetActive ? 2 : 0);
  const whiteFull = gameState.orbBroken || gameState.essence + pending >= whiteLimit;
  let nearbyIndex  = null;
  let nearbyType   = null;

    // magnet is full: extra essence gets spooked and flees
  if (isMagnetActive && whiteFull) {
    for (const obj of worldObjects) {
      const isWhite = obj.type === 'essence' || (obj.type === 'red_essence' && !hasRedOrb);
      if (!isWhite) continue;

      let dx = Math.abs(player.x - obj.x);
      let dy = Math.abs(player.y - obj.y);
      if (dx > MAP_SIZE / 2) dx = MAP_SIZE - dx;
      if (dy > MAP_SIZE / 2) dy = MAP_SIZE - dy;

            if (!obj.spooked && Math.hypot(dx, dy) < 1.5) {
        obj.spooked = true; // the magnet ignores it from now on
        const away = Math.random() * Math.PI * 2;
        obj.vx = Math.cos(away) * 0.25; // the shove: bigger = flies farther
        obj.vy = Math.sin(away) * 0.25;
      }
    }
  }

    // keep the balance: if too many are fleeing, random ones calm down
  const MAX_FLEEING = 0.2; // 0.2 = at most 20% of essence flees
  const allWhite = worldObjects.filter(o => o.type === 'essence');
  const runners = allWhite.filter(o => o.fleeing);
  const BALANCE_SECONDS = 20; // bigger = slower
  const excess = runners.length - Math.floor(allWhite.length * MAX_FLEEING);
  if (excess > 0 && Math.random() < excess / (BALANCE_SECONDS * 60)) {
    const i = Math.floor(Math.random() * runners.length);
    runners[i].fleeing = false;
  }

  // ── 2. SCANNING COLLECTION ENTITIES ──────────────────────────
  if (!orbFull || !redOrbFull) {
    for (let i = worldObjects.length - 1; i >= 0; i--) {
      const obj = worldObjects[i];
      if (obj.type !== 'essence' && obj.type !== 'red_essence') continue;
            const countsAsWhite = obj.type === 'essence' || !hasRedOrb;
      if (countsAsWhite && (whiteFull || isDashing)) continue;
      if (!countsAsWhite && redOrbFull) continue;

      let dx = Math.abs(player.x - obj.x);
      let dy = Math.abs(player.y - obj.y);
      if (dx > MAP_SIZE / 2) dx = MAP_SIZE - dx;
      if (dy > MAP_SIZE / 2) dy = MAP_SIZE - dy;
      
      const distH = Math.hypot(dx, dy);
      const distV = Math.abs(player.z - (obj.z || 0));

      // 🌟 MAGNET BONUS: Expand horizontal collection threshold slightly when vacuumed 
      // to keep up with intense pulling speeds and clear dead-zones
      const pickupRangeH = isMagnetActive ? ESSENCE_COLLECT_RANGE_H * 1.5 : ESSENCE_COLLECT_RANGE_H;
      const pickupRangeV = isMagnetActive ? ESSENCE_COLLECT_RANGE_V * 2.0 : ESSENCE_COLLECT_RANGE_V;


      //console.log('scan',distH, pickupRangeH, distV,pickupRangeV);
      if (distH < pickupRangeH && distV < pickupRangeV) {
        //console.log(  'FOUND NEARBY', obj.type,  distH, distV);

        nearbyIndex = i; 
        nearbyType = obj.type;
        break;
      }
    }
    if (nearbyIndex !== null) {
 // console.log('nearbyIndex=', nearbyIndex);
}
  }

  // ── 3. AUTOMATED / MANUAL HARVEST PROCESSING ─────────────────
  //console.log( 'scan result:', nearbyIndex,'magnet:',isMagnetActive);
  if (nearbyIndex !== null) {
    // If magnet is running, pull it in AUTOMATICALLY without demanding KeyR
    if (isMagnetActive || keys['KeyR']) {
      const obj = worldObjects[nearbyIndex];
      
              if (obj.type === 'red_essence') {
        if (hasRedOrb) gameState.redEssence++;
                else gameState.essence = Math.min(whiteLimit - pending, gameState.essence + RED_AS_WHITE);
        worldObjects.splice(nearbyIndex, 1);
        if (!isMagnetActive) keys['KeyR'] = false;
        checkLevelProgression();
        updateInventoryUI();
      } else if (obj.type === 'essence' && !orbFull && !isDashing) {
        // White essence: launch flight animation; splice+respawn+increment all inside
        //console.log('collect check', obj.id,  obj.age,  obj._lastScreenX,  obj._lastScreenY);
        console.log('ABOUT TO LAUNCH', obj);
        _launchEssenceToOrb(obj);

        if (!isMagnetActive) keys['KeyR'] = false;
      }
    } else {
      // Show the manual prompt ONLY if magnet isn't vacuuming things up for you
      collectPrompt.style.display = gameState.canAscend ? 'none' : 'block';
    }
  } else {
    collectPrompt.style.display = 'none';
  }
  // ── Flying essence particles (screen-space) ──────────────────
  const orbFull2 = gameState.essence >= (gameState.goalEssence || 10);

  for (let i = flyingEssences.length - 1; i >= 0; i--) {
    const fe = flyingEssences[i];
    fe.frame++;

    // Credit at 80% through flight — feels snappy
    if (!fe.counted && fe.frame >= fe.duration * 0.8) {
      fe.counted = true;
      if (!orbFull2) {
        gameState.essence++;
        checkLevelProgression();
        updateInventoryUI();
      }
    }

    if (fe.frame >= fe.duration) flyingEssences.splice(i, 1);
  }
}