// ── MAGIC CIRCLE 2 — ANIMATED ─────────────────────────────────
// Animated version of drawMagicCircle2.
//
// Animation layers (all driven by a single `time` param in seconds):
//
//   GROUP A  — outerBandRot   : outermost ring band + all ornament planet/rings
//   GROUP B  — smallOrnRot    : small satellite ornaments (same dir as A, slower = "dragged")
//   GROUP C  — triangleRot    : triangle band + lens + hexagon (opposite to A)
//   GROUP D  — outerTextRot   : outer Baybayin text band
//   GROUP E  — innerTextRot   : inner Cham text band (opposite to D)
//
// Speed constants (radians/second) — tweak freely:
//   GROUP A  :  +0.18 rad/s
//   GROUP B  :  +0.08 rad/s  (lags behind A)
//   GROUP C  :  -0.14 rad/s
//   GROUP D  :  +0.10 rad/s
//   GROUP E  :  -0.07 rad/s
//
// Usage:
//   drawMagicCircle2(ctx, cx, cy, radius, { time: elapsedSeconds, ...otherOptions })
//
// In your render loop:
//   const start = performance.now();
//   function frame() {
//     ctx.clearRect(0, 0, w, h);
//     drawMagicCircle2(ctx, cx, cy, radius, { time: (performance.now() - start) / 1000 });
//     requestAnimationFrame(frame);
//   }
//   requestAnimationFrame(frame);
// ─────────────────────────────────────────────────────────────

