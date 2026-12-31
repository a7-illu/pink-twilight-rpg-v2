// game/gameState.js
// ─────────────────────────────────────────────────────────────
// Central mutable game state. All systems read/write here.
// Persisted to localStorage by main.js.
// ─────────────────────────────────────────────────────────────

import {
  PLAYER_MAX_HP,
  GOAL_ESSENCE_L1, GOAL_ESSENCE_L2, GOAL_ESSENCE_L3, GOAL_RED_ESSENCE,
  LEVEL_SKILL_POOLS, SKILL_ORDER,
} from '../engine/constants.js';
import { TEST } from '../systems/leveltest.js'; // 🌟 Import your test configurations

export const gameState = {
  // ── Core progression ───────────────────────────────────────
  level:           1,      // 1–4
  essence:         0,
  redEssence:      0,
  goalEssence:     GOAL_ESSENCE_L1,
  goalRedEssence:  GOAL_RED_ESSENCE,
  canAscend: false,

  ascendPhase: 0,
  ascendTimer: 0,
  ascendParticles: [],
  redOrbScreenX: undefined,
  redOrbScreenY: undefined,
  uiFade: 1.0,


ascendParticleColor: {
  r: 200,
  g: 34,
  b: 34
},

  // ── Player health ──────────────────────────────────────────
  hp:              PLAYER_MAX_HP,
  maxHp:           PLAYER_MAX_HP,

  // ── Skills ─────────────────────────────────────────────────
  // craftedSkills: Set of skill ids (serialised as array in localStorage)
  craftedSkills:   new Set(),

  // active skill runtime state (reset on death/level change)
  skillActive:     {},     // { skillId: true/false }
  skillTimer:      {},     // { skillId: framesRemaining }
  skillCooldownEssence: {}, // { skillId: essenceStillNeeded }
  skillCooldownMax:{},     // { skillId: totalCooldownEssence }
  arrowShotsLeft:  0,
  skillCooldownFrames: {}, // 🌟 Track active frame-based timers

  // ── Crafting prompt ────────────────────────────────────────
  // showCraftPrompt: true when the player has reached a craft milestone
  showCraftPrompt: false,

  // ── Debug / display toggles ────────────────────────────────
  showMonsterHpBars: true,

  // ── Phase flags ────────────────────────────────────────────
  // Used to know whether monsters should spawn etc.
  monstersActive:  false,

  // ── Death overlay ──────────────────────────────────────────
  deathTimer:      0,      // frames of death overlay remaining
  isReviving:      false,
  reviveStart:     0,

  // ── secondChance ─────────────────────────────────────────────
  secondChance: false,   // true in the run after a game over
  goldTamed: false,
  goldGone: false,
};

// ── Derived helpers ───────────────────────────────────────────

export function getGoalEssence() {
  return gameState.goalEssence;
}

export function getLevelSkillPool() {
  return LEVEL_SKILL_POOLS[gameState.level] || [];
}

export function getUncraftedSkills() {
  return getLevelSkillPool().filter(s => !gameState.craftedSkills.has(s.id));
}

export function allLevelSkillsCrafted() {
  return getLevelSkillPool().every(s => gameState.craftedSkills.has(s.id));
}
/*
// Called when a skill goes on cooldown after use
export function startSkillCooldown(skillId, essenceNeeded) {
  gameState.skillCooldownEssence[skillId] = essenceNeeded;
  gameState.skillCooldownMax[skillId]     = essenceNeeded;
}

export function tickSkillCooldowns(essenceCollected) {
  // Called whenever essence is collected. Reduces all active cooldowns.
  for (const id of Object.keys(gameState.skillCooldownEssence)) {
    if (gameState.skillCooldownEssence[id] > 0) {
      gameState.skillCooldownEssence[id] = Math.max(
        0, gameState.skillCooldownEssence[id] - essenceCollected
      );
    }
  }
}
  */

export function skillReady(skillId) {
  // 🌟 FIX: A skill is ready ONLY if it's not active AND its frame cooldown is 0!
  const isRunning = !!gameState.skillActive[skillId];
  const cooldownRemaining = gameState.skillCooldownFrames[skillId] || 0;

  return !isRunning && cooldownRemaining === 0;
}

