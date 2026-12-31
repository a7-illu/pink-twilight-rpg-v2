// game/crafting.js
// Skills are crafted by clicking the three icons above Kyo's head (drawn in renderer.js).
// The set on offer is the one of the first orb skill you don't own yet:
//   [dash][heal][orb1]  ->  [arrow][stealth][orb2]  ->  [lightning][magnet][redOrb]
// Non-orb skills stay greyed out once crafted; an orb skill closes the set, and the next
// set appears once the bigger orb has been filled (silent level-up below).
import { gameState, getSkillDef, goalFromSkills, craftableSkills } from './gameState.js';
import { spawnMonsters, monsters } from '../systems/monsterAI.js';
import { triggerOrbPulse }   from '../systems/skillEffects.js';
import { saveGame }          from '../save.js';
import { updateInventoryUI } from '../ui/InventoryUI.js';

// Called when an icon is clicked. Returns true if the skill was crafted.
export function craftSkill(id) {
  const skill = craftableSkills().find(s => s.id === id);   // re-checks set + red orb rule
  if (!skill) return false;
  if (gameState.essence < gameState.goalEssence) return false;   // the orb must be full
  if (gameState.essence < skill.craftCost) return false;

  gameState.essence -= skill.craftCost;
  gameState.craftedSkills.add(skill.id);         // the Set remembers crafting order (used on death)
  gameState.goalEssence = goalFromSkills();      // orb size follows the orb skills you own

  if (skill.id === 'orb1' || skill.id === 'orb2') triggerOrbPulse();

  if (gameState.level >= 2 && !gameState.monstersActive) {
    monsters.length = 0;
    spawnMonsters();
    gameState.monstersActive = true;
  }

  checkLevelProgression();
  updateInventoryUI();
  saveGame();
  return true;
}

export function checkLevelProgression() {
  const has  = (id) => gameState.craftedSkills.has(id);
  const full = gameState.essence >= gameState.goalEssence;

  // Tier unlocks (silent): fill the orb to open the next set of skills.
  if      (gameState.level === 1 && full)                 gameState.level = 2;
  else if (gameState.level === 2 && has('orb1') && full)  gameState.level = 3;
  else if (gameState.level === 3 && has('orb2') && full)  gameState.level = 4;

  // End game: red orb crafted and enough red essence
  if (has('redOrb') && gameState.redEssence >= gameState.goalRedEssence) {
    gameState.canAscend = true;
    const ascendPrompt = document.getElementById('ascend-prompt');
    if (ascendPrompt && ascendPrompt.style.display !== 'block' && !gameState._ascendPromptScheduled) {
      gameState._ascendPromptScheduled = true; // prevents repeated setTimeout calls
      setTimeout(() => {
        if (gameState.ascendPhase === 0 && gameState.canAscend) // only if still able to cast
          ascendPrompt.style.display = 'block';
      }, 1500);
    }
  }

  // Flag only: the icons and the "new skill available" text are handled in renderer.js every frame
  gameState.showCraftPrompt = craftableSkills().length > 0 && gameState.essence >= gameState.goalEssence;
}

// ── Kept as harmless no-ops so older imports don't break ─────────────────────
export function renderCraftingPanel() {}
export function openCraftingPanel() {}
export function closeCraftingPanel() {}
export function showCraftPromptUI() {}
export function hideCraftPromptUI() {}

export function showWinScreen() {
  const overlay = document.getElementById('win-overlay');
  if (overlay) overlay.style.display = 'flex';
}