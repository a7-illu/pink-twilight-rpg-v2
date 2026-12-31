// systems/leveltest.js
// ─────────────────────────────────────────────────────────────
// HOW TO USE THE TEST SYSTEM
// ─────────────────────────────────────────────────────────────
// Set enabled:true to bypass localStorage and force a game state.
//
// LEVEL VALUES:  1=intro  2=monsters+20ess  3=harder+30ess  4=red orb
//
// craftedSkills: skill ids already owned at start.
//   [] = just leveled up, crafting prompt appears immediately.
//   Level 2 ids: 'dash' | 'heal' | 'orb1'
//   Level 3 ids: 'arrow' | 'stealth' | 'orb2'
//   Level 4 ids: 'lightning' | 'magnet' | 'redOrb'
//
// EXAMPLES:
//   Level 2 fresh:  level:2, craftedSkills:[], startEssence:0
//   Level 2 mid:    level:2, craftedSkills:['dash'], startEssence:10
//   Level 3 entry:  level:3, craftedSkills:['dash','heal','orb1'], startEssence:0
//   Level 4 one:    level:4, craftedSkills:['dash','heal','orb1','arrow','stealth','orb2','lightning'], startEssence:0
// ─────────────────────────────────────────────────────────────

export const TEST = {
  enabled:          false,   // ← flip true to activate
  level:            3,
  //craftedSkills:   ['dash', 'heal', 'orb1', 'arrow', 'stealth', 'orb2', 'lightning', 'magnet', 'redOrb'], //  ], //   , ], //
  craftedSkills: [],
  startEssence:     9 ,
  startRedEssence:  0,
  //playerHp:         20,
  //playerHp:         100,
  playerHp:         9999,   // ⚔️ GOD MODE
  showMonsterHpBars: true,   // also toggleable in game via DEBUG_SHOW_HP_BARS in gameState
  debugMagicCircle: false,
  orbBroken:        false,   // start with a shattered orb
  //orbRepaired:      false,  // true = you've already used your last save
};
