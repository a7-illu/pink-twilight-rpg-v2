// engine/constants.js
// Single source of truth for all tunable values.

export const MAP_SIZE = 120;
export const FOV      = Math.PI / 2.0;

// ── Progression ──────────────────────────────────────────────
export const GOAL_ESSENCE_L1  = 10;
export const GOAL_ESSENCE_L2  = 20; //20
export const GOAL_ESSENCE_L3  = 30; //30
export const GOAL_RED_ESSENCE = 5;

// ── Player ───────────────────────────────────────────────────
export const PLAYER_RADIUS     = 0.05;
export const PLAYER_MOVE_SPEED = 0.06;
export const PLAYER_ROT_SPEED  = 0.017;
export const PLAYER_JUMP_FORCE = 0.254;
export const PLAYER_GRAVITY    = 0.015;
export const PLAYER_DEFAULT_Z  = 0.28;
export const PLAYER_DEPTH      = 0.55;
export const KYO_WORLD_SIZE    = 0.036;
export const PLAYER_MAX_HP     = 100;
export const COLLISION_COOLDOWN = 60;
export const VIRT_W = 960;
export const VIRT_H = 540;

// ── World generation ─────────────────────────────────────────
export const TREE_COUNT        = 180;
export const TRUNK_COUNT       = 12;
export const GRASS_CLUMP_COUNT = 100;
export const CLOUD_BUSH_COUNT  = 25;
export const FIREFLY_COUNT     = 50;
export const STARTING_ESSENCE  = 50;

// ── Essence ──────────────────────────────────────────────────
export const ESSENCE_COLLECT_RANGE_H = 3.5;
export const ESSENCE_COLLECT_RANGE_V = 1.8;
export const ESSENCE_RESPAWN_DELAY   = 5000;
export const ESSENCE_FLEE_RANGE      = 6;
export const ESSENCE_FLEE_SPEED_BASE = 0.05;

// ── Monsters ─────────────────────────────────────────────────
export const MONSTER_COUNT_L2 = 6;
export const MONSTER_COUNT_L3 = 12;
export const MONSTER_COUNT_L4 = 24;

export const MONSTER_HP_L2    = 20;
export const MONSTER_HP_L3    = 25;
export const MONSTER_HP_L4    = 40;

//export const MONSTER_DAMAGE_L2 = 0.5;
//export const MONSTER_DAMAGE_L3 = 1;
//export const MONSTER_DAMAGE_L4 = 2;

export const MONSTER_DAMAGE_L2 = 1;
export const MONSTER_DAMAGE_L3 = 2;
export const MONSTER_DAMAGE_L4 = 3;

export const MONSTER_ATTACK_RATE    = 25;   // frames between attacks
export const MONSTER_AGGRO_RANGE    = 9;   // world units — aggro on
export const MONSTER_DEAGGRO_RANGE  = 15;   // world units — aggro off
export const MONSTER_BACK_AGGRO_DAMPENING = true;

export const MONSTER_WANDER_SPEED   = 0.002;
export const MONSTER_CHASE_SPEED    = 0.062;
export const MONSTER_SLOW_RANGE     = 18;

// Tentacle length and attack range are LINKED
export const MONSTER_TENTACLE_LENGTH = 1.8;
export const MONSTER_ATTACK_RANGE    = 1.8;

export const MONSTER_SIZE_MIN        = 0.28;
export const MONSTER_SIZE_MAX        = 0.40;
export const MONSTER_TENTACLE_COUNT  = 35;

export const GOLD_TENTACLES = [4, 9, 14, 19, 24, 29, 34];   // which of the 35 are golden


// ── Monster Preview Sliders ─────────────────────────────────────────────────
export const SLIDER_SIZE = { min: 40, max: 180, default: 100 };
export const SLIDER_BLOB_SIZE = { min: 40, max: 180, default: 70 };
export const SLIDER_WOBBLE = { min: 0, max: 20, default: 15 };
export const SLIDER_SPOT_COUNT = { min: 3, max: 30, default: 14 };
export const SLIDER_SPOT_SIZE = { min: 1, max: 14, default: 5 };
export const SLIDER_SPOT_MOVEMENT = { min: 0, max: 20, default: 6 };
export const SLIDER_TENTACLE_MOVEMENT = { min: 0, max: 40, default: 11 };
export const SLIDER_TENTACLE_SPEED = { min: 1, max: 30, default: 5 };
export const SLIDER_TENTACLE_THICKNESS = { min: 1, max: 30, default: 8 };
export const SLIDER_TENTACLE_LENGTH = { min: 4, max: 40, default: 18 };
export const SLIDER_SPOT_DISTRIBUTION = { min: 10, max: 100, default: 55 };
export const SLIDER_BLOB_WOBBLE = { min: 0, max: 40, default: 10 };
export const SLIDER_BLOB_WOBBLE_SPEED = { min: 1, max: 30, default: 14 };

