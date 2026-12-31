// systems/monsterAI.js
import {
  MAP_SIZE,
  MONSTER_COUNT_L2, MONSTER_COUNT_L3, MONSTER_COUNT_L4,
  MONSTER_HP_L2, MONSTER_HP_L3, MONSTER_HP_L4,
  MONSTER_DAMAGE_L2, MONSTER_DAMAGE_L3, MONSTER_DAMAGE_L4,
  MONSTER_ATTACK_RATE, MONSTER_AGGRO_RANGE, MONSTER_DEAGGRO_RANGE,
  MONSTER_BACK_AGGRO_DAMPENING,
  MONSTER_WANDER_SPEED, MONSTER_CHASE_SPEED, MONSTER_SLOW_RANGE,
  MONSTER_ATTACK_RANGE, MONSTER_SIZE_MIN, MONSTER_SIZE_MAX,
  MONSTER_TENTACLE_COUNT, PLAYER_MAX_HP,
  LEVEL_SKILL_POOLS, PLAYER_DEFAULT_Z, SKILL_ORDER, GOLD_TENTACLES,
} from '../engine/constants.js';
import { player } from '../engine/player.js';
import { getCollisionState } from '../engine/collision.js';
import { worldObjects, initWorld, spawnEssence, addViewEssences } from '../engine/world.js';
import { gameState, getSkillDef, skillTier, goalFromSkills } from '../game/gameState.js';
import { updateInventoryUI } from '../ui/InventoryUI.js';
import { checkLevelProgression } from '../game/crafting.js';
import { hpCap } from '../game/orbRepair.js';

export const monsters = [];

export function wrappedDelta(ax, ay, bx, by) {
  let dx = bx - ax, dy = by - ay;
  if (dx > MAP_SIZE / 2) dx -= MAP_SIZE;
  if (dx < -MAP_SIZE / 2) dx += MAP_SIZE;
  if (dy > MAP_SIZE / 2) dy -= MAP_SIZE;
  if (dy < -MAP_SIZE / 2) dy += MAP_SIZE;
  return { dx, dy };
}

function monsterHp() { return gameState.level >= 4 ? MONSTER_HP_L4 : gameState.level >= 3 ? MONSTER_HP_L3 : MONSTER_HP_L2; }
function monsterDamage() { return gameState.level >= 4 ? MONSTER_DAMAGE_L4 : gameState.level >= 3 ? MONSTER_DAMAGE_L3 : MONSTER_DAMAGE_L2; }
function monsterCount() { return gameState.level >= 4 ? MONSTER_COUNT_L4 : gameState.level >= 3 ? MONSTER_COUNT_L3 : MONSTER_COUNT_L2; }

export function spawnMonsters() {
  monsters.length = 0;
  const count = monsterCount();
  for (let i = 0; i < count; i++) spawnOne();

  if (gameState.secondChance && !gameState.goldGone) {
    const m = monsters[0];                 // the first one becomes the gold one
    m.gold = true;
    for (const i of GOLD_TENTACLES) {
  m.tentacles[i].length = 1.9;
  m.tentacles[i].thickness = 18;
}
    if (gameState.goldTamed) { m.tamed = true; m.white = 1; }
  }
}

const MONSTER_VIS_SIZE_MIN = 0.1;
const MONSTER_VIS_SIZE_MAX = 0.12;

function buildTentacles(count, thickness) {
  return Array.from({ length: count }, () => ({
    phase: Math.random() * 100,
    length: 0.25 + Math.random() * (18 * 0.1),
    thickness: 2 + Math.random() * thickness,
    sway: 22 + Math.random() * 65,
  }));
}

function buildSpots(count, spotSize, distribution) {
  return Array.from({ length: count }, () => ({
    angle: Math.random() * Math.PI * 2,
    distance: Math.random() * (distribution * 0.01),
    radius: 1 + Math.random() * spotSize,
    speed: 0.0003 + Math.random() * 0.001,
    movement: 0.2 + Math.random() * 0.8,
    offset: Math.random() * 1000,
    alphaPhase: Math.random() * 1000,
    alphaSpeed: 0.0005 + Math.random() * 0.002,
    alphaMin: 0.15 + Math.random() * 0.35,
  }));
}

function badSpawnSpot(x, y) {
  const { dx, dy } = wrappedDelta(player.x, player.y, x, y);
  const turn = Math.atan2(dy, dx) - player.dir;                   // angle away from where you look
  const angle = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
  return Math.hypot(dx, dy) < MONSTER_AGGRO_RANGE * 1.5 || angle < Math.PI / 3;
}