export function drawMagicCircle2(ctx, cx, cy, radius, options = {}) {
  const SVG_R  = 423.502;
  const SVG_CX = 535.781;
  const SVG_CY = 423.502;
  const s = radius / SVG_R;

  function px(svgX) { return (svgX - SVG_CX) * s; }
  function py(svgY) { return (svgY - SVG_CY) * s; }
  function r(svgR)  { return svgR * s; }

  const alpha    = options.alpha    ?? 1.0;
  const color    = options.color    ?? '#ff6a72';
  const colorW   = options.colorW   ?? '#ffffff';
  const showText = options.showText !== false;
  const time     = options.time     ?? (Date.now() * 0.001); // seconds

  // ── Rotation angles for each group ──────────────────────────
  const outerBandRot  =  time * 0.18;   // A: outer ring + planet ornaments
  const smallOrnRot   =  time * 0.08;   // B: small satellites (dragged behind)
  const triangleRot   = -time * 0.14;   // C: triangle + lens
  const hexagonRot   =   time * 0.34;   // C: hexagon
  const smalltriangleRot   =   time * 0.34;   // C: smalltriangle
  const outerTextRot  =  time * 0.10;   // D: outer text band
  const innerTextRot  = -time * 0.07;   // E: inner text band

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, options.tilt ?? 1);
  ctx.globalAlpha = alpha;

  ctx.fillStyle   = color;
  ctx.strokeStyle = color;
  ctx.lineWidth   = 3.0;

  // ── Helpers ──────────────────────────────────────────────────
  function ring(outerR, innerR) {
    ctx.beginPath();
    ctx.arc(0, 0, r(outerR), 0, Math.PI * 2);
    ctx.arc(0, 0, r(innerR), 0, Math.PI * 2, true);
    ctx.fill('evenodd');
  }

  function hexPath(hexR, flat) {
    ctx.beginPath();
    const startAngle = flat ? 0 : Math.PI / 6;
    for (let i = 0; i < 6; i++) {
      const a   = startAngle + (i / 6) * Math.PI * 2;
      const hpx = Math.cos(a) * r(hexR);
      const hpy = Math.sin(a) * r(hexR);
      i === 0 ? ctx.moveTo(hpx, hpy) : ctx.lineTo(hpx, hpy);
    }
    ctx.closePath();
  }

  // ════════════════════════════════════════════════════════════
  // GROUP A — OUTER BAND (outerBandRot)
  // Outermost two ring bands + all large ornament clusters
  // ════════════════════════════════════════════════════════════
  ctx.save();
  ctx.rotate(outerBandRot);

    ctx.fillStyle = '#ff3741';
    ctx.strokeStyle = color;
    ctx.shadowBlur  = 4;
    ctx.shadowColor = 'rgba(255, 255, 255, 0.3)';

    // Outer ring bands
    ring(423.502, 410.841);
    ring(386.841, 335.071);

    // Inner concentric rings (structural, co-rotate with outer band)
    ring(170.112, 159.113);
    ring(252.42,  241.42);
    ring(283.41,  277.41);
    ring(335.071, 329.071);

    // ── Large ornament clusters ──────────────────────────────

    // Bottom-right ornament at (729.047, 758.573)
    {
      const ox = px(729.047), oy = py(758.573);
      ctx.save(); ctx.translate(ox, oy);
      ctx.beginPath();
      ctx.arc(0, 0, r(45.623), 0, Math.PI * 2);
      ctx.arc(0, 0, r(41.623), 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.beginPath();
      ctx.arc(0, 0, r(35.697), 0, Math.PI * 2);
      ctx.arc(0, 0, r(32.567), 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.restore();
    }

    // Top-left ornament at (342.173, 88.488)
    {
      const ox = px(342.173), oy = py(88.488);
      ctx.save(); ctx.translate(ox, oy);
      ctx.beginPath();
      ctx.arc(0, 0, r(51.827), 0, Math.PI * 2);
      ctx.arc(0, 0, r(48.372), 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.beginPath();
      ctx.arc(0, 0, r(42.147), 0, Math.PI * 2);
      ctx.arc(0, 0, r(39.338), 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.restore();
    }

    // Right ornament cluster at (922.483, 423.502)
    {
      const ox = px(922.483), oy = py(423.502);
      ctx.save(); ctx.translate(ox, oy);
      ctx.beginPath();
      ctx.arc(0, 0, r(103.065), 0, Math.PI * 2);
      ctx.arc(0, 0, r(92.065),  0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.beginPath();
      ctx.arc(0, 0, r(84.589), 0, Math.PI * 2);
      ctx.arc(0, 0, r(80.589), 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.restore();
    }

    // Left ornament cluster at (148.688, 423.502)
    {
      const ox = px(148.688), oy = py(423.502);
      ctx.save(); ctx.translate(ox, oy);
      ctx.beginPath();
      ctx.arc(0, 0, r(148.688), 0, Math.PI * 2);
      ctx.arc(0, 0, r(144.688), 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.beginPath();
      ctx.arc(0, 0, r(118.445), 0, Math.PI * 2);
      ctx.arc(0, 0, r(107.445), 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.beginPath();
      ctx.arc(0, 0, r(73.44), 0, Math.PI * 2);
      ctx.arc(0, 0, r(69.985), 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.restore();
    }

  ctx.restore(); // end GROUP A

  // ════════════════════════════════════════════════════════════
  // GROUP B — SMALL SATELLITE ORNAMENTS (smallOrnRot)
  // Same direction as A, slower → appear dragged behind
  // ════════════════════════════════════════════════════════════
  ctx.save();
  ctx.rotate(smallOrnRot);

    ctx.fillStyle = color;
    ctx.shadowBlur  = 4;
    ctx.shadowColor = 'rgba(255, 255, 255, 0.5)';

    // Right cluster: small circles at (942.057, 291.413) and (922.435, 233.233)
    {
      const s1x = px(942.057), s1y = py(291.413);
      ctx.save(); ctx.translate(s1x, s1y);
      ctx.beginPath();
      ctx.arc(0, 0, r(28.646), 0, Math.PI * 2);
      ctx.arc(0, 0, r(25.407), 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.restore();

      const s2x = px(922.435), s2y = py(233.233);
      ctx.save(); ctx.translate(s2x, s2y);
      ctx.beginPath();
      ctx.arc(0, 0, r(20.157), 0, Math.PI * 2);
      ctx.arc(0, 0, r(17.878), 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.restore();
    }

    // Left cluster: small circles at (148.752, 600.837), (205.841, 698.076), (172.906, 653.701)
    {
      const s1x = px(148.752), s1y = py(600.837);
      ctx.save(); ctx.translate(s1x, s1y);
      ctx.beginPath();
      ctx.arc(0, 0, r(28.646), 0, Math.PI * 2);
      ctx.arc(0, 0, r(25.407), 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.restore();

      const s2x = px(205.841), s2y = py(698.076);
      ctx.save(); ctx.translate(s2x, s2y);
      ctx.beginPath();
      ctx.arc(0, 0, r(20.157), 0, Math.PI * 2);
      ctx.arc(0, 0, r(17.878), 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.restore();

      const s3x = px(172.906), s3y = py(653.701);
      ctx.save(); ctx.translate(s3x, s3y);
      ctx.beginPath();
      ctx.arc(0, 0, r(24.218), 0, Math.PI * 2);
      ctx.arc(0, 0, r(21.479), 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.restore();
    }

  ctx.restore(); // end GROUP B

  // ════════════════════════════════════════════════════════════
  // GROUP C1 — Hexagon  (hexagonRot)
  // Same direction to A
  // ════════════════════════════════════════════════════════════
    ctx.save();
    ctx.rotate(hexagonRot);

    ctx.fillStyle   = color;
    ctx.strokeStyle = color;
    ctx.lineWidth   = 3.0;

    // ── Hexagon outline ────────────────────────────────────────
    ctx.beginPath();
    hexPath(335.07, false); // outer
    hexPath(329.07, false); // inner cutout
    ctx.fill();
    ctx.stroke();

    ctx.restore(); // end GROUP C1

// ════════════════════════════════════════════════════════════
  // GROUP C2 — smalltriangle  (smalltriangleRot)
  // Same direction to A
  // ════════════════════════════════════════════════════════════
    ctx.save();
    ctx.rotate(hexagonRot);

    ctx.fillStyle   = color;
    ctx.strokeStyle = color;
    ctx.lineWidth   = 5.0;

    

    const triR = r(220); // ← tune this: maps to SVG radius scale
const triAngleOffset = 0; // ← tune this: rotate the whole triangle (radians)

ctx.beginPath();
for (let i = 0; i < 3; i++) {
  const a = triAngleOffset + (i / 3) * Math.PI * 2;
  const tx = Math.cos(a) * triR;
  const ty = Math.sin(a) * triR;
  i === 0 ? ctx.moveTo(tx, ty) : ctx.lineTo(tx, ty);
}
ctx.closePath();
ctx.stroke();
ctx.fill()

    ctx.restore(); // end GROUP C1

  // ════════════════════════════════════════════════════════════
  // GROUP C3 — TRIANGLE + LENS  (triangleRot)
  // Opposite direction to A
  // ════════════════════════════════════════════════════════════
  ctx.save();
  ctx.rotate(triangleRot);

    ctx.fillStyle   = color;
    ctx.strokeStyle = color;
    ctx.lineWidth   = 3.0;


    // ── Lens / curved triangle ─────────────────────────────────
    {
  const bulge = 0.98;
  const ax = px(342.173), ay = py(88.488);
  const bx = px(342.173), by = py(758.517);
  const cx2 = px(922.435), cy2 = py(423.502);
  const tcx = (ax + bx + cx2) / 3;
  const tcy = (ay + by + cy2) / 3;
  const mABx = (ax + bx) / 2, mABy = (ay + by) / 2;
  const mBCx = (bx + cx2) / 2, mBCy = (by + cy2) / 2;
  const mCAx = (cx2 + ax) / 2, mCAy = (cy2 + ay) / 2;
  function pushOut(mx, my) {
    return [mx + (mx - tcx) * bulge, my + (my - tcy) * bulge];
  }
  const [cp1x, cp1y] = pushOut(mABx, mABy);
  const [cp2x, cp2y] = pushOut(mBCx, mBCy);
  const [cp3x, cp3y] = pushOut(mCAx, mCAy);

  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(cp1x, cp1y, bx, by);
  ctx.quadraticCurveTo(cp2x, cp2y, cx2, cy2);
  ctx.quadraticCurveTo(cp3x, cp3y, ax, ay);
  ctx.closePath();

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 106, 114, 1)'; // ← glow layer, wide + soft
  ctx.lineWidth = r(15);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 1)';  // ← crisp bright core
  ctx.lineWidth = r(4);
  ctx.stroke();
  ctx.restore();
}

    // ── Triangle band (outer - inner, evenodd) ─────────────────
    {
      ctx.beginPath();
      ctx.moveTo(px(342.173), py(88.488));
      ctx.lineTo(px(342.173), py(758.517));
      ctx.lineTo(px(922.435), py(423.502));
      ctx.closePath();
      ctx.moveTo(px(369.668), py(134.795));
      ctx.lineTo(px(369.668), py(712.21));
      ctx.lineTo(px(869.724), py(423.502));
      ctx.closePath();
      ctx.fill('evenodd');
      ctx.stroke();
    }

    // ── Second triangle (inner hairline) ──────────────────────
    {
      ctx.beginPath();
      ctx.moveTo(px(365.668), py(127.867));
      ctx.lineTo(px(365.668), py(719.138));
      ctx.lineTo(px(877.724), py(423.502));
      ctx.closePath();
      ctx.moveTo(px(369.668), py(134.795));
      ctx.lineTo(px(369.668), py(712.21));
      ctx.lineTo(px(869.724), py(423.502));
      ctx.closePath();
      ctx.fill('evenodd');
    }

    // ── Left-side decorative glyphs ───────────────────────────
    {
      const glyphs = [
        "M354.308,298.091l-1.903,1.717,8.88,9.696c.577.648,1.019,1.172,1.326,1.572.308.401.461.85.461,1.345s-.192.949-.577,1.358c-.384.41-.932.921-1.643,1.53l-8.448,7.351,1.471,1.603,9.456-8.238c.731-.647,1.303-1.244,1.716-1.787.413-.544.62-1.206.62-1.988,0-.801-.192-1.501-.577-2.102-.384-.601-.894-1.254-1.528-1.96l-9.255-10.097h0Z",
        "M360.478,263.149l-5.68,4.891c-.73.629-1.316,1.226-1.759,1.788-.442.562-.663,1.234-.663,2.016,0,.82.192,1.53.577,2.131.385.601.904,1.255,1.557,1.96l3.171,3.403c.134.134.226.271.274.415.048.143.072.271.072.386,0,.268-.115.496-.346.687-.231.191-.558.477-.98.858l-1.816,1.63c-.769.687-1.379,1.297-1.831,1.831s-.678,1.229-.678,2.088c0,.801.197,1.501.591,2.103.394.601.908,1.254,1.542,1.959l5.362,5.921,1.932-1.659-5.045-5.577c-.595-.63-1.042-1.149-1.34-1.56-.298-.409-.447-.862-.447-1.358,0-.438.149-.854.447-1.244s.745-.844,1.34-1.358l2.681-2.317c.442-.381.784-.729,1.023-1.044.241-.314.36-.672.36-1.072s-.096-.772-.288-1.115c-.192-.344-.528-.772-1.009-1.287l-2.768-3.004c-.595-.629-1.042-1.153-1.34-1.572-.298-.42-.447-.868-.447-1.345,0-.496.197-.948.591-1.358s.937-.93,1.629-1.56l4.584-4.118-1.297-1.516h0ZM361.458,273.045l-1.816,1.802,1.269,1.229c.653.629,1.187,1.254,1.6,1.874.414.619.62,1.329.62,2.131,0,1.011-.615,2.04-1.845,3.089l-1.816,1.516,1.471,1.631,2.479-2.146c.788-.687,1.36-1.373,1.715-2.06.356-.687.533-1.449.533-2.288,0-1.029-.202-1.921-.605-2.675-.404-.753-.961-1.482-1.672-2.188l-1.932-1.916h0Z",
        "M358.863,233.532c-.153,0-.326.067-.519.2-.192.134-.433.325-.721.572l-2.508,2.06c-.808.648-1.471,1.32-1.99,2.017-.519.696-.778,1.501-.778,2.417,0,.935.216,1.749.649,2.445.432.696,1.033,1.464,1.802,2.303l2.162,2.402-2.883,2.517c-1.153.992-1.73,2.231-1.73,3.719,0,.458.111,1.011.332,1.659.221.648.649,1.315,1.283,2.002l3.373,3.689c.461.496.836.744,1.125.744.077,0,.211-.038.403-.114.192-.076.346-.162.461-.258l2.912-2.574c.577-.515,1.071-.982,1.484-1.401.414-.42.731-.858.952-1.316.221-.457.332-1.001.332-1.63,0-.667-.148-1.302-.447-1.902-.298-.601-.629-1.11-.995-1.53l-3.229-3.661,1.96-1.744c.577-.515,1.066-.973,1.47-1.373s.711-.83.922-1.287c.212-.458.317-1.021.317-1.688,0-.896-.221-1.706-.663-2.432-.442-.725-1.038-1.496-1.788-2.316l-2.566-2.746c-.5-.515-.875-.772-1.125-.772h0Z",
        "M364.226,206.538l-9.312,8.095c-.769.668-1.379,1.277-1.831,1.831-.451.553-.678,1.249-.678,2.088,0,.801.197,1.506.591,2.116s.908,1.269,1.542,1.974l9.226,10.068,1.903-1.717-8.88-9.696c-.595-.629-1.042-1.148-1.34-1.559s-.447-.862-.447-1.358.192-.948.577-1.358c.385-.41.933-.92,1.644-1.53l8.447-7.352-1.441-1.602h0Z",
        "M369.069,211.95c-1.288,0-1.932.601-1.932,1.802,0,1.163.644,1.745,1.932,1.745,1.307,0,1.96-.582,1.96-1.745,0-.496-.154-.92-.461-1.272-.308-.354-.808-.529-1.5-.529h0Z",
        "M359.354,178.386c-.672,0-1.258.157-1.759.472-.5.314-1.076.758-1.729,1.33l-8.476,7.408,1.413,1.602,8.447-7.351c.25-.229.543-.434.879-.615.336-.181.697-.271,1.081-.271.25,0,.529.071.836.215.308.143.673.424,1.096.844.615.61,1.062,1.125,1.341,1.544.279.42.418.878.418,1.373s-.188.954-.562,1.373c-.375.42-.917.935-1.629,1.545l-3.2,2.774c-.865.743-1.47,1.387-1.816,1.931-.346.543-.519,1.158-.519,1.845,0,.801.192,1.501.577,2.103.384.601.894,1.254,1.528,1.959l6.487,7.094,1.903-1.688-6.112-6.721c-.595-.63-1.042-1.149-1.34-1.56-.298-.409-.447-.862-.447-1.358s.188-.948.562-1.358c.375-.41.928-.93,1.658-1.559l3.2-2.774c.654-.572,1.207-1.13,1.658-1.674.452-.543.678-1.234.678-2.073,0-.782-.159-1.439-.476-1.974-.317-.534-.764-1.125-1.341-1.773-.288-.324-.548-.605-.778-.844-.231-.238-.452-.453-.663-.644-.423-.4-.855-.696-1.297-.887-.442-.19-.98-.286-1.615-.286h0Z",
      ];

      ctx.fillStyle = color;
      for (const d of glyphs) {
        const p = new Path2D();
        const cmds = d.match(/[MLCQAZzHhVvSsTt][^MLCQAZzHhVvSsTt]*/g) || [];
        let curX = 0, curY = 0;
        for (const cmd of cmds) {
          const type = cmd[0];
          const nums = cmd.slice(1).trim().split(/[\s,]+/).filter(Boolean).map(Number);
          if (type === 'M') { curX=nums[0]; curY=nums[1]; p.moveTo(px(nums[0]),py(nums[1])); }
          else if (type === 'L') { curX=nums[0]; curY=nums[1]; p.lineTo(px(nums[0]),py(nums[1])); }
          else if (type === 'Z' || type === 'z') p.closePath();
          else if (type === 'C') {
            for (let i=0;i<nums.length;i+=6) {
              p.bezierCurveTo(px(nums[i]),py(nums[i+1]),px(nums[i+2]),py(nums[i+3]),px(nums[i+4]),py(nums[i+5]));
              curX=nums[i+4]; curY=nums[i+5];
            }
          }
          else if (type === 'c') {
            for (let i=0;i<nums.length;i+=6) {
              p.bezierCurveTo(px(curX+nums[i]),py(curY+nums[i+1]),px(curX+nums[i+2]),py(curY+nums[i+3]),px(curX+nums[i+4]),py(curY+nums[i+5]));
              curX+=nums[i+4]; curY+=nums[i+5];
            }
          }
          else if (type === 'l') {
            for (let i=0;i<nums.length;i+=2) {
              curX+=nums[i]; curY+=nums[i+1];
              p.lineTo(px(curX),py(curY));
            }
          }
          else if (type === 'h') { curX+=nums[0]; p.lineTo(px(curX),py(curY)); }
          else if (type === 'v') { curY+=nums[0]; p.lineTo(px(curX),py(curY)); }
        }
        ctx.fill(p);
      }
    }

  ctx.restore(); // end GROUP C3

  // ════════════════════════════════════════════════════════════
  // TEXT BANDS
  // ════════════════════════════════════════════════════════════
  if (showText) {

    // ── GROUP D — OUTER TEXT BAND (outerTextRot) ──────────────
    ctx.save();
    ctx.rotate(outerTextRot);

      ctx.fillStyle = colorW;
      const outerTextRadius = r(355);
      const outerFontSize   = r(28);
      ctx.font = `${outerFontSize}px 'Noto Sans Tagalog', serif`;
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';

      const outerSegments = [
        { text: 'ᜬᜨᜢᜦᜲ᜶ᜪᜦᜬ᜴ᜮᜤᜨᜤᜧ',                                              startAngle: -Math.PI * 0.85, endAngle: -Math.PI * 0.45 },
        { text: 'ᜭᜲᜬᜫᜧᜤᜰᜯᜢᜡᜣᜤ᜴ᜥ᜵ᜭᜳᜢᜬᜬᜳᜮᜰᜨᜱᜠ᜵ᜣ᜵ᜱᜪᜣᜩᜭᜥᜮtᜠ',               startAngle: -Math.PI * 0.38, endAngle:  Math.PI * 0.3  },
        { text: 'ᜠᜳᜭᜤᜡᜩᜫᜡᜫᜦ᜵ᜧ',                                                 startAngle:  Math.PI * 0.37, endAngle:  Math.PI * 0.63 },
        { text: 'ᜤᜧᜥᜥᜭᜠᜥᜪᜭ᜵ᜧᜨᜥ᜶ᜡᜯᜧᜦᜮᜫᜩᜧᜧᜠ᜵ᜦᜬᜪᜨᜢᜠᜨᜥ',                       startAngle:  Math.PI * 0.70, endAngle:  Math.PI * 1.72 },
      ];

      for (const seg of outerSegments) {
        drawTextOnArc(ctx, seg.text, outerTextRadius, seg.startAngle, seg.endAngle);
      }

    ctx.restore(); // end GROUP D

    // ── GROUP E — INNER TEXT BAND (innerTextRot) ──────────────
    ctx.save();
    ctx.rotate(innerTextRot);

      ctx.fillStyle = colorW;
      const innerTextRadius = r(220);
      const innerFontSize   = r(22);
      ctx.font = `${innerFontSize}px 'Noto Sans Cham', serif`;
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';

      const chamSegments = [
        { text: 'ᨍᨏᨀᨌᨊᨕᨕᨙᨌᨗᨅᨚᨎ᨟ᨄᨓᨑᨀ᨟ᨌ',             startAngle: -Math.PI * 0.95, endAngle: -Math.PI * 0.38 },
        { text: 'ᨀᨂᨔᨍᨄᨛᨎᨅᨁᨈᨌᨊᨆᨎᨊᨊᨘ᨞ᨌᨈᨘᨚᨅ',            startAngle: -Math.PI * 0.28, endAngle:  Math.PI * 0.38 },
        { text: 'ᨂᨏᨀᨗᨑᨁᨓᨄᨇᨄᨏᨕᨃᨒᨆᨎᨖᨈᨘᨋ',               startAngle:  Math.PI * 0.48, endAngle:  Math.PI * 1.0  },
      ];

      for (const seg of chamSegments) {
        drawTextOnArc(ctx, seg.text, innerTextRadius, seg.startAngle, seg.endAngle);
      }

    ctx.restore(); // end GROUP E
  }

  ctx.restore(); // main save
}

// ── Text-on-arc helper ────────────────────────────────────────
function drawTextOnArc(ctx, text, radius, startAngle, endAngle) {
  const chars = [...text];
  const totalAngle = endAngle - startAngle;
  const charAngle  = totalAngle / Math.max(chars.length - 1, 1);

  for (let i = 0; i < chars.length; i++) {
    const angle = startAngle + i * charAngle;
    ctx.save();
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillText(chars[i], 0, -radius);
    ctx.restore();
  }
}




// ── MAGIC CIRCLE FIREFLIES ────────────────────────────────────
// Self-contained particle pool. No external state needed.
//
// Usage — call right after drawMagicCircle2():
//
//   drawMagicCircle2(ctx, cx, cy, radius, opts);
//   drawMagicCircleParticles(ctx, cx, cy, radius, opts.alpha ?? 1);
//
// The pool lives on the function itself (drawMagicCircleParticles._pool)
// so it persists across frames without any external gameState.
// ─────────────────────────────────────────────────────────────
 
export function drawMagicCircleParticles(ctx, cx, cy, radius, intensity = 1.0, tilt = 1.0, opts = {}) {
  const pool = drawMagicCircleParticles._pool ??= [];
  const now  = performance.now() / 1000;

  // ── Tuning ───────────────────────────────────────────────────
  const SPAWN_PER_FRAME  = 2;
  const MAX_PARTICLES    = 200;
  const LIFETIME_MIN     = 1.2;
  const LIFETIME_MAX     = 2.8;
  const RADIUS_MIN       = 1.0;
  const RADIUS_MAX       = 4.2;
  const SPEED_X          = 0.10;    // horizontal scatter
  const SPEED_Y          = 0.22;    // upward bias (positive = up in screen space)
  const DRIFT            = 0.04;    // per-frame random nudge — the erratic bit
  const COLOR            = { r: 255, g: 106, b: 114 };
  const GLOW             = 14;
  const BOTTOM_PULL      = 0.65;    // pinch bottom toward center (was 0.35)
  const TOP_STRETCH      = 0.45;    // push top further up

  // ── D-shape sampler ──────────────────────────────────────────
  function sampleSpawnPoint() {
    let ux, uy;
    do {
      ux = Math.random() * 2 - 1;
      uy = Math.random() * 2 - 1;
    } while (ux * ux + uy * uy > 1);

    // bottom half (uy > 0 in canvas = lower on screen): pinch in
    // top half    (uy < 0): stretch further up
    const remappedY = uy > 0
      ? uy * (1 - BOTTOM_PULL)
      : uy * (1 + TOP_STRETCH);

    return [
      cx + ux * radius,
      cy + remappedY * radius * tilt,
    ];
  }

  // ── Spawn ────────────────────────────────────────────────────
  const canSpawn = opts.spawn !== false;   // renderer passes { spawn: false } in phase 6
  for (let i = 0; canSpawn && i < SPAWN_PER_FRAME && pool.length < MAX_PARTICLES; i++) {
    const [sx, sy] = sampleSpawnPoint();
    pool.push({
      x:    sx,
      y:    sy,
      vx:   (Math.random() - 0.5) * SPEED_X * radius,
      vy:   -(Math.random() * 0.5 + 0.5) * SPEED_Y * radius, // upward, always
      r:    RADIUS_MIN + Math.random() * (RADIUS_MAX - RADIUS_MIN),
      born: now,
      life: LIFETIME_MIN + Math.random() * (LIFETIME_MAX - LIFETIME_MIN),
    });
  }

  // ── Update + Draw ────────────────────────────────────────────
  const c = COLOR;
  ctx.save();
  ctx.shadowBlur = GLOW;

  for (let i = pool.length - 1; i >= 0; i--) {
    const p = pool[i];
    const age = now - p.born;

    if (age >= p.life) { pool.splice(i, 1); continue; }

    // Erratic cinder drift — random nudge each frame
    p.vx += (Math.random() - 0.5) * DRIFT * radius;
    p.vy += (Math.random() - 0.5) * DRIFT * radius * 0.4; // less vertical chaos

    p.x += p.vx * (1 / 60);
    p.y += p.vy * (1 / 60);

    // Shrink radius toward zero over life
    const t = age / p.life;
    const currentR = p.r * (1 - t);  // linear shrink to nothing
    const heightT = Math.max(0, Math.min(1, (cy - p.y) / (radius * (1 + TOP_STRETCH))));
    const sizedR  = currentR * (1 - heightT * 0.75); // ← 0.75 = max shrink at top, tune freely

    // Fade: quick in, hold briefly, fade out by 80% of life
    const alpha = (
      t < 0.1  ? t / 0.1
    : t > 0.65 ? (1 - t) / 0.35
    : 1.0
    ) * intensity;

    if (alpha <= 0 || sizedR <= 0.1) continue;

    ctx.shadowColor = `rgba(${c.r},${c.g},${c.b},${alpha})`;
    ctx.fillStyle   = `rgba(${c.r},${c.g},${c.b},${alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, sizedR, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.shadowBlur = 0;
  ctx.restore();
}




// ── MAGIC CIRCLE FLOOD — blob + carved-path fingers ──────────
// floodT : 0.0 → 1.0
// options.blending : true (default) = crossfade to full circle
//                    false = hard cut at end

export function drawMagicCircle2Flood(ctx, cx, cy, radius, options = {}, floodT = 0) {
  if (floodT <= 0) return;

  const tilt     = options.tilt    ?? 1;
  const now      = performance.now() / 1000;
  const blending = options.blending !== false;

  // ── Tuning ───────────────────────────────────────────────────
  const FINGER_HW      = 0.022;  // arc finger half-width as fraction of radius
  const FINGER_TAPER   = 0.5;    // sin^n sharpness (lower = fatter ends)
  const FINGER_SPEED   = 1.6;    // how much faster fingers run vs blob
  const BLOB_JAGGED    = 0.11;
  const BLOB_FREQS     = [2, 3, 5, 7];
  const GROW_END       = 0.70;
  const DISSOLVE_START = 0.78;
  const FULL_START     = 0.20;
  const DISSOLVE_END   = 1.00;

  // Sub-phases
  const growT     = Math.min(1, floodT / GROW_END);
  const fingerT   = Math.min(1, floodT / GROW_END * FINGER_SPEED); // runs ahead
  const dissolveT = Math.min(1, Math.max(0, (floodT - DISSOLVE_START) / (DISSOLVE_END - DISSOLVE_START)));
  const fullT     = Math.min(1, Math.max(0, (floodT - FULL_START)     / (DISSOLVE_END - FULL_START)));

  // SVG coordinate helpers (mirror drawMagicCircle2 exactly)
  const SVG_R  = 423.502;
  const SVG_CX = 535.781;
  const SVG_CY = 423.502;
  const sc = radius / SVG_R;
  const spx = (svgX) => (svgX - SVG_CX) * sc;
  const spy = (svgY) => (svgY - SVG_CY) * sc;
  const sr  = (svgR) => svgR * sc;

  // Origin: left pole, slightly above center (from SVG marker)
  const originAngle = Math.PI + 0.23;

  // ── Canvas helpers ───────────────────────────────────────────
  const S = drawMagicCircle2Flood;
  const ensureCanvas = (key) => {
    if (!S[key] || S[key].width !== ctx.canvas.width) {
      S[key]        = document.createElement('canvas');
      S[key].width  = ctx.canvas.width;
      S[key].height = ctx.canvas.height;
    }
    return S[key].getContext('2d');
  };

  if (floodT < (S._lastFlood ?? 1) - 0.05) S._lastFlood = floodT;
  S._lastFlood = floodT;

  // ── Draw circle offscreen ────────────────────────────────────
  const tCtx = ensureCanvas('_tempCanvas');
  tCtx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  tCtx.save();
  tCtx.globalCompositeOperation = 'screen';
  drawMagicCircle2(tCtx, cx, cy, radius, { ...options, alpha: 1.0, time: now });
  tCtx.restore();

  // ── Build mask ───────────────────────────────────────────────
  const mCtx = ensureCanvas('_maskCanvas');
  mCtx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  mCtx.fillStyle = 'white';

  // helper: draw one arc finger along a circle of given svgRadius,
  // centered at (ocx, ocy) in canvas space, starting at startAngle,
  // traveling arcSweep radians, with tilt applied
  function arcFinger(ocx, ocy, rCanvas, rTilt, startAngle, arcSweep, wobbleOff) {
    const len = Math.abs(arcSweep);
    if (len < 0.01) return;
    const dir  = Math.sign(arcSweep);
    const STEPS = Math.max(12, Math.round(len * 24));
    const hw = rCanvas * FINGER_HW;

    mCtx.beginPath();
    let started = false;
    for (let i = 0; i <= STEPS; i++) {
      const frac  = i / STEPS;
      const angle = startAngle + dir * frac * len;
      const taper = Math.pow(Math.sin(frac * Math.PI), FINGER_TAPER);
      const ro = rCanvas + hw * taper;
      const px = ocx + Math.cos(angle) * ro;
      const py = ocy + Math.sin(angle) * ro * rTilt;
      if (!started) { mCtx.moveTo(px, py); started = true; }
      else mCtx.lineTo(px, py);
    }
    // tip
    const tipAngle = startAngle + arcSweep;
    mCtx.lineTo(ocx + Math.cos(tipAngle) * rCanvas, ocy + Math.sin(tipAngle) * rCanvas * rTilt);
    // inner edge reversed
    for (let i = STEPS; i >= 0; i--) {
      const frac  = i / STEPS;
      const angle = startAngle + dir * frac * len;
      const taper = Math.pow(Math.sin(frac * Math.PI), FINGER_TAPER);
      const ri = rCanvas - hw * taper;
      const px = ocx + Math.cos(angle) * ri;
      const py = ocy + Math.sin(angle) * ri * rTilt;
      mCtx.lineTo(px, py);
    }
    mCtx.closePath();
    mCtx.fill();
  }

  // helper: draw one straight finger along a line from (ax,ay) to (bx,by)
  function lineFinger(ax, ay, bx, by, hw, progress) {
    if (progress <= 0) return;
    const ex = ax + (bx - ax) * progress;
    const ey = ay + (by - ay) * progress;
    const dx = bx - ax, dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len * hw, ny = dx / len * hw; // normal
    mCtx.beginPath();
    mCtx.moveTo(ax, ay);
    mCtx.lineTo(ax + nx, ay + ny);
    mCtx.lineTo(ex + nx, ey + ny);
    mCtx.lineTo(ex, ey);
    mCtx.lineTo(ex - nx, ey - ny);
    mCtx.lineTo(ax - nx, ay - ny);
    mCtx.closePath();
    mCtx.fill();
  }

  // ── BLOB ─────────────────────────────────────────────────────
    const blobT  = Math.pow(growT, 0.8);   // bigger number = slower start
  const blobCx = cx + Math.cos(originAngle) * radius + (cx - (cx + Math.cos(originAngle) * radius)) * blobT;
  const blobCy = cy + Math.sin(originAngle) * radius * tilt + (cy - (cy + Math.sin(originAngle) * radius * tilt)) * blobT;
  const blobRx = radius       * blobT * 1.1;
  const blobRy = radius * tilt * blobT * 1.1;
  const BLOB_PTS = 32;
  mCtx.beginPath();
  for (let i = 0; i <= BLOB_PTS; i++) {
    const angle = (i / BLOB_PTS) * Math.PI * 2;
    let jagged = 0;
    for (const f of BLOB_FREQS)
      jagged += Math.sin(angle * f + now * (0.7 + f * 0.1) + f) / BLOB_FREQS.length;
    const rr = 1 + jagged * BLOB_JAGGED;
    const px = blobCx + Math.cos(angle) * blobRx * rr;
    const py = blobCy + Math.sin(angle) * blobRy * rr;
    i === 0 ? mCtx.moveTo(px, py) : mCtx.lineTo(px, py);
  }
  mCtx.closePath();
  mCtx.fill();

  // ── ARC FINGERS on concentric rings ──────────────────────────
  // Each ring gets two fingers (CW + CCW) starting from originAngle.
  // fingerT runs ahead of growT so they lead the blob.
  const sweep = fingerT * Math.PI * 2;

  // All ring radii from the SVG (in canvas units)
  const rings = [
  { r: sr(423.502), speed: 1.0,  delay: 0.4  },
  { r: sr(410.841), speed: 0.85, delay: 0.05 },
  { r: sr(386.841), speed: 1.15, delay: 0.0 },
  { r: sr(335.071), speed: 0.7,  delay: 0.15 },
  { r: sr(329.071), speed: 1.3,  delay: 0.15 },
  { r: sr(283.41),  speed: 0.9,  delay: 0.25 },
  { r: sr(277.41),  speed: 1.1,  delay: 0.25 },
  { r: sr(252.42),  speed: 0.75, delay: 0.35 },
  { r: sr(241.42),  speed: 1.25, delay: 0.35 },
  { r: sr(170.112), speed: 0.6,  delay: 0.5  },
  { r: sr(159.113), speed: 1.4,  delay: 0.5  },
];

for (const { r: rr, speed, delay } of rings) {
  const t = Math.max(0, (fingerT - delay) / (1 - delay));
  const ringSweep = Math.min(Math.PI * 2, t * Math.PI * 2 * speed);
  arcFinger(cx, cy, rr, tilt, originAngle,  ringSweep, 0);
  arcFinger(cx, cy, rr, tilt, originAngle, -ringSweep, 1);
}

  // ── Masked result ─────────────────────────────────────────────
  const rCtx = ensureCanvas('_maskedResult');
  rCtx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  rCtx.drawImage(S._tempCanvas, 0, 0);
  rCtx.save();
  rCtx.globalCompositeOperation = 'destination-in';
  rCtx.drawImage(S._maskCanvas, 0, 0);
  rCtx.restore();

// ── Composite onto main canvas ────────────────────────────────
ctx.save();
ctx.globalCompositeOperation = 'screen';
const outerAlpha = options.alpha ?? 1;
const skipMask = options.skipMask ?? false;

if (skipMask) {
  // ap >= 3: always render full circle, no mask, no fade
  ctx.globalAlpha = outerAlpha;
  ctx.drawImage(S._tempCanvas, 0, 0);
} else {
  if (blending && fullT > 0) {
    ctx.globalAlpha = fullT * outerAlpha;
    ctx.drawImage(S._tempCanvas, 0, 0);
  }
  if (dissolveT < 1) {
    ctx.globalAlpha = (1 - dissolveT) * outerAlpha;
    ctx.drawImage(S._maskedResult, 0, 0);
  }
  if (!blending && dissolveT >= 1) {
    ctx.globalAlpha = outerAlpha;
    ctx.drawImage(S._tempCanvas, 0, 0);
  }
}

ctx.globalAlpha = 1;
ctx.restore();
}


// ── ASCEND VORTEX — phase 4 swirl streaks + particles ────────
//
// Paths extracted directly from Illustrator SVG as cubic Bézier
// segments, normalized to magic circle space:
//   (0,0) = circle center, 1.0 unit = radius
//   Y is multiplied by tilt for perspective
//
// Each segment: { x0, y0, cp1x, cp1y, cp2x, cp2y, x1, y1 }
// (all in radius units, centered on magic circle)
//
// Usage:
//   drawAscendVortexFront(ctx, cx, cy, radius, { time, tilt, alpha, phaseT })
//   drawAscendVortexBack (ctx, cx, cy, radius, { time, tilt, alpha, phaseT })
//
// Call back first, then front, so front renders on top.
// ─────────────────────────────────────────────────────────────

// ── Cubic Bézier path data (from Illustrator, normalized) ────

// ── ASCEND VORTEX — phase 4 swirl streaks + particles ────────
//
// Paths extracted directly from Illustrator SVG as cubic Bézier
// segments, normalized to magic circle space:
//   (0,0) = circle center, 1.0 unit = radius
//   Y is multiplied by tilt for perspective
//
// Each segment: { x0, y0, cp1x, cp1y, cp2x, cp2y, x1, y1 }
// (all in radius units, centered on magic circle)
//
// Paths are truncated to the ASCENDING half only — they stop
// at the apex and do not trace the return stroke.
//
// Usage:
//   drawAscendVortexFront(ctx, cx, cy, radius, { time, tilt, alpha, phaseT })
//   drawAscendVortexBack (ctx, cx, cy, radius, { time, tilt, alpha, phaseT })
//
// Call back first, then front, so front renders on top.
// ─────────────────────────────────────────────────────────────

// ── Cubic Bézier path data (ascending half only) ─────────────

  // ── ASCEND VORTEX — phase 4 swirl streaks + particles ────────
// Paths truncated to ASCENDING HALF ONLY (seg[0].y0 → apex seg[N].y1).
// No return stroke — t=0 is bottom, t=1 is the tip.
// ─────────────────────────────────────────────────────────────

// ── ASCEND VORTEX — phase 4 swirl streaks + particles ────────
// Paths truncated to ASCENDING HALF ONLY (seg[0].y0 → apex seg[N].y1).
// No return stroke — t=0 is bottom, t=1 is the tip.
// ─────────────────────────────────────────────────────────────


const VORTEX_FRONT_1 = [
  { x0:-0.864551, y0:0.188938, cp1x:-0.836331, cp1y:0.111478, cp2x:-0.784471, cp2y:-0.017013, x1:-0.698040, y1:-0.162892 },
  { x0:-0.698040, y0:-0.162892, cp1x:-0.255349, cp1y:-0.910073, cp2x:0.389259, cp2y:-0.923468, x1:0.457099, y1:-1.310448 },
  { x0:0.457099, y0:-1.310448, cp1x:0.537927, cp1y:-1.771512, cp2x:-0.340553, cp2y:-1.961009, x1:-0.326121, y1:-2.580196 },
  { x0:-0.326121, y0:-2.580196, cp1x:-0.315985, cp1y:-3.014977, cp2x:0.124224, cp2y:-3.224666, x1:0.072606, y1:-3.779105 },
  { x0:0.072606, y0:-3.779105, cp1x:0.056151, cp1y:-3.955832, cp2x:-0.003609, cp2y:-4.096032, x1:-0.050425, y1:-4.185490 }, // ← apex
];

const VORTEX_FRONT_2 = [
  { x0:-0.373505, y0:0.339497, cp1x:-0.309169, cp1y:0.254681, cp2x:-0.211934, cp2y:0.133971, x1:-0.082320, y1:0.000000 },
  { x0:-0.082320, y0:0.000000, cp1x:0.413112, cp1y:-0.512076, cp2x:0.705211, cp2y:-0.518806, x1:0.741421, y1:-0.734444 },
  { x0:0.741421, y0:-0.734444, cp1x:0.808760, cp1y:-1.135454, cp2x:-0.157090, cp2y:-1.375887, x1:-0.135265, y1:-1.909940 },
  { x0:-0.135265, y0:-1.909940, cp1x:-0.123409, cp1y:-2.200036, cp2x:0.168292, cp2y:-2.293421, x1:0.194707, y1:-2.693147 },
  { x0:0.194707, y0:-2.693147, cp1x:0.211399, cp1y:-2.945744, cp2x:0.111326, cp2y:-3.156825, x1:0.033795, y1:-3.285795 }, // ← apex
];

const VORTEX_BACK_1 = [
  { x0:0.820653, y0:-0.057146, cp1x:0.749909, cp1y:-0.269511, cp2x:0.620432, cp2y:-0.584681, x1:0.376480, y1:-0.907264 },
  { x0:0.376480, y0:-0.907264, cp1x:-0.074799, cp1y:-1.504005, cp2x:-0.484320, cp2y:-1.552909, x1:-0.509338, y1:-1.888262 },
  { x0:-0.509338, y0:-1.888262, cp1x:-0.544658, cp1y:-2.361721, cp2x:0.250930, cp2y:-2.541688, x1:0.217864, y1:-3.080568 },
  { x0:0.217864, y0:-3.080568, cp1x:0.198255, cp1y:-3.400129, cp2x:-0.091462, cp2y:-3.498922, x1:-0.123475, y1:-3.935991 },
  { x0:-0.123475, y0:-3.935991, cp1x:-0.141602, cp1y:-4.183439, cp2x:-0.066372, cp2y:-4.392546, x1:0.000152, y1:-4.530700 }, // ← apex
];

const VORTEX_BACK_2 = [
  { x0:0.344485, y0:-0.245885, cp1x:0.318751, cp1y:-0.300530, cp2x:0.279543, cp2y:-0.379705, x1:0.226551, y1:-0.472029 },
  { x0:0.226551, y0:-0.472029, cp1x:-0.150833, cp1y:-1.129491, cp2x:-0.519507, cp2y:-1.220232, x1:-0.509125, y1:-1.473146 },
  { x0:-0.509125, y0:-1.473146, cp1x:-0.495053, cp1y:-1.815803, cp2x:0.189483, cp2y:-1.838917, x1:0.246193, y1:-2.259086 },
  { x0:0.246193, y0:-2.259086, cp1x:0.283867, cp1y:-2.538231, cp2x:0.002491, cp2y:-2.681883, x1:0.028111, y1:-3.080587 },
  { x0:0.028111, y0:-3.080587, cp1x:0.040947, cp1y:-3.280329, cp2x:0.123935, cp2y:-3.436818, x1:0.184751, y1:-3.530638 }, // ← apex
];

// Ellipse aspect: ERY/ERX = 0.425531


// ── Cubic Bézier path sampler ─────────────────────────────────
// Samples position on a multi-segment cubic Bézier path at t ∈ [0, 1].
// Each segment is { x0,y0, cp1x,cp1y, cp2x,cp2y, x1,y1 }.
// Arc-length pre-computation is skipped for perf — segments are
// similar in length so uniform-t is a good enough approximation.
function bezierPoint(segs, t) {
  const n   = segs.length;
  const idx = Math.min(Math.floor(t * n), n - 1);
  const lt  = (t * n) - idx;            // local t within segment [0,1]
  const s   = segs[idx];
  const mt  = 1 - lt;
  const mt2 = mt * mt, lt2 = lt * lt;
  const mt3 = mt2 * mt, lt3 = lt2 * lt;
  return {
    x: mt3*s.x0 + 3*mt2*lt*s.cp1x + 3*mt*lt2*s.cp2x + lt3*s.x1,
    y: mt3*s.y0 + 3*mt2*lt*s.cp1y + 3*mt*lt2*s.cp2y + lt3*s.y1,
  };
}

const _vortexPool = new Map(); // key → [{born, life, t, length, speed, ox, oy, vox, voy, size, isStreak}]

function _ensurePool(key) {
  if (_vortexPool.has(key)) return _vortexPool.get(key);
  const arr = [];
  _vortexPool.set(key, arr);
  return arr;
}

// compute once, cache it
const _pathLengths = new Map();

function _getPathLength(segs, radius) {
  const key = segs;
  if (_pathLengths.has(key)) return _pathLengths.get(key);
  const SAMPLES = 200;
  let len = 0;
  let prev = bezierPoint(segs, 0);
  for (let i = 1; i <= SAMPLES; i++) {
    const cur = bezierPoint(segs, i / SAMPLES);
    len += Math.hypot(cur.x - prev.x, cur.y - prev.y);
    prev = cur;
  }
  // len is in radius-units, multiply by radius to get screen pixels
  _pathLengths.set(key, len);
  return len;
}

function _drawVortexGroup(ctx, cx, cy, radius, alpha, time, paths, phaseT, groupKey, spawn = true) {
  const now     = performance.now() / 1000;
  const revealT = Math.min(1, phaseT * 1.4);

  const SPAWN_PER_FRAME = 30;
  const MAX_PARTICLES   = 6000;
  const LIFE_MIN        = 2.0;
  const LIFE_MAX        = 6.0;  // longer than phase transition — no racing

  for (let pi = 0; pi < paths.length; pi++) {
    const segs = paths[pi];
    const key  = `${groupKey}_${pi}`;
    const pool = _ensurePool(key);

    // ── Spawn ──────────────────────────────────────────────────
    
    const pathLen    = _getPathLength(segs, 1);
    const SCREEN_SPEED = 0.06; //streak speed
    const PARTICLE_SPEED = 0.04;
    if (spawn && revealT > 0.02) {
  for (let i = 0; i < SPAWN_PER_FRAME && pool.length < MAX_PARTICLES; i++) {
    const isStreak = Math.random() < 0.01;
    const speed = isStreak
  ? (SCREEN_SPEED / pathLen) * (1.8 + Math.random() * 0.4)
  : (PARTICLE_SPEED ) * (0.008 + Math.random() * 0.34);
    pool.push({
  born:   now - Math.random() * LIFE_MAX * 2,
  life:   LIFE_MIN + Math.random() * (LIFE_MAX - LIFE_MIN),
  t:      Math.random() * revealT * 0.3, speed,                                           // the computed one
  length: isStreak ? (0.08 + Math.random() * 0.4) : 0,
  ox:     (Math.random() - 0.3) * 0.3,
  oy:     (Math.random() - 0.3) * 0.3,
  vox:    (Math.random() - 0.5) * 0.02,
  voy:    (Math.random() - 0.5) * 0.02,
  size:   0.0003 + Math.random() * 0.02,
  isStreak,
  wiggleFreq:     Math.random() * 1,
  wiggleAmp:      Math.random() * 0.029,
  wigglePhase:    Math.random() * Math.PI * 2,
  wanderStrength: isStreak ? 0.003 : 0.012,
  springStrength: isStreak ? 0.04  : 0.008,
  width: 0.010 + Math.random() * 0.025,  // varies per streak
  isDouble: !isStreak && Math.random() < 0.1, //particles drawing double

});

      }
    }
ctx.save();
    // ── Update + Draw ──────────────────────────────────────────
    for (let i = pool.length - 1; i >= 0; i--) {
      const p   = pool[i];
      const age = now - p.born;
      

      if (age >= p.life) { pool.splice(i, 1); continue; }

      p.t += p.speed;
      if (p.t > 1.0) p.t -= 1.0; // wrap on path, age controls death

      // fade in/out by age like fireflies
      const lt = age / p.life;
      const ageFade = lt < 0.05  ? lt / 0.05   // was 0.1 — faster fade in
              : lt > 0.9   ? (1 - lt) / 0.1  // was 0.7/0.3 — fade out only in last 10%
              : 1.0;
      const edgeFade = Math.min(1, p.t / 0.7);
      const finalAlpha = alpha * ageFade * edgeFade;
      if (finalAlpha < 0.01) continue;

      if (p.isStreak) {
  const tHead = p.t;
  const tTail = Math.max(0, tHead - p.length);
  if (tHead - tTail < 0.001) continue;

  // pre-compute points with wiggle
  const STEPS = 60;
  const pts = [];
  for (let s = 0; s <= STEPS; s++) {
    const st  = tTail + (tHead - tTail) * (s / STEPS);
    const pt  = bezierPoint(segs, st);
    const eps = 0.002;
    const ptB = bezierPoint(segs, Math.max(0, st - eps));
    const ptF = bezierPoint(segs, Math.min(1, st + eps));
    const tx  = ptF.x - ptB.x;
    const ty  = ptF.y - ptB.y;
    const len = Math.hypot(tx, ty) || 1;
    const nx  = -ty / len;
    const ny  =  tx / len;
    const worm = Math.sin(p.wigglePhase + age * p.wiggleFreq + (s / STEPS) * Math.PI * 3) * p.wiggleAmp;
    pts.push({
      x: cx + (pt.x + nx * (p.ox + worm)) * radius,
      y: cy + (pt.y + ny * (p.oy + worm)) * radius,
    });
  }

  // gradient stroke segment by segment
  for (let s = 0; s < pts.length - 1; s++) {
    const frac     = s / STEPS;
    const pinkFrac = Math.pow(frac, 3);
    const rC = 255;
    const gC = Math.round(106 + (181 - 106) * pinkFrac);
    const bC = Math.round(114 * (1 - pinkFrac));
    const tailFade = Math.min(1, frac / 0.15);
    const taper    = Math.sin(frac * Math.PI);  // ← add this

    ctx.beginPath();
    ctx.moveTo(pts[s].x, pts[s].y);
    ctx.lineTo(pts[s + 1].x, pts[s + 1].y);
    ctx.globalAlpha = finalAlpha * tailFade;
    ctx.strokeStyle = `rgb(${rC},${gC},${bC})`;
    ctx.lineWidth   = radius * p.width * taper;  // ← was radius * 0.022
    ctx.lineCap     = 'round';
    ctx.stroke();

    ctx.lineWidth   = radius * (p.width * 0.35) * taper;  // ← was radius * 0.008
    ctx.strokeStyle = 'rgba(255,255,200,1.0)';
    ctx.stroke();
  }

      } else {
        // wander
        p.vox += (Math.random() - 0.5) * p.wanderStrength;
        p.voy += (Math.random() - 0.5) * p.wanderStrength;
        p.vox += -p.ox * p.springStrength;
        p.voy += -p.oy * p.springStrength;
        p.vox *= 0.92;
        p.voy *= 0.92;
        p.ox  += p.vox;
        p.oy  += p.voy;

        const pt = bezierPoint(segs, p.t);
        const sx = cx + (pt.x + p.ox) * radius;
        const sy = cy + (pt.y + p.oy) * radius;
        const smallBoost = 1.0 - (p.size / 0.014);  // 0.014 = max size, small=high boost


        ctx.globalAlpha = Math.min(1.0, finalAlpha * (1 + smallBoost * 0.6));
        ctx.fillStyle   = '#ffb347';
        //ctx.shadowBlur  = radius * 0.08;
        //ctx.shadowColor = 'rgba(255,210,180,1.0)';
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(0.5, p.size * radius), 0, Math.PI * 2);
        ctx.fill();
        if (p.isDouble) {
        ctx.globalAlpha = Math.min(1.0, smallBoost * 1.5);
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(0.5, p.size * radius * 1.8), 0, Math.PI * 2);
        ctx.fill();
        
}
      }
    }
    ctx.restore();
  }

  ctx.globalAlpha = 1;
  ctx.shadowBlur  = 0;
}


// ── Public API ────────────────────────────────────────────────

export function drawAscendVortexFront(ctx, cx, cy, radius, options = {}) {
  const time   = options.time   ?? 0;
  const alpha  = options.alpha  ?? 1.0;
  const phaseT = options.phaseT ?? 1.0;
  _drawVortexGroup(ctx, cx, cy, radius, alpha, time, [VORTEX_FRONT_1, VORTEX_FRONT_2], phaseT, 'front', options.spawn !== false);
}

export function drawAscendVortexBack(ctx, cx, cy, radius, options = {}) {
  const time   = options.time   ?? 0;
  const alpha  = options.alpha  ?? 1.0;
  const phaseT = options.phaseT ?? 1.0;
  _drawVortexGroup(ctx, cx, cy, radius, alpha, time, [VORTEX_BACK_1, VORTEX_BACK_2], phaseT, 'back', options.spawn !== false);
}