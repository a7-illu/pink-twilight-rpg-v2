// systems/skills.js
import {
  SKILL_DASH, SKILL_HEAL, SKILL_ORB_SPACE_1,
  SKILL_ARROW, SKILL_STEALTH, SKILL_ORB_SPACE_2,
  SKILL_LIGHTNING, SKILL_MAGNET, SKILL_RED_ORB,
  MONSTER_ATTACK_RANGE, PLAYER_MAX_HP,
  DASH_SPEED_MULTIPLIER, 
} from '../engine/constants.js';
import { player }    from '../engine/player.js';
import { gameState, skillReady } from '../game/gameState.js'; // 🌟 Cleaned out startSkillCooldown import
import { worldObjects } from '../engine/world.js';
import { monsters, damageMonster, stunMonster } from './monsterAI.js';
import { MAP_SIZE, PLAYER_DEPTH, VIRT_H }  from '../engine/constants.js';
import { updateInventoryUI } from '../ui/InventoryUI.js';
import { hpCap } from '../game/orbRepair.js';

//console.log('SKILLS LOADED');

export const projectiles = [];
export const ARROW_HIT_RADIUS_MULT  = 1.5;
export const ARROW_CRIT_RADIUS_MULT = 0.7;

const SKILLS = {
  dash:      SKILL_DASH,
  heal:      SKILL_HEAL,
  orb1:      SKILL_ORB_SPACE_1,
  arrow:     SKILL_ARROW,
  stealth:   SKILL_STEALTH,
  orb2:      SKILL_ORB_SPACE_2,
  lightning: SKILL_LIGHTNING,
  magnet:    SKILL_MAGNET,
  redOrb:    SKILL_RED_ORB,
};

export function getDashSpeedMult() {
  return gameState.skillActive['dash'] ? DASH_SPEED_MULTIPLIER : 1.0;
}

export function isStealthActive() {
  return !!gameState.skillActive['stealth'];
}

export function activateSkill(skillId) {
  const def = SKILLS[skillId];
  if (!def) return;
  if (!gameState.craftedSkills.has(skillId)) return;
  if (!skillReady(skillId)) return;
  if (def.passive) return;

  // For projectile targeting modes, check if they have at least enough essence for 1 cast to enter stance
  if (gameState.essence < def.useCost) return;

  // Immediate cast skills subtract essence instantly
  if (skillId !== 'arrow' && skillId !== 'lightning') {
    gameState.essence -= def.useCost;
    updateInventoryUI();
  }

  switch (skillId) {
    case 'dash':
      gameState.skillActive['dash'] = true;
      gameState.skillTimer['dash']  = def.duration;
      gameState.skillCooldownFrames['dash'] = def.cooldownFrames;
      break;

    case 'heal':
      gameState.skillActive['heal'] = true;
      gameState.skillTimer['heal']  = def.duration;
      gameState.healTickTimer = 0;
      player.healGlowTimer = def.duration;
      for (const m of monsters) {
        if (m.aggroed) { stunMonster(m, def.stunDuration); break; }
      }
      gameState.skillCooldownFrames['heal'] = def.cooldownFrames;
      break;

    case 'arrow':
      // Enter targeting stance
      if (gameState.skillActive['arrow']) return;
      gameState.skillActive['arrow'] = true;
      gameState.arrowShotsLeft = def.shotsPerUse;
      break;

    case 'stealth':
      gameState.skillActive['stealth'] = true;
      gameState.skillTimer['stealth']  = def.duration;
      gameState.skillCooldownFrames['stealth'] = def.cooldownFrames;
      break;

    case 'lightning':
      fireLightning();
      break;

    case 'magnet':
      gameState.skillActive['magnet'] = true;
      gameState.skillTimer['magnet']  = def.duration;
      gameState.skillCooldownFrames['magnet'] = def.cooldownFrames;
      break;

    default:
      break;
  }
}

export function fireArrow(targetWorldX, targetWorldY, targetZ, targetVX, targetVY, targetMonster = null, isCrit = false) {
  //console.log('fireArrow called');
  if (gameState.arrowShotsLeft <= 0) return;

const spawnX = player.x + Math.cos(player.dir) * PLAYER_DEPTH;
const spawnY = player.y + Math.sin(player.dir) * PLAYER_DEPTH;

  let dx = targetWorldX - spawnX;
  let dy = targetWorldY - spawnY;
  if (dx >  MAP_SIZE / 2) dx -= MAP_SIZE;
  if (dx < -MAP_SIZE / 2) dx += MAP_SIZE;
  if (dy >  MAP_SIZE / 2) dy -= MAP_SIZE;
  if (dy < -MAP_SIZE / 2) dy += MAP_SIZE;

  const len = Math.hypot(dx, dy) || 1;
  const speed = 0.6;
  const ticksToTarget = Math.max(1, Math.floor(len / speed));
  const verticalDiff = targetZ - (player.z || 0.28);
  const peakJumpHeight = Math.max(0.1, 0.3 + verticalDiff * 2);
  const MAX_VISUAL_TICKS = 32;
  

  projectiles.push({
    x: spawnX,
    y: spawnY,
    z: player.z || 0,
    dx: (dx / len) * speed,
    dy: (dy / len) * speed,
    type: 'arrow',
    currentTick: 0,
    maxTicks: MAX_VISUAL_TICKS,        // visual always the same
    collisionTicks: ticksToTarget,         // real arrival time
    startZ: player.z || 0,
    targetZ,
    targetVX,  // virtual screen X of click
    targetVY,  // virtual screen Y of click
    peakJumpHeight,
    targetX: targetWorldX,
    targetY: targetWorldY,
    damage: 5, // base, crit handled on hit
    worldDist: len,
    targetMonster,
    isCrit,
  });
  //console.log('projectiles:', projectiles.length);

  gameState.arrowShotsLeft--;
}