function spawnOne(hpOverride) {
  let x, y;
  do {
    x = Math.random() * MAP_SIZE;
    y = Math.random() * MAP_SIZE;
    } while (badSpawnSpot(x, y));

  const size = MONSTER_VIS_SIZE_MIN + Math.random() * (MONSTER_VIS_SIZE_MAX - MONSTER_VIS_SIZE_MIN);
  const maxHp = hpOverride ?? monsterHp();

  const tentacleCount = MONSTER_TENTACLE_COUNT;
  const tentacleThickness = 1 + Math.random() * 29;

  const vis = {
    blobSize: 55 + Math.random() * 30,
    wobble: 8 + Math.random() * 10,
    blobWobble: 6 + Math.random() * 8,
    blobWobbleSpeed: 10 + Math.random() * 8,
    tentacleMovement: 7 + Math.random() * 6,
    tentacleSpeed: 3 + Math.random() * 4,
    spotCount: 10 + Math.floor(Math.random() * 8),
    spotSize: 3 + Math.random() * 4,
    spotMovement: 3 + Math.random() * 5,
    spotDistribution: 45 + Math.random() * 20,
  };

  const tentacles = buildTentacles(tentacleCount, tentacleThickness);
  const spots = buildSpots(vis.spotCount, vis.spotSize, vis.spotDistribution);

  const rp = {
    blobSize: vis.blobSize,
    blobWobble: vis.blobWobble,
    spotSize: vis.spotSize,
  };

  const IDLE_TENTACLE_SPEED = 5;
  const IDLE_TENTACLE_MOVEMENT = 21;
  const IDLE_BLOB_WOBBLE_SPEED = 55;
  const IDLE_SPOT_MOVEMENT = 20;

  const AGGRO_TENTACLE_SPEED = 30;
  const AGGRO_TENTACLE_MOVEMENT = 30;
  const AGGRO_BLOB_WOBBLE_SPEED = 30;
  const AGGRO_SPOT_MOVEMENT = 50;

  const floatHeight = 0.38 + Math.random() * 0.15;

  monsters.push({
    x, y, z: floatHeight, size, maxHp, hp: maxHp,
    damage: monsterDamage(),
    aggroed: false, attackTimer: 0, stunTimer: 0, hitFlashTimer: 0, // Initialize explicitly
    wanderAngle: Math.random() * Math.PI * 2,
    wanderTimer: 0,
    tentacleSeeds: Array.from({ length: tentacleCount }, () => Math.random() * 100),
    tentaclePhases: Array.from({ length: tentacleCount }, () => Math.random() * Math.PI * 2),
    wobblePhase: Math.random() * Math.PI * 2,
    dotPhases: Array.from({ length: 5 }, () => Math.random() * Math.PI * 2),
    vis,
    tentacles,
    spots,
    renderProps: rp,
    animTentacleSpeed: IDLE_TENTACLE_SPEED,
    animTentacleMovement: IDLE_TENTACLE_MOVEMENT,
    animBlobWobbleSpeed: IDLE_BLOB_WOBBLE_SPEED,
    animSpotMovement: IDLE_SPOT_MOVEMENT,
    _idleTentacleSpeed: IDLE_TENTACLE_SPEED,
    _idleTentacleMovement: IDLE_TENTACLE_MOVEMENT,
    _idleBlobWobbleSpeed: IDLE_BLOB_WOBBLE_SPEED,
    _idleSpotMovement: IDLE_SPOT_MOVEMENT,
    _aggroTentacleSpeed: AGGRO_TENTACLE_SPEED,
    _aggroTentacleMovement: AGGRO_TENTACLE_MOVEMENT,
    _aggroBlobWobbleSpeed: AGGRO_BLOB_WOBBLE_SPEED,
    _aggroSpotMovement: AGGRO_SPOT_MOVEMENT,
    id: Math.random(),
    lockOffset: {
      x: (Math.random() - 0.5) * 0.002,
      y: (Math.random() - 0.5) * 0.002,
      phase: Math.random() * Math.PI * 2,
      speed: 0.02 + Math.random() * 0.02
    },
  });
}

