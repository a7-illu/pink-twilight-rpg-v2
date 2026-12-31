// js/main.js
import { initWorld }         from './engine/world.js';
import { gameState, deserialiseState, goalFromSkills } from './game/gameState.js';
import { player } from './engine/player.js';
import { spawnMonsters, monsters } from './systems/monsterAI.js';
import { updateInventoryUI } from './ui/InventoryUI.js';
import { startGameLoop }     from './systems/GameLoop.js';
import { showCraftPromptUI, checkLevelProgression } from './game/crafting.js';
import { saveGame }          from './save.js';
import { TEST }              from './systems/leveltest.js';
import {
  LEVEL_SKILL_POOLS, GOAL_ESSENCE_L1, GOAL_ESSENCE_L2, GOAL_ESSENCE_L3,
} from './engine/constants.js';
import './systems/controls2.js';
import './game/crafting.js';


export { saveGame };

const SAVE_KEY = 'pinkTwilight_v2_save';

const hadSave = localStorage.getItem(SAVE_KEY) !== null;   // checked before anything saves
let showHint = false;
//const HINT_TEST = true;   // true = hint always shows and stays; set to false when done

function showToggleHint() {
  const box = document.getElementById('inventory-ui');
  const hint = document.getElementById('inventory-hint');
  const content = document.getElementById('inventory-content');
  box.classList.add('shine');
  hint.style.display = 'block';
  content.style.display = 'none';

 // if (HINT_TEST) return;   // stop here, so it never switches to the counter

  setTimeout(() => hint.style.opacity = 0, 8000);     // fade the hint out after 8 s
  setTimeout(() => {                                  // then fade the counter in
    hint.style.display = 'none';
    box.classList.remove('shine');
    content.style.display = 'block';
    content.style.animation = 'win-fade 0.8s ease-in';
  }, 8800);
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) deserialiseState(JSON.parse(raw),player);
  } catch (e) { /* corrupt/unavailable */ }
}

function newGame() {
  window.removeEventListener('beforeunload', saveGame);   // don't save the old game on the way out
  try { localStorage.removeItem(SAVE_KEY); } catch(e){}
  location.reload();
}

function applyTestState() {
  gameState.level         = TEST.level;
  gameState.essence       = TEST.startEssence;
  gameState.redEssence    = TEST.startRedEssence;
  gameState.hp            = TEST.playerHp ?? gameState.maxHp;
  gameState.craftedSkills = new Set(TEST.craftedSkills);
  gameState.showMonsterHpBars = TEST.showMonsterHpBars ?? true;

  gameState.goalEssence =
    gameState.level >= 3  ? GOAL_ESSENCE_L3 :
    gameState.level >= 2  ? GOAL_ESSENCE_L2 : GOAL_ESSENCE_L1;

  if (gameState.craftedSkills.has('orb1')) gameState.goalEssence = Math.max(gameState.goalEssence, GOAL_ESSENCE_L2);
  if (gameState.craftedSkills.has('orb2')) gameState.goalEssence = Math.max(gameState.goalEssence, GOAL_ESSENCE_L3);

  gameState.monstersActive = TEST.monsters ?? (gameState.level >= 2 && gameState.craftedSkills.size > 0);
  gameState.orbBroken   = TEST.orbBroken   ?? false;
  gameState.orbRepaired = TEST.orbRepaired ?? false;
  gameState.gameOver    = false;

  const uncrafted = (LEVEL_SKILL_POOLS[gameState.level]||[]).filter(s=>!gameState.craftedSkills.has(s.id));
  gameState.showCraftPrompt = gameState.level >= 2 && uncrafted.length > 0;
  checkLevelProgression();

  if (TEST.debugMagicCircle) {
    gameState.ascendPhase = 4;
    gameState.ascendTimer = 999;
  }
}

const confirmBox = document.getElementById('confirm-overlay');

document.getElementById('new-game-btn').onclick = () => confirmBox.style.display = 'flex';
document.getElementById('confirm-no').onclick  = () => confirmBox.style.display = 'none';
document.getElementById('confirm-yes').onclick = newGame;