export function fireLightning() {
  const def = SKILL_LIGHTNING;
  
  // 🌟 DESIGN SHIFT: Lightning now centers directly on the player profile
  // targetX and targetY lock to player position, creating an area-of-effect field around Kyo
  projectiles.push({
    x: player.x, y: player.y, z: 0,
    dx: 0, dy: 0,
    type: 'lightning',
    timer: def.duration,
    maxRange: 0,
    distTravelled: 0,
    targetX: player.x, targetY: player.y,
    bonusDamage: def.bonusDamage,
  });
  
  // Consume essence cost immediately upon weapon deployment
  gameState.essence -= def.useCost;
  updateInventoryUI();
  
  // Trigger cooldown immediately on use
  gameState.skillCooldownFrames['lightning'] = def.cooldownFrames;
  gameState.skillActive['lightning'] = false; // Reset targeting state stance
}

export function updateSkills() {
  // 1. Handle Cooldown Timers (This is the part you asked about—kept safe!)
  for (const key in gameState.skillCooldownFrames) {
    if (gameState.skillCooldownFrames[key] > 0) {
      gameState.skillCooldownFrames[key]--;
    }
  }

  // 2. Handle Duration Tracking (Kept safe as well!)
  for (const id of Object.keys(gameState.skillTimer)) {
    if (gameState.skillTimer[id] > 0) {
      gameState.skillTimer[id]--;
      if (gameState.skillTimer[id] <= 0) {
        gameState.skillActive[id] = false;
      }
    }
  }

  if (player.healGlowTimer > 0) player.healGlowTimer--;
  if (gameState.skillActive['heal']) {

  gameState.healTickTimer++;

  if (gameState.healTickTimer >= 30) {

    gameState.healTickTimer = 0;

    gameState.hp = Math.min(
      hpCap(),
    gameState.hp + 1
    );
    if (gameState.scarHp && gameState.hp > gameState.scarHp) gameState.scarHp = gameState.hp;
    if (gameState.scarHp >= gameState.maxHp) gameState.scarHp = 0;   // fully healed
  }
}





  // 4. Projectile Updating and Collision Checks (Arrow & Player-Centered Lightning AoE)
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];

    //console.log(`[updateSkills] projectile type: ${p.type}, currentTick: ${p.currentTick}, maxTicks: ${p.maxTicks}`); // ← temp


    if (p.type !== 'arrow') p.timer--;

    if (p.type === 'arrow') {
      //console.log('updating arrow', p.currentTick);
      // 1. Advance the lifecycle ticker forward
      p.currentTick++;

      // Linearly advance position toward coordinates
      p.x = (p.x + p.dx + MAP_SIZE) % MAP_SIZE;
      p.y = (p.y + p.dy + MAP_SIZE) % MAP_SIZE;

      // 2. Parabolic Jump Arc Percentage (0.0 at launch -> 1.0 at destination)
      const progress = Math.min(1.0, p.currentTick / p.maxTicks);
      
      // Beautiful bell curve offset algorithm
      const verticalArcOffset = Math.sin(progress * Math.PI) * p.peakJumpHeight;
      
      // Update its structural height property!
      p.z = p.startZ + (p.targetZ - p.startZ) * progress + verticalArcOffset;

      if (p.currentTick >= 8) {
          //console.log(`[Arrow] tick:${p.currentTick} collisionTicks:${p.collisionTicks} hasTarget:${!!p.targetMonster} targetAlive:${p.targetMonster ? monsters.includes(p.targetMonster) : 'n/a'}`);

  if (p.targetMonster && monsters.includes(p.targetMonster)) {
  const m = p.targetMonster;
  if (p.currentTick >= p.collisionTicks) {
    damageMonster(m, p.isCrit ? 10 : 5, p.isCrit);
    p.targetMonster = null;
    p.hitDealt = true;
  }
} else if (!p.hitDealt) {
  // miss — no target was clicked, no damage
}
}

      // 🎯 TARGET TERMINATION DETECTOR: Stop flying instantly when click point is reached
      if (i < projectiles.length && p.currentTick >= p.maxTicks) {

    //console.log(`[updateSkills] SPLICING arrow at tick ${p.currentTick}/${p.maxTicks}`); // ← temp


        projectiles.splice(i, 1);
      }
    }
    else if (p.type === 'lightning') {
      if (p.timer === SKILL_LIGHTNING.duration - 1) {
        for (const m of monsters) {
          let dx = p.targetX - m.x;
          let dy = p.targetY - m.y;
          if (dx >  MAP_SIZE/2) dx -= MAP_SIZE;
          if (dx < -MAP_SIZE/2) dx += MAP_SIZE;
          if (dy >  MAP_SIZE/2) dy -= MAP_SIZE;
          if (dy < -MAP_SIZE/2) dy += MAP_SIZE;
          
          if (Math.hypot(dx, dy) < m.size + 2.5) {
            damageMonster(m, gameState.essence + (p.bonusDamage || 8, false));
          }
        }
      }
      if (p.timer <= 0) projectiles.splice(i, 1);
    }
  }
}