function updateGold(m, dist) {
  m.aggroed = false;                                          // no chasing, no normal attacks
  m.reveal = Math.max(0, Math.min(1, (7 - dist) / 3));        // gold shows from 7, full at 4

  if (m.timesHit && !m.tamed) {                               // you attacked it
    m.gold = false;
    gameState.goldGone = true;
    return;
  }

  const still = m.lastX === player.x && m.lastY === player.y && !player.isJumping;
  m.lastX = player.x;
  m.lastY = player.y;

  const usingSkill = Object.values(gameState.skillActive).some(Boolean);
  const calm = still && dist < 3 && !usingSkill && !gameState.isDead && !m.tamed;
  m.calm = calm ? (m.calm || 0) + 1 : 0;

  // the test of courage: 8 small hits over 2 seconds
  if (calm && m.calm % 30 === 0) {
    const lv = Math.max(1, Math.min(3, gameState.level - 1));
    const total = Math.floor(gameState.maxHp * lv / 8);       // 12, 25 or 37 of 100
    gameState.hp = Math.max(1, gameState.hp - total / 8);
    player.useEffectTimer = 18;
  }

  if (m.calm >= 240) { m.tamed = true; gameState.goldTamed = true; }
  if (m.tamed) m.white = Math.min(1, (m.white || 0) + 1 / 360);
}