// ── Skills ───────────────────────────────────────────────────
export const SKILL_DASH = {
  id: 'dash', label: 'Dash',
  craftCost: 7, useCost: 3, cooldownFrames: 360,
  duration: 300,
  keybind: 'Digit1', level: 2, passive: false,
};
export const SKILL_HEAL = {
  id: 'heal',
  label: 'Basic Heal',
  craftCost: 7,
  useCost: 2,

  cooldownFrames: 300, // optional

  duration: 300,       // 5 seconds @ 60fps
  healPerTick: 1,
  healTickFrames: 30,  // every half second

  stunDuration: 90,

  keybind: 'KeyH',
  level: 2,
  passive: false,
};
export const SKILL_ORB_SPACE_1 = {
  id: 'orb1', label: '✦20 Orb Space',
  craftCost: 10, useCost: 0, cooldownFrames: 0,
  duration: 0, essenceBonus: 10,
  keybind: null, level: 2, passive: true,
};
export const SKILL_ARROW = {
  id: 'arrow', label: 'Arrow',
  craftCost: 20, useCost: 2, cooldownFrames: 120,
  duration: 48, shotsPerUse: 4, maxRange: 30,
  keybind: 'Digit2', level: 3, passive: false,
};
export const SKILL_STEALTH = {
  id: 'stealth', label: 'Stealth',
  craftCost: 20, useCost: 5, cooldownFrames: 1800,
  duration: 1200,
  keybind: 'KeyY', level: 3, passive: false,
};
export const SKILL_ORB_SPACE_2 = {
  id: 'orb2', label: '✦30 Orb Space',
  craftCost: 20, useCost: 0, cooldownFrames: 0,
  duration: 0, essenceBonus: 10,
  keybind: null, level: 3, passive: true,
};
export const SKILL_LIGHTNING = {
  id: 'lightning', label: 'Lightning',
  craftCost: 25, useCost: 4, cooldownFrames: 360, //BEFORE 10
  duration: 48, maxRange: 25, bonusDamage: 5,
  keybind: 'Digit3', level: 4, passive: false,
};
export const SKILL_MAGNET = {
  id: 'magnet', label: 'Magnet',
  craftCost: 27, useCost: 3, cooldownFrames: 1800,
  duration: 600, radius: 35,
  keybind: 'Digit4', level: 4, passive: false,
};
export const SKILL_RED_ORB = {
  id: 'redOrb', label: 'Red Essence Orb',
  craftCost: 10, useCost: 0, cooldownFrames: 0, //non demo cost 30
  duration: 0,
  keybind: null, level: 4, passive: true,
};

export const DASH_SPEED_MULTIPLIER = 2.0;

// ── Skill pools per level ─────────────────────────────────────
export const LEVEL_SKILL_POOLS = {
  2: [SKILL_DASH, SKILL_HEAL, SKILL_ORB_SPACE_1],
  3: [SKILL_ARROW, SKILL_STEALTH, SKILL_ORB_SPACE_2],
  4: [SKILL_LIGHTNING, SKILL_MAGNET, SKILL_RED_ORB],
};

// The order skills are crafted in, and lost in (reverse) when you die
export const SKILL_ORDER = ['dash', 'heal', 'orb1', 'arrow', 'stealth', 'orb2', 'lightning', 'magnet', 'redOrb'];

// ── Hover window text (edit freely) ──────────────────────────
// Keep the quote marks. Type \n where you want a new line.
//If your text contains an apostrophe, such as "Kyo's", wrap that line in double quotes "..." instead.
export const SKILL_INFO = {
  dash:      "Move twice as fast for 2.5 seconds.\nDon't run into trees! \nCooldown: 5 seconds.\nPress key 1 to cast.",
  heal:      'Heal yourself for 2.5 seconds.\nBriefly stuns one enemy.\nCooldown: -\nPress key H to cast.',
  orb1:      'Your orb can hold 10 more essence.',
  arrow:     '4 shots. Click to aim.\nUse cost is paid per shot.\nCooldown: 1 second.\nPress key 2 once to cast 4 arrows.',
  stealth:   'Become invisible to all beings for 10 seconds.\nCooldown: 5 seconds.\nPress key Y to cast.',
  orb2:      'Your orb can hold 10 more essence.',
  lightning: 'Strikes monsters around you.\nCooldown: 3 seconds.\nPress key 3 to cast.',
  magnet:    'Pulls in nearby essence for 5 seconds.\nCooldown: 10 seconds.\nPress key 4 to cast.',
  redOrb:    'Allows you to collect red essence.',
};