// Serialise to plain object for localStorage
export function serialiseState(player) {
  // HP still poured into an unfinished repair
  const poured = gameState.orbBroken ? (gameState.repairPaid || 0) : 0;
  return {
    level:         gameState.level,
    essence:       gameState.essence,
    redEssence:    gameState.redEssence,
    goalEssence:   gameState.goalEssence,
    hp:            gameState.hp + poured * 2 / 3,
    monstersActive: gameState.monstersActive,
    craftedSkills: [...gameState.craftedSkills],
    showMonsterHpBars: gameState.showMonsterHpBars,
    playerX: player.x,
    playerY: player.y,
    playerDir: player.dir,
    orbBroken: gameState.orbBroken,
    orbRepaired: gameState.orbRepaired,
    repairScar: (gameState.repairScar || 0) + poured / 3,
    scarHp: gameState.scarHp,
    gameOver: gameState.gameOver,
    secondChance: gameState.secondChance,
    goldTamed: gameState.goldTamed,
    goldGone: gameState.goldGone,
  };
}

export function deserialiseState(saved,player) {
  if (!saved) return;
  gameState.level         = saved.level         ?? 1;
  gameState.essence       = saved.essence       ?? 0;
  gameState.redEssence    = saved.redEssence    ?? 0;
  gameState.goalEssence   = saved.goalEssence   ?? GOAL_ESSENCE_L1;
  gameState.hp            = saved.hp            ?? PLAYER_MAX_HP;
  gameState.craftedSkills = new Set(saved.craftedSkills ?? []);
  gameState.showMonsterHpBars = saved.showMonsterHpBars ?? true;
  gameState.monstersActive = saved.monstersActive ??
  (gameState.level >= 2 && gameState.craftedSkills.size > 0);
  gameState.orbBroken = saved.orbBroken ?? false;
  gameState.orbRepaired = saved.orbRepaired ?? false;
  gameState.repairScar = saved.repairScar ?? 0;
  gameState.scarHp = saved.scarHp ?? 0;
  gameState.gameOver = saved.gameOver ?? false;
  player.x = saved.playerX ?? player.x;
  player.y = saved.playerY ?? player.y;
  player.dir = saved.playerDir ?? player.dir;
  gameState.secondChance = saved.secondChance ?? false;
  gameState.goldTamed = saved.goldTamed ?? false;
  gameState.goldGone = saved.goldGone ?? false;
}

// ── Skill ladder helpers ─────────────────────────────────────

export function getSkillDef(id) {
  return Object.values(LEVEL_SKILL_POOLS).flat().find(s => s.id === id) || null;
}

// which level a skill belongs to (dash/heal/orb1 = 2, arrow/stealth/orb2 = 3, ...)
export function skillTier(id) {
  for (const [lvl, pool] of Object.entries(LEVEL_SKILL_POOLS)) {
    if (pool.some(s => s.id === id)) return Number(lvl);
  }
  return 99;
}

// orb size follows the orb skills you own: none = 10, Orb Space I = 20, Orb Space II = 30
export function goalFromSkills() {
  if (gameState.craftedSkills.has('orb2')) return GOAL_ESSENCE_L3;
  if (gameState.craftedSkills.has('orb1')) return GOAL_ESSENCE_L2;
  return GOAL_ESSENCE_L1;
}

// Red Orb needs a way to damage monsters, otherwise red essence can never be earned
export function craftBlockedReason(id) {
  if (id === 'redOrb' &&
      !gameState.craftedSkills.has('arrow') &&
      !gameState.craftedSkills.has('lightning')) {
    return 'Needs Arrow or Lightning';
  }
  return null;
}

// the three skills on offer: the set of the first orb skill you don't own yet.
// null while that set isn't unlocked (fill the bigger orb first).
export function currentCraftSet() {
  if (gameState.level < 2) return null;
  const has = (id) => gameState.craftedSkills.has(id);
  const tier = !has('orb1') ? 2 : !has('orb2') ? 3 : 4;
  if (tier > gameState.level) return null;
  return { tier, ids: SKILL_ORDER.filter(id => skillTier(id) === tier) };
}

// skills in the current set that can be crafted right now
export function craftableSkills() {
  const set = currentCraftSet();
  if (!set) return [];
  return set.ids
    .filter(id => !gameState.craftedSkills.has(id) && !craftBlockedReason(id))
    .map(getSkillDef)
    .filter(Boolean);
}