import { gameState }         from './gameState.js';
import { keys }              from '../systems/controls2.js';
import { updateInventoryUI } from '../ui/InventoryUI.js';
import { stunMonster, getClosestAggroedMonster, triggerDeath } from '../systems/monsterAI.js';
import { SKILL_HEAL } from '../engine/constants.js';

const REPAIR_COST = 2 / 3;   // share of your HP the repair costs
const REFUND = 2 / 3;        // share you get back if you let go
const HOLD_TIME   = 1200;   // hold H for 5 seconds
const FINISH_TIME = 360;   // slow final closing (360 = 3 seconds)
let finishing = 0;
let started = false;   // has H been pressed yet?
const MESSAGE = 'Your orb is broken! The only way to repair it is by sacrificing 2/3 of your full HP.\nHold H to repair.';

export function hpCap() {
  // without Heal you can't get past your scar
  if (gameState.scarHp && !gameState.craftedSkills.has('heal')) return gameState.scarHp;
  return gameState.maxHp;
}

let held = 0, paid = 0, overScreen = null;
let lastHp = null, attacked = false, overWait = 0;

function makeOverScreen() {
  const el = document.createElement('div');
el.id = 'over-overlay';
el.innerHTML =
  '<div id="over-box">' +
    '<div class="win-title">✦ GAME OVER ✦</div>' +
    '<div class="win-sub">The spirits convinced a guardian to carry you out of the forest.<br>Value your luck to be alive!<br><br>' +
    'Your sister will heal you. The herbs can wait…</div>' +
    '<button id="over-new-game-btn">Get healed and start again</button>' +
  '</div>';
  el.querySelector('button').onclick =
    () => document.getElementById('win-new-game-btn').click();
  document.body.appendChild(el);
  return el;
}

export function updateOrbRepair() {
  overScreen ??= makeOverScreen();

  // learning Heal ends the half-health limit
  if (gameState.craftedSkills.has('heal')) {
    gameState.orbRepaired = false;

}
  const calm = !gameState.isDead && !gameState.isReviving;
  overWait = gameState.gameOver && calm ? overWait + 1 : 0;
  const sceneOver = gameState._sceneDone || !gameState.isDead;
  overScreen.style.display = gameState.gameOver && sceneOver ? 'flex' : 'none';

  const canRepair = gameState.orbBroken && !gameState.gameOver && calm;
  if (!canRepair) {
        if (gameState.isDead && paid > 0)
      gameState.repairScar = (gameState.repairScar || 0) + paid * (1 - REFUND);
    held = paid = 0;
    gameState.repairPaid = 0;
    gameState._repairText = null;
    gameState._mend = 0;
    finishing = 0;
    gameState._finishing = false;
    started = false;
    lastHp = null;
    attacked = false;
    return;
  }

     const done = held >= HOLD_TIME;   // fully paid: no going back

  if (!done) {
    if (keys['KeyH']) {
      held = Math.min(HOLD_TIME, held + 1);
    } else if (held > 0 && Math.random() < 0.05) {
      held = Math.max(0, held - HOLD_TIME * (0.03 + Math.random() * 0.1));
    }
  } else {
    finishing++;
  }

  // 80% closed while paying, the last 20% afterwards
  const f = Math.min(1, finishing / FINISH_TIME);
  gameState._mend = 0.8 * held / HOLD_TIME + 0.2 * f * f * (3 - 2 * f);
  gameState._finishing = done;
  gameState._releasing = !done && !keys['KeyH'] && held > 0;

    // health follows smoothly
  const full = gameState.maxHp * REPAIR_COST;
  const step = full / HOLD_TIME * 4;
  const change = Math.max(-step, Math.min(step, full * held / HOLD_TIME - paid));

  // did something hit you since the last check?
  if (held > 0 && lastHp !== null && gameState.hp < lastHp) attacked = true;

  // attacked and let go of H: stun the closest enemy
  if (attacked && !done && !keys['KeyH']) {
    const monster = getClosestAggroedMonster();
    const healAmount = SKILL_HEAL.duration / SKILL_HEAL.healTickFrames * SKILL_HEAL.healPerTick;
    if (monster) stunMonster(monster, Math.round(SKILL_HEAL.stunDuration * paid * REFUND / healAmount));
    attacked = false;
  }

    const before = gameState.hp;
  if (change > 0) {                 // paying
    gameState.hp = Math.max(0, before - change);
    paid += before - gameState.hp;
  } else {                          // letting go: only part comes back
    gameState.hp = before - change * REFUND;
    paid += change;
    gameState.repairScar = (gameState.repairScar || 0) - change * (1 - REFUND);
  }
  lastHp = gameState.hp;
  gameState.repairPaid = paid;     // remember how much is poured in

  if (change > 0 && gameState.hp <= 0) {
    triggerDeath();                 // the spell itself killed you
    return;
  }

    if (held > 0) started = true;
  gameState._repairStarted = started;
  gameState._repairText = !started ? MESSAGE
    : held > 0 ? `Repairing… ${Math.round(gameState._mend * 100)}%`
    : null;

  // poof once it has closed and the particles have landed
  const landed = !gameState._bitsInAir || finishing > FINISH_TIME * 2;
  if (done && finishing >= FINISH_TIME && landed) {
    gameState.orbBroken = false;
    gameState.orbRepaired = true;
    gameState.scarHp = Math.max(1, gameState.maxHp * (1 - REPAIR_COST) - (gameState.repairScar || 0));
    gameState.repairScar = 0;
    gameState._mendFlash = performance.now();
    gameState._mend = 0;
    gameState._finishing = false;
    gameState._repairText = null;
    held = paid = finishing = 0;
    updateInventoryUI();
  }
}