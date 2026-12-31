// js/save.js
import { serialiseState } from './game/gameState.js';
import { player } from './engine/player.js'; 

const SAVE_KEY = 'pinkTwilight_v2_save';

export function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(serialiseState(player)));
  } catch (e) { /* storage unavailable */ }
}
