// ui/InventoryUI.js
import { gameState }       from '../game/gameState.js';

const essenceDisplay  = document.getElementById('essence-count');
const levelDisplay    = document.getElementById('level-display');
const itemList        = document.getElementById('item-list');

export function updateInventoryUI() {
  if (essenceDisplay) {
    const goal = gameState.goalEssence || 10;
    essenceDisplay.innerText = `${gameState.essence} / ${goal}`;
    // same colour blend as the orb liquid: grass yellow (empty) to pale pinkish white (full)
const p = Math.min(1, gameState.essence / goal);
const mixed = `rgb(255, ${Math.round(179 + 30 * p)}, ${Math.round(71 + 149 * p)})`;
essenceDisplay.style.setProperty('color',
  gameState.essence === 0 ? 'rgba(255,255,255,0.4)' : mixed, 'important');
  }

  if (levelDisplay) {
    levelDisplay.innerText = `Level ${gameState.level-1}`;
  }

  // Skills are shown in the canvas dock — hide the HTML skill list entirely
  if (itemList) {
    itemList.innerHTML = '';
  }

  const redRow = document.getElementById('red-essence-row');
  if (redRow) {
    redRow.style.display = (gameState.level >= 4 && gameState.craftedSkills.has('redOrb')) ? 'block' : 'none';
  }
  if (gameState.level >= 4 && gameState.craftedSkills.has('redOrb')) {
    const redEl = document.getElementById('red-essence-count');
    if (redEl) redEl.innerText = `${gameState.redEssence} / ${gameState.goalRedEssence}`;
    if (redEl) redEl.style.setProperty('color',
  gameState.redEssence === 0 ? 'rgba(255,255,255,0.4)' : '#ff6363', 'important');
  }
}
