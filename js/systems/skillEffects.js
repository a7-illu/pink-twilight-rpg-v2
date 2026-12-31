import { gameState } from '../game/gameState.js';
import { player }    from '../engine/player.js';
import { SKILL_LIGHTNING } from '../engine/constants.js';

// Standard fallback effect loops kept intact
export function drawDashEffect(ctx, w, h, time) { /* ... keep your original code ... */ }
export function drawHealEffect(ctx, w, h, time) { /* ... keep your original code ... */ }
export function getStealthAlpha() { return gameState.skillActive['stealth'] ? 0.35 : 1.0; }
export function triggerOrbPulse() {}
export function drawOrbPulse(ctx, w, h) {}
export function drawArrowProjectile(ctx, sx, sy, angle, alpha) {}
export function drawLightningEffect(ctx, sx, sy, timer, maxTimer) {}
export function drawMagnetEffect(ctx, w, h, time) {}

// ==========================================
// ⚡ VECTOR SVG HTML INJECTION ENGINE (FIXED RES)
// ==========================================

export const svgImageCache = [];
const TOTAL_FRAMES = 12;

const BASE_NATIVE_W = 26;
const BASE_NATIVE_H = 547.905;
const FIXED_ASPECT    = BASE_NATIVE_H / BASE_NATIVE_W; // Exactly 21.07326

function preloadSVGAsNativeElement(index) {
  const img = new Image();
  img.src = `js/systems/skillsymbols/flash${index}.svg`;
  
  return {
    image: img,
    width: BASE_NATIVE_W,
    height: BASE_NATIVE_H,
    aspectRatio: FIXED_ASPECT
  };
}

for (let i = 1; i <= TOTAL_FRAMES; i++) {
  svgImageCache.push(preloadSVGAsNativeElement(i));
}

export function ensureLightningScaleCache() {
  if (svgImageCache.length > 0) return;

  const totalDuration = 47;
  const framesCount = 5;

  for (let i = 0; i < framesCount; i++) {
    const rawSvgText = generateLightningSVGText(i);
    
    // Create a native HTML Image object (exactly like your skill icons logic)
    const img = new Image();
    
    // Encode the raw vector string safely into an inline data URI source
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(rawSvgText);

    // Cache the image element itself directly
    svgImageCache[i] = {
      image: img, 
      width: 405,  // Base asset width
      height: 8534 // Base asset height
    };
  }
  //console.log("[SkillEffects] ⚡ Lightning SVG Image Cache successfully initialized!");
}
export function getFlashFrameDimensions() { return { width: BASE_NATIVE_W, height: BASE_NATIVE_H, aspectRatio: FIXED_ASPECT }; }

export function drawLightningFlashFloorExtended(ctx, p, screenX, screenY, baseWidth, blastHeight) {
  const container = document.getElementById('lightning-effect-layer');
  if (!container) {
    //console.error("[DOM Injector] ❌ Could not find '#lightning-effect-layer' in the HTML document!");
    return;
  }

  // Clear container when animation finishes
  if (p.timer <= 0 && !window.DEBUG_FREEZE_LIGHTNING) {
    container.innerHTML = '';
    return;
  }

  // Frame calculation
  const currentTimer = (p.timer !== undefined) ? p.timer : 0;
  const totalDuration = 47; 
  const elapsed = totalDuration - currentTimer;
  
  let frameIndex = Math.floor((elapsed / totalDuration) * (typeof TOTAL_FRAMES !== 'undefined' ? TOTAL_FRAMES : 5));
  if (window.DEBUG_FREEZE_LIGHTNING) frameIndex = 4;
  const finalIndex = Math.max(0, Math.min(frameIndex, 4));

  const frameData = typeof svgImageCache !== 'undefined' ? svgImageCache[finalIndex] : null;
  
  // FALLBACK: If cache isn't ready or matching your variable structure, use a placeholder to test layout
  const imgSrc = (frameData && frameData.image) ? frameData.image.src : "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='2100'><rect width='100' height='2100' fill='cyan'/></svg>";

  const canvasElement = ctx.canvas;
  
  // Calculate relative percentages matching game viewport boundaries
  const viewWidthX = (screenX / canvasElement.width) * 100;
  const viewWidthY = (screenY / canvasElement.height) * 100;
  
  const elementWidth = 12; // 12% viewport width
  const elementHeight = elementWidth * 21.07; // ~252% viewport height
  const centeredX = viewWidthX - (elementWidth / 2);
  const targetTop = viewWidthY - elementHeight;

  // 🕵️‍♂️ INJECTOR DEBUG LOG: Prints the absolute coordinates applied to the UI layer
  if (currentTimer % 10 === 0 || currentTimer === 47 || currentTimer === 22) {
    //console.log(`[DOM Injector] ⚡ Rendering Style -> Left: ${centeredX.toFixed(1)}vw, Top: ${targetTop.toFixed(1)}vh, Width: ${elementWidth}vw, Height: ${elementHeight}vh`);
  }

  container.innerHTML = `
    <img src="${imgSrc}" style="
      position: absolute; 
      left: ${centeredX}vw; 
      top: ${targetTop}vh; 
      width: ${elementWidth}vw; 
      height: ${elementHeight}vh;
      pointer-events: none;
      transform-origin: bottom center;
      z-index: 99999;
    " />
  `;
}

window.ensureLightningScaleCache = ensureLightningScaleCache;