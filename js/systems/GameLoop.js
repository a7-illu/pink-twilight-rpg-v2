// systems/GameLoop.js
import { draw }                from '../engine/renderer.js';
import { updatePhysics }       from './physics.js';
import { updateEssenceSystem } from './essencesystem.js';
import { updateMonsters }      from './monsterAI.js';
import { updateSkills }        from './skills.js';
import { keys }                from './controls2.js';
import { tickAscendCinematic } from '../engine/ascendCinematic.js';
import { gameState} from '../game/gameState.js';
import { updateOrbRepair } from '../game/orbRepair.js';


const STEP = 1000 / 120;   // one game update every 1/60 of a second
let lastTime = performance.now();
let bank = 0;             // time waiting to be turned into updates
let ascendBank = 0;

function update() {
  updatePhysics(0.5);
  updateSkills();
  updateEssenceSystem();
  updateMonsters();
  ascendBank += 0.35;          // ending speed: smaller = slower
  if (ascendBank >= 1) {
    ascendBank -= 1;
    tickAscendCinematic();
  }
  updateOrbRepair();

const targetFade = gameState.ascendPhase > 0 || gameState.gameOver ? 0 : 1;
  gameState.uiFade += (targetFade - gameState.uiFade) * 0.028;
  document.getElementById('inventory-ui').style.filter = `opacity(${gameState.uiFade})`;
}

function gameLoop(currentTime) {
  requestAnimationFrame(gameLoop);

  // save up the time that has passed (max 0.1 s, so a lag spike can't cause a huge jump)
  bank += Math.min(currentTime - lastTime, 100);
  lastTime = currentTime;

  // fast screen: not time for the next update yet, so wait
  // (the "- 1" allows for tiny timing wobbles)
  if (bank < STEP - 1) return;

  // slow screen: this runs more than once to catch up
  while (bank >= STEP - 1) {
    update();
    bank -= STEP;
  }

  draw(keys);
}

export function startGameLoop() {
  lastTime = performance.now();
  bank = 0;
  requestAnimationFrame(gameLoop);
}