const winNewGameBtn = document.getElementById('win-new-game-btn');
if (winNewGameBtn) {
  winNewGameBtn.addEventListener('click', () => {
    document.getElementById('win-overlay').style.display = 'none';
    sessionStorage.setItem('welcomeBack', gameState.gameOver ? 'over' : 'win');
    newGame();
  });
}

setInterval (saveGame, 10_000);
window.addEventListener('beforeunload', saveGame);

if (TEST.enabled) {
  applyTestState();
} else {
  loadGame();
  if (gameState.craftedSkills.has('orb1') && gameState.goalEssence < GOAL_ESSENCE_L2)
    gameState.goalEssence = GOAL_ESSENCE_L2;
  if (gameState.craftedSkills.has('orb2') && gameState.goalEssence < GOAL_ESSENCE_L3)
    gameState.goalEssence = GOAL_ESSENCE_L3;
}

// ── 🌟 THE ENCAPSULATED LAUNCH FUNCTION ──────────────────────────────────────
// This groups your game initialization routines into a callable block.
function launchGame() {

//SECOND CHANCE TEST
//gameState.secondChance = true; gameState.monstersActive = true;

  document.getElementById('inventory-ui').classList.remove('hidden-ui');   // show essence count
  if (showHint) showToggleHint();
  gameState.goalEssence = goalFromSkills();   // orb size always matches the skills you own
  initWorld();

  if (gameState.orbBroken) gameState.monstersActive = true;
  if (gameState.monstersActive) {
    spawnMonsters();
  }
  console.log('monsters on:', gameState.monstersActive, 'count:', monsters.length);

  if (gameState.showCraftPrompt) {
    showCraftPromptUI();
  }

  updateInventoryUI();
  startGameLoop();
}


// ── 🛡️ THE FRONT PROTECTION GATE ─────────────────────────────────────────────
// Safely handles the Demo Intro overlay and ensures the game launches 
// regardless of font-loading edge cases.
function handleDemoAndLaunch() {
const note = sessionStorage.getItem('welcomeBack');   // 'win', 'over' or nothing
sessionStorage.removeItem('welcomeBack');
const welcomeBack = note !== null;

if (welcomeBack) gameState.monstersActive = true;     // after a win AND a game over
if (note === 'over') {
  gameState.secondChance = true;                      // unlocks the special monster later
  document.getElementById('special-second-intro').innerHTML =
    'Are you ready to go back into the forest again?<br/>Remember to be brave!<br/>Things aren’t always as they seem.';
}
showHint = !welcomeBack && !hadSave;
//showHint = HINT_TEST || (!welcomeBack && !hadSave);

const story = document.getElementById('demo-intro');
const again = document.getElementById('second-intro');
const demoIntro = welcomeBack ? again : story;
demoIntro.style.display = 'block';   // ← show only this one
  
  if (demoIntro) {
    let launched = false;
    console.log("✦ Demo Intro detected. Waiting for [B] key... ✦");
    
    function onDemoKey(e) {
      if (e.key === 'b' || e.key === 'B') {
        // 🌟 STOP THE EVENT from bubbling up to the crafting/control systems
        e.preventDefault();
        e.stopPropagation();

        demoIntro.style.display = 'none';
        
        if (!launched) { 
          launched = true; 
          console.log("🚀 [B] pressed! Launching game safely...");
          launchGame(); 
        }
        window.removeEventListener('pointerdown', onClick);
      }
    }
    
  window.addEventListener('keydown', onDemoKey);
  window.focus();                                  // ask for the keyboard
  window.addEventListener('pointerdown', onClick); // a click starts the game too

function onClick(e) {
if (e.target.closest('#ui, #confirm-overlay')) return;
  onDemoKey({ key: 'b', preventDefault() {}, stopPropagation() {} });
}
  } else {
    console.log("No Demo Intro found. Launching game immediately.");
    launchGame();
  }
}

// Safer initialization gate that won't freeze if fonts hang
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', handleDemoAndLaunch);
} else {
  // Document is already parsed, run immediately
  handleDemoAndLaunch();
}