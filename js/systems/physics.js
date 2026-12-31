// systems/physics.js
import {
  MAP_SIZE, PLAYER_MOVE_SPEED, PLAYER_ROT_SPEED,
  PLAYER_GRAVITY, PLAYER_DEFAULT_Z, COLLISION_COOLDOWN,
} from '../engine/constants.js';
import { player }            from '../engine/player.js';
import { getCollisionState } from '../engine/collision.js';
import { spawnEssence }      from '../engine/world.js';
import { gameState }         from '../game/gameState.js';
import { updateInventoryUI } from '../ui/InventoryUI.js';
import { getDashSpeedMult }  from './skills.js';
import { keys }              from './controls2.js';
import { triggerDeath }      from './monsterAI.js';

export function updatePhysics(dt = 1) {
  const time = Date.now() * 0.001;

  // 🌟 FIX THE SLOW-MOTION FLOAT BUG:
  // Since dt scales down on fast systems, we amplify the gravity factor 
  // to ensure Kyo snaps back down to earth instantly instead of floating!
  if (player.isJumping || player.z > PLAYER_DEFAULT_Z) {
    player.z  += player.vV * dt;
    
    // Crank this multiplier up (e.g., 1.5 or 2.0) if you want an ultra-fast, heavy jump!
    player.vV -= PLAYER_GRAVITY * dt * 1.2; 
    
    if (player.z <= PLAYER_DEFAULT_Z) {
      if (player.vV < 0) player.landTimer = 15; // Snappy recovery squash
      player.z = PLAYER_DEFAULT_Z;
      player.vV = 0;
      player.isJumping = false;
    }

  }

  // Delta-scale the cooldown intervals so they click down correctly
  if (player.useEffectTimer   > 0) player.useEffectTimer = Math.max(0, player.useEffectTimer - dt);
  if (player.collisionCooldown > 0) player.collisionCooldown = Math.max(0, player.collisionCooldown - dt);
  if (player.healGlowTimer    > 0) player.healGlowTimer = Math.max(0, player.healGlowTimer - dt);
  const goal = gameState.goalEssence || 10;
  if (gameState.essence >= goal && player.breakthroughAnim < 1.0)
    player.breakthroughAnim = Math.min(1, player.breakthroughAnim + 0.02);
  else if (gameState.essence < goal && player.breakthroughAnim > 0)
    player.breakthroughAnim = Math.max(0, player.breakthroughAnim - 0.02);
  const redGoal = gameState.goalRedEssence || 5;
  //console.log('red breakthrough check:', gameState.redEssence, redGoal, player.redBreakthroughAnim);

if (gameState.redEssence >= redGoal && player.redBreakthroughAnim < 1.0)
  player.redBreakthroughAnim = Math.min(1, (player.redBreakthroughAnim || 0) + 0.02);
else if (gameState.redEssence < redGoal && player.redBreakthroughAnim > 0)
  player.redBreakthroughAnim = Math.max(0, (player.redBreakthroughAnim || 0) - 0.02);


if (gameState.ascendPhase === 0 && !gameState.isDead && !gameState.isReviving) {
  const dashMult = getDashSpeedMult();
  const speed = PLAYER_MOVE_SPEED * dashMult;

  let inputX=0, inputY=0;
  if (keys['KeyW']||keys['ArrowUp'])    { inputX+=Math.cos(player.dir); inputY+=Math.sin(player.dir); }
  if (keys['KeyS']||keys['ArrowDown'])  { inputX-=Math.cos(player.dir); inputY-=Math.sin(player.dir); }
  if (keys['KeyA']||keys['ArrowLeft'])  player.dir -= PLAYER_ROT_SPEED;
  if (keys['KeyD']||keys['ArrowRight']) player.dir += PLAYER_ROT_SPEED;

  if (inputX || inputY) {
    const len    = Math.hypot(inputX, inputY);
    const stepX  = (inputX/len)*speed, stepY=(inputY/len)*speed;
    const nextX  = player.x+stepX,    nextY=player.y+stepY;
    const colCur = getCollisionState(player.x, player.y, player.z);
    const colNext= getCollisionState(nextX, nextY, player.z);

    let canMove = !colNext.blocked;
    if (colNext.blocked) {
            if (player.collisionCooldown===0) {
        const dashing   = !!gameState.skillActive['dash'];
        const dropsOrb  = gameState.essence>0 && gameState.essence<goal;

        // same as before: bumping knocks one essence out of your orb
        if (dropsOrb) {
          gameState.essence--;
          updateInventoryUI();
          spawnEssence();
        }

        // new: crashing while dashing costs 1 HP
        if (dashing) gameState.hp = Math.max(0, gameState.hp - 1);

        if (dropsOrb || dashing) {
          player.collisionCooldown = COLLISION_COOLDOWN;
          player.useEffectTimer    = 20;
        }
        if (dashing && gameState.hp<=0) triggerDeath();
      }
      if (colCur.blocked &&
          (Math.abs(colNext.pX)>Math.abs(colCur.pX) || Math.abs(colNext.pY)>Math.abs(colCur.pY)))
        canMove = true;
    }

    if (canMove) {
      player.x = (nextX+MAP_SIZE)%MAP_SIZE;
      player.y = (nextY+MAP_SIZE)%MAP_SIZE;
    } else {
      if (!getCollisionState(player.x+stepX,player.y,player.z).blocked)
        player.x=(player.x+stepX+MAP_SIZE)%MAP_SIZE;
      else if (!getCollisionState(player.x,player.y+stepY,player.z).blocked)
        player.y=(player.y+stepY+MAP_SIZE)%MAP_SIZE;
    }
  }
}

  player.liquidPhase += 0.05;
  const isMoving=keys['KeyW']||keys['KeyS']||keys['ArrowUp']||keys['ArrowDown'];
  player.orb.targetX=(isMoving?40:35)+Math.cos(time*1.2)*2;
  player.orb.x+=(player.orb.targetX-player.orb.x)*0.1;
}