export function updateMonsters() {
  if (!gameState.monstersActive) return;

    if (gameState.ascendPhase > 0 || gameState.isDead || gameState.isReviving) {
    for (const m of monsters) {
      m.aggroed = false;
      m.attackTimer = 0;
    }
  }

  let died = false;

  for (let mi = monsters.length - 1; mi >= 0; mi--) {
    if (died) break;

    const m = monsters[mi];
    if (!m) continue;

    // 🌟 PLACE FOUND: Count down the hitFlashTimer safely inside the main loop
    if (m.hitFlashTimer > 0) {
      m.hitFlashTimer--;
    }
    if (m.critFlashTimer > 0) {
      m.critFlashTimer--;
    }
    // 🌟 TICK DOWN THE HP BAR STEALTH FLASH TIMER EACH FRAME:
    if (m.hpFlashTimer > 0) {
      m.hpFlashTimer--;
    }

    // 1. Handle Death
    if (m.hp <= 0) {
      if (gameState.level >= 3) {
        worldObjects.push({
          id: Math.random(), x: m.x, y: m.y, z: 0.1,
          type: 'red_essence', size: 0.2,
          phase: Math.random() * 10, collidable: false, fleeing: false, fleeTimer: 0,
        });
      }
      monsters.splice(mi, 1);
      setTimeout(() => { if (gameState.monstersActive) spawnOne(); }, 8000);
      continue;
    }

    // 🌟 UPDATED STUN LOGIC: Now the hit indicator stays red for the full duration of the stun timer!
    if (m.stunTimer > 0) { 
      m.stunTimer--; 
      continue; 
    }

       // 2. Distance & Aggro Logic
    const { dx, dy } = wrappedDelta(m.x, m.y, player.x, player.y);
    const dist = Math.hypot(dx, dy);

    if (gameState.ascendPhase > 0 || gameState.isDead || gameState.isReviving || gameState.gameOver) {
      m.aggroed = false;
    } else {
      if (!m.aggroed && dist < MONSTER_AGGRO_RANGE * (gameState.goldGone ? 1.25 : 1)) m.aggroed = true;
      if (m.aggroed && dist > MONSTER_DEAGGRO_RANGE) m.aggroed = false;
      if (gameState.skillActive['stealth']) m.aggroed = false;
    }

      if (m.gold) updateGold(m, dist);

    // 3. MOVEMENT Logic
    if (m.aggroed) {
      const maxFollowSpeed = MONSTER_CHASE_SPEED;

      m.lockOffset.phase += m.lockOffset.speed;
      const driftX = m.lockOffset.x + Math.sin(m.lockOffset.phase) * 0.2;
      const driftY = m.lockOffset.y + Math.cos(m.lockOffset.phase * 0.7) * 0.2;

      const targetDx = dx + driftX;
      const targetDy = dy + driftY;

      const lerpStrength = 0.8;
      let stepX = targetDx * lerpStrength;
      let stepY = targetDy * lerpStrength;

      const stepMag = Math.hypot(stepX, stepY);
      if (stepMag > maxFollowSpeed) {
        const ratio = maxFollowSpeed / stepMag;
        stepX *= ratio;
        stepY *= ratio;
      }

      const nextX = m.x + stepX;
const nextY = m.y + stepY;

if (!getCollisionState(nextX, nextY, m.z).blocked) {

  m.x = (nextX + MAP_SIZE) % MAP_SIZE;
  m.y = (nextY + MAP_SIZE) % MAP_SIZE;

} else {

  let moved = false;

  // try X only
  if (!getCollisionState(nextX, m.y, m.z).blocked) {
    m.x = (nextX + MAP_SIZE) % MAP_SIZE;
    moved = true;
  }

  // try Y only
  if (!getCollisionState(m.x, nextY, m.z).blocked) {
    m.y = (nextY + MAP_SIZE) % MAP_SIZE;
    moved = true;
  }

  // completely stuck
  if (!moved) {

    m.treeAvoidDir ??= (Math.random() < 0.5 ? -1 : 1);

    const perpX = -stepY * m.treeAvoidDir;
    const perpY =  stepX * m.treeAvoidDir;

    const perpLen = Math.hypot(perpX, perpY);

    if (perpLen > 0) {

      const avoidX =
        m.x + (perpX / perpLen) * maxFollowSpeed;

      const avoidY =
        m.y + (perpY / perpLen) * maxFollowSpeed;

      if (!getCollisionState(avoidX, avoidY, m.z).blocked) {

        m.x = (avoidX + MAP_SIZE) % MAP_SIZE;
        m.y = (avoidY + MAP_SIZE) % MAP_SIZE;
      }
    }
  }
}
    } else {
      if (--m.wanderTimer <= 0) {
        m.wanderAngle += (Math.random() - 0.5) * 1.5;
        m.wanderTimer = 60 + Math.random() * 120;
      }

      const moveX = Math.cos(m.wanderAngle);
      const moveY = Math.sin(m.wanderAngle);
      const nextX = m.x + moveX * MONSTER_WANDER_SPEED;
      const nextY = m.y + moveY * MONSTER_WANDER_SPEED;

      if (!getCollisionState(nextX, nextY, m.z).blocked) {
        m.x = (nextX + MAP_SIZE) % MAP_SIZE;
        m.y = (nextY + MAP_SIZE) % MAP_SIZE;
      } else {
        m.wanderAngle += Math.PI * (0.5 + Math.random());
        m.wanderTimer = 30;
      }
    }

    // 4. ATTACK LOGIC
    if (
    gameState.ascendPhase === 0 &&
  !gameState.isReviving &&
  m.aggroed &&
  dist <= (MONSTER_ATTACK_RANGE + 0.6)
) {
      m.attackTimer++;
      if (m.attackTimer >= MONSTER_ATTACK_RATE) {
        m.attackTimer = 0;
        const dodged = player.isJumping && Math.random() < 0.5;   // 0.5 = half the hits miss in mid-air
        if (!gameState.skillActive['stealth'] && !dodged) {
          gameState.hp = Math.max(0, gameState.hp - m.damage);
          player.useEffectTimer = 25;
          if (gameState.hp <= 0) {
            died = true;
            triggerDeath();
          }
        }
      }
    } else {
      m.attackTimer = Math.max(0, m.attackTimer - 0.5);
    }

    // 5. ANIMATION LERPING
    const lerpRate = 0.15;
    const tSpeed = m.aggroed ? m._aggroTentacleSpeed : m._idleTentacleSpeed;
    const tMove = m.aggroed ? m._aggroTentacleMovement : m._idleTentacleMovement;
    const bWob = m.aggroed ? m._aggroBlobWobbleSpeed : m._idleBlobWobbleSpeed;
    const sMove = m.aggroed ? m._aggroSpotMovement : m._idleSpotMovement;

    m.animTentacleSpeed += (tSpeed - m.animTentacleSpeed) * lerpRate;
    m.animTentacleMovement += (tMove - m.animTentacleMovement) * lerpRate;
    m.animBlobWobbleSpeed += (bWob - m.animBlobWobbleSpeed) * lerpRate;
    m.animSpotMovement += (sMove - m.animSpotMovement) * lerpRate;

    const tentaclePhaseStep = m.animTentacleSpeed * 0.002;
    for (let t = 0; t < m.tentaclePhases.length; t++) {
      m.tentaclePhases[t] += tentaclePhaseStep + m.tentacleSeeds[t] * 0.0001;
    }
    m.wobblePhase += 0.005;
  }
}

export function triggerDeath() {
  // fainting cancels the escape spell
gameState.redEssence = 0;
gameState.canAscend = false;
gameState._ascendPromptScheduled = false;   // lets the message appear again next time
document.getElementById('ascend-prompt').style.display = 'none';
  // the skill you crafted most recently is lost first
  const owned = [...gameState.craftedSkills];
  const lostId = owned.length ? owned[owned.length - 1] : null;

      let notifMsg;

  if (lostId) {
    // you still have a skill: lose the newest one
    gameState.craftedSkills.delete(lostId);
    notifMsg = `✦ You fainted — lost skill: ${getSkillDef(lostId)?.label ?? lostId}`;
    if (lostId === 'orb1' || lostId === 'orb2') {
      gameState.level = Math.min(gameState.level, lostId === 'orb1' ? 2 : 3);
      notifMsg = `✦ You fainted — dropped to Lv ${gameState.level - 1}`;
    }
  } else if (gameState.orbBroken || gameState.orbRepaired) {
    // already broken, or repaired once before: game over
    gameState.orbBroken = true;
    gameState.gameOver = true;
    notifMsg = '✦ You fainted — you only have 1 HP left!';
  } else {
    // no skills left: the orb breaks
    gameState.orbBroken = true;
        notifMsg = gameState.essence > 0
      ? '✦ You fainted — your essence scattered!'
      : '✦ You fainted!';
  }

  gameState.goalEssence = goalFromSkills();
  gameState._deathNotif = { msg: notifMsg, timer: 300 };
  gameState.deathTimer = 180;
  gameState.isDead = true;
  gameState.deathStart = performance.now();
  gameState._essenceAfterDeath = lostId ? Math.min(5, gameState.essence) : 0;
  gameState.essence = 0;
  gameState.skillActive = {};

    if (gameState.gameOver) {
    setTimeout(resetToLevelStart, 2500);   // fall first, wake up 2.5 seconds later
    return;
  }

  setTimeout(() => {
    gameState.isDead = false;
    gameState.isReviving = true;
    gameState.reviveStart = performance.now();
    player.walkFactor = 0;
    player.stealthLerp = 0;
    player.healGlowLerp = 0;
    player.capeLift = 0;
    player.capeBottomY = 0;
    player.capeMidY = 0;
    player.capeFlareSmooth = 0;
    player.landTimer = 0;
    resetToLevelStart();
  }, 10000 - 4800);
}

function resetToLevelStart() {
  player.x = 60;
  player.y = 60;
  initWorld();
    // nudge any essence away from where Kyo wakes up
  for (const o of worldObjects) {
    if (o.type !== 'essence' && o.type !== 'red_essence') continue;
    const { dx, dy } = wrappedDelta(player.x, player.y, o.x, o.y);
    if (Math.hypot(dx, dy) < 8) o.x = (o.x + 20) % MAP_SIZE;
  }

  if (gameState.gameOver) addViewEssences(8);   // 8 = how many extra
  monsters.length = 0;
   if (gameState.orbBroken) gameState.monstersActive = true;
   if (gameState.monstersActive) spawnMonsters();

  
  player.z = PLAYER_DEFAULT_Z;
  player.vV = 0;
  player.isJumping = false;

  gameState.essence = gameState._essenceAfterDeath ?? 0;
  gameState.redEssence = 0;
  gameState.hp = gameState.scarHp || hpCap();
  if (gameState.gameOver) gameState.hp = 1;   // wake up barely alive (If you want it harsher, so that any death by the spell ends the game (even after just fleeing with low HP), use this as the added line instead: gameState.gameOver = true;)
  gameState.skillActive = {};
  gameState.skillTimer = {};
  gameState.skillCooldownFrames = {};
  gameState.arrowShotsLeft = 0;

  const uncrafted = (LEVEL_SKILL_POOLS[gameState.level] || [])
    .filter(s => !gameState.craftedSkills.has(s.id));
  gameState.showCraftPrompt = gameState.level >= 2 && uncrafted.length > 0;

  checkLevelProgression();
  updateInventoryUI();
}

// 🌟 FIXED: Changed 'm' to match the 'monster' variable parameter name perfectly
export function damageMonster(monster, amount, isCrit = false) {
  if (!monster.aggroed) {
    monster.hpFlashTimer = 300;
  }

  monster.timesHit ??= 0;
  monster.timesHit++;

  if (monster.timesHit >= 2) {
    monster.aggroed = true;
  }

  monster.hp = Math.max(0, monster.hp - amount);

monster.hitFlashTimer = isCrit ? 32 : 12;
monster.lastHitWasCrit = isCrit;
}

// 🌟 FIXED & SYNCED: Stun indicators now match your stun duration perfectly!
export function stunMonster(monster, frames) {
  monster.stunTimer = frames;
  monster.hitFlashTimer = frames; 
}

export function getClosestAggroedMonster() {
  let closest = null, minDist = Infinity;
  for (const m of monsters) {
    if (!m.aggroed) continue;
    const { dx, dy } = wrappedDelta(m.x, m.y, player.x, player.y);
    const d = Math.hypot(dx, dy);
    if (d < minDist) { minDist = d; closest = m; }
  }
  return closest;
}