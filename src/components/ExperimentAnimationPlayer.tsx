import { Pause, Play, RotateCcw, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ExperimentId } from '../types/lab';

interface AnimationStage {
  label: string;
  caption: string;
  durationSec: number;
}

interface ExperimentAnimationSpec {
  title: string;
  subtitle: string;
  stages: AnimationStage[];
}

const ANIMATION_SPECS: Record<ExperimentId, ExperimentAnimationSpec> = {
  exp1_hardness: {
    title: 'Complexometric EDTA Titration — How It Occurs',
    subtitle: 'Visual process flow: Pipetting -> Buffer + EBT Wine-Red Complex -> EDTA Chelation -> Sky-Blue Endpoint',
    stages: [
      {
        label: '1. Pipette Sample',
        caption: '10.0 mL water sample is drawn and transferred cleanly into the 250 mL conical flask.',
        durationSec: 4.5,
      },
      {
        label: '2. Buffer + EBT (Wine-Red)',
        caption: 'pH 10 NH4Cl-NH4OH buffer & EBT dye bind Ca2+/Mg2+ into an unstable wine-red M-EBT complex.',
        durationSec: 4.5,
      },
      {
        label: '3. EDTA Titration',
        caption: 'EDTA from the burette displaces EBT, forming a stronger colorless Ca/Mg-EDTA chelate ring.',
        durationSec: 5.0,
      },
      {
        label: '4. Sky-Blue Endpoint',
        caption: 'All Ca2+/Mg2+ ions are chelated; free EBT returns the solution sharply to clear sky-blue.',
        durationSec: 4.0,
      },
    ],
  },
  exp2_alkalinity: {
    title: 'Double-Indicator Alkalinity Titration — How It Occurs',
    subtitle: 'Visual process flow: Phenolphthalein Pink (pH > 8.3) -> P Endpoint -> Methyl Orange Yellow -> M Endpoint',
    stages: [
      {
        label: '1. Phenolphthalein Pink',
        caption: 'Alkaline sample (OH- / CO3^2-) turns bright pink on adding 2-3 drops of phenolphthalein.',
        durationSec: 4.5,
      },
      {
        label: '2. Acid to P-Endpoint',
        caption: '0.02 N H2SO4 neutralizes OH- and half of CO3^2- until pink turns colorless at pH 8.3 (Reading P).',
        durationSec: 5.0,
      },
      {
        label: '3. Methyl Orange Yellow',
        caption: 'Adding methyl orange turns remaining bicarbonate (HCO3-) solution bright golden-yellow.',
        durationSec: 4.0,
      },
      {
        label: '4. Acid to M-Endpoint',
        caption: 'Continuing H2SO4 titration converts all HCO3- to H2CO3/CO2; color snaps orange-red at pH 4.3 (Reading M).',
        durationSec: 4.5,
      },
    ],
  },
  exp3_ph_titration: {
    title: 'pH-Metric Acid-Base Titration — How It Occurs',
    subtitle: 'Visual process flow: Electrode Immersion -> Incremental NaOH -> Steep ΔpH Jump -> Sigmoidal Curve Peak',
    stages: [
      {
        label: '1. Immerse Glass Electrode',
        caption: 'Combined glass-calomel pH probe senses high [H+] activity (~pH 1.4) in the stirred acid beaker.',
        durationSec: 4.5,
      },
      {
        label: '2. Incremental NaOH Additions',
        caption: 'OH- gradually neutralizes H+; buffered region keeps pH rising slowly along the lower plateau.',
        durationSec: 5.0,
      },
      {
        label: '3. Equivalence Point Jump',
        caption: 'At stoichiometric neutrality, a single 0.2 mL NaOH drop triggers a sharp vertical ΔpH jump past pH 7.',
        durationSec: 4.5,
      },
      {
        label: '4. Alkaline Plateau',
        caption: 'Excess OH- stabilizes pH near 12.2; ΔpH/ΔV derivative peak pinpoints exact equivalence volume V_eq.',
        durationSec: 4.0,
      },
    ],
  },
  exp4_colorimetry: {
    title: 'Beer-Lambert Colorimetric Analysis — How It Occurs',
    subtitle: 'Visual process flow: 620 nm Filter -> Blank Zero (I0) -> CuSO4 Light Absorption -> Concentration Line',
    stages: [
      {
        label: '1. Select 620 nm Red Filter',
        caption: 'Blue [Cu(H2O)6]2+ absorbs complementary orange-red wavelengths (~620 nm) most strongly.',
        durationSec: 4.0,
      },
      {
        label: '2. Blank Reference (I0)',
        caption: 'Distilled water cuvette transmits 100% incident light (I = I0) to set 0.000 Absorbance.',
        durationSec: 4.5,
      },
      {
        label: '3. Beer-Lambert Attenuation',
        caption: 'Higher CuSO4 molarity absorbs exponentially more photons (A = ε·c·l), forming a linear calibration curve.',
        durationSec: 5.5,
      },
      {
        label: '4. Unknown Interpolation',
        caption: 'Unknown cuvette absorbance intersects the straight calibration line to reveal sample molarity.',
        durationSec: 4.0,
      },
    ],
  },
  exp5_conductometry: {
    title: 'Conductometric Acid Mixture Titration — How It Occurs',
    subtitle: 'Visual process flow: Fast H+ Mobility -> HCl Drop (V1) -> CH3COOH Salt Rise (V2) -> Fast OH- Surge',
    stages: [
      {
        label: '1. Fast H+ Ion Conduction',
        caption: 'Highly mobile H+ ions in the HCl + CH3COOH mixture create high initial solution conductance (~18 mS).',
        durationSec: 4.5,
      },
      {
        label: '2. HCl Neutralization Drop',
        caption: 'Adding NaOH replaces fast H+ with slower Na+ ions, causing conductance to drop linearly until V1.',
        durationSec: 4.5,
      },
      {
        label: '3. Acetic Acid Buffering (V1-V2)',
        caption: 'Weak CH3COOH ionizes into conducting CH3COO-Na+, raising conductance gently until complete at V2.',
        durationSec: 4.5,
      },
      {
        label: '4. Excess OH- Surge',
        caption: 'After V2, free fast-moving OH- ions drive conductance upward steeply; intersection lines mark V1 & V2.',
        durationSec: 4.5,
      },
    ],
  },
  exp6_phenol_resin: {
    title: 'Bakelite (Phenol-Formaldehyde) Synthesis — How It Occurs',
    subtitle: 'Visual process flow: Phenol + Formalin -> HCl Catalyst -> Exothermic Cross-Linking -> Dry Resin Yield',
    stages: [
      {
        label: '1. Mix Phenol & Formalin',
        caption: 'Glacial acetic acid dissolves phenol cleanly with 40% formaldehyde (HCHO) monomer solution.',
        durationSec: 4.5,
      },
      {
        label: '2. Conc. HCl Catalyst',
        caption: 'Acid protonates formaldehyde carbonyls, initiating electrophilic substitution at ortho/para ring sites.',
        durationSec: 4.5,
      },
      {
        label: '3. Heat & Stir Polymerization',
        caption: 'Continuous glass-rod stirring during warming drives condensation, forming a pink thermoset resin mass.',
        durationSec: 5.0,
      },
      {
        label: '4. Wash & Weigh Polymer',
        caption: 'Cross-linked Bakelite cake is washed, dried, and weighed on the digital balance for final % yield.',
        durationSec: 4.0,
      },
    ],
  },
  exp7_chemsketch: {
    title: '3D Molecular Geometry & Bonding — How It Occurs',
    subtitle: 'Visual process flow: Valence Skeleton -> Bond Hybridization -> VdW Space-Fill -> Polymer Linkage',
    stages: [
      {
        label: '1. Construct Carbon Backbone',
        caption: 'sp3 tetrahedral (109.5 deg) and sp2 aromatic (120 deg) carbon frames assemble with heteroatoms.',
        durationSec: 4.5,
      },
      {
        label: '2. Double Bonds & Lone Pairs',
        caption: 'Pi-bonds stiffen planar carbonyl/aromatic rings; EDTA & Bisphenol-A functional groups snap into place.',
        durationSec: 4.5,
      },
      {
        label: '3. Ball-Stick vs Space-Fill',
        caption: 'Van der Waals spheres inflate around nuclei to reveal real steric hindrance & chelating pockets.',
        durationSec: 4.5,
      },
      {
        label: '4. Macromolecular Repeat Unit',
        caption: 'Monomer linkage vectors align to show repeating Polycarbonate / PHBV polymer chain propagation.',
        durationSec: 4.5,
      },
    ],
  },
  exp8_coal_proximate: {
    title: 'Proximate Analysis of Coal — How It Occurs',
    subtitle: 'Visual process flow: Weigh Coal (W2) -> 110 °C Moisture (W3) -> 920 °C Volatiles (W4) -> 750 °C Ash (W5)',
    stages: [
      {
        label: '1. Weigh Raw Coal (W1 -> W2)',
        caption: 'Porcelain crucible is tared (W1), then exactly 1.00 g finely powdered coal sample is weighed (W2).',
        durationSec: 4.0,
      },
      {
        label: '2. Oven 110 °C — Moisture (W3)',
        caption: 'Open crucible heated at 110 °C for 1 hr drives off free water vapor without oxidizing carbon.',
        durationSec: 4.5,
      },
      {
        label: '3. Covered 920 °C — Volatiles (W4)',
        caption: 'Closed lid blocks oxygen inside the 920 °C muffle furnace for 7 min so volatile gases escape cleanly.',
        durationSec: 5.0,
      },
      {
        label: '4. Open 750 °C — Ash Residue (W5)',
        caption: 'Open lid burns fixed carbon in air at 750 °C until only pale non-combustible mineral ash (W5) remains.',
        durationSec: 4.5,
      },
    ],
  },
  exp9_electroplating: {
    title: 'Faraday Electroplating Process — How It Occurs',
    subtitle: 'Visual process flow: Weigh Cathode (W1) -> 9V DC Ion Migration -> Metal Reduction -> Weigh Plate (W2)',
    stages: [
      {
        label: '1. Clean & Weigh Cathode',
        caption: 'Pre-cleaned metallic plate is weighed (W1) on the analytical scale and clipped to negative cathode.',
        durationSec: 4.0,
      },
      {
        label: '2. Switch On 9V DC Field',
        caption: 'Electric field drives Cu2+ / Zn2+ cations toward the cathode while the sacrificial anode dissolves ions.',
        durationSec: 4.5,
      },
      {
        label: '3. Cathode Reduction Layer',
        caption: 'At the cathode, M^2+ + 2e- -> M(s) builds a uniform metallic film proportional to current × time (m = Z·I·t).',
        durationSec: 5.5,
      },
      {
        label: '4. Dry & Re-Weigh Gain (Δm)',
        caption: 'Coated cathode is dried and re-weighed (W2); Δm = W2 - W1 confirms Faraday electrochemical equivalent.',
        durationSec: 4.0,
      },
    ],
  },
  exp10_quantum_dots: {
    title: 'Sonochemical CdTe Quantum Dots — How It Occurs',
    subtitle: 'Visual process flow: Cavitation Te2- -> Cd2+ Nucleation -> Centrifuge Pellet -> UV Size-Tuned Glow',
    stages: [
      {
        label: '1. Ultrasonic Te Cavitation',
        caption: '20 kHz titanium probe collapses acoustic micro-bubbles, reducing Te powder into reactive Te2- ions.',
        durationSec: 4.5,
      },
      {
        label: '2. Cd2+ Nucleation & Growth',
        caption: 'Injected CdCl2 combines with Te2- under MPA capping, nucleating size-tunable CdTe nanocrystals.',
        durationSec: 4.5,
      },
      {
        label: '3. Centrifuge Purification',
        caption: '4500 RPM centrifugal spin isolates uniform colloidal CdTe quantum dots from unreacted salts.',
        durationSec: 4.5,
      },
      {
        label: '4. 365 nm UV Band-Gap Shift',
        caption: 'Quantum confinement shifts UV fluorescence from green (~515 nm, small 2.3 nm dot) to red (~630 nm, 4.1 nm).',
        durationSec: 5.0,
      },
    ],
  },
};

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function mixHex(c1: [number, number, number], c2: [number, number, number], t: number): string {
  const k = Math.max(0, Math.min(1, t));
  const r = Math.round(lerp(c1[0], c2[0], k));
  const g = Math.round(lerp(c1[1], c2[1], k));
  const b = Math.round(lerp(c1[2], c2[2], k));
  return `rgb(${r}, ${g}, ${b})`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawBenchBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, darkSpot = false) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  if (darkSpot) {
    sky.addColorStop(0, '#090d16');
    sky.addColorStop(1, '#111827');
  } else {
    sky.addColorStop(0, '#0f172a');
    sky.addColorStop(0.75, '#1e293b');
    sky.addColorStop(1, '#0b1120');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle tile grid lines in upper background
  ctx.strokeStyle = darkSpot ? 'rgba(148,163,184,0.06)' : 'rgba(148,163,184,0.08)';
  ctx.lineWidth = 1;
  for (let gx = 40; gx < w; gx += 64) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h - 74);
    ctx.stroke();
  }
  for (let gy = 40; gy < h - 74; gy += 64) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }

  // Phenolic resin lab bench surface
  const benchGrad = ctx.createLinearGradient(0, h - 74, 0, h);
  benchGrad.addColorStop(0, '#334155');
  benchGrad.addColorStop(0.14, '#1e293b');
  benchGrad.addColorStop(1, '#090e1a');
  ctx.fillStyle = benchGrad;
  ctx.fillRect(0, h - 74, w, 74);
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, h - 74, w, 2);
}

function drawFlask(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  liquidColor: string,
  fillFrac: number,
  swirlPhase: number,
) {
  ctx.save();
  // Flask outer silhouette
  const drawBodyPath = () => {
    ctx.beginPath();
    ctx.moveTo(cx - 14, bottomY - 122);
    ctx.lineTo(cx - 14, bottomY - 94);
    ctx.lineTo(cx - 48, bottomY - 12);
    ctx.quadraticCurveTo(cx - 50, bottomY, cx - 34, bottomY);
    ctx.lineTo(cx + 34, bottomY);
    ctx.quadraticCurveTo(cx + 50, bottomY, cx + 48, bottomY - 12);
    ctx.lineTo(cx + 14, bottomY - 94);
    ctx.lineTo(cx + 14, bottomY - 122);
    ctx.closePath();
  };

  ctx.save();
  drawBodyPath();
  ctx.clip();

  if (fillFrac > 0.02) {
    const liqH = Math.min(82, fillFrac * 86);
    const topY = bottomY - liqH;
    const wave = Math.sin(swirlPhase) * 3.5;
    ctx.fillStyle = liquidColor;
    ctx.beginPath();
    ctx.moveTo(cx - 56, topY + wave);
    ctx.quadraticCurveTo(cx, topY - wave * 1.4, cx + 56, topY + wave);
    ctx.lineTo(cx + 56, bottomY + 4);
    ctx.lineTo(cx - 56, bottomY + 4);
    ctx.closePath();
    ctx.fill();

    // Bright meniscus highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 45, topY + wave * 0.8);
    ctx.quadraticCurveTo(cx, topY - wave * 1.1, cx + 45, topY + wave * 0.8);
    ctx.stroke();
  }
  ctx.restore();

  // Glass outline & rim
  drawBodyPath();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - 17, bottomY - 122);
  ctx.lineTo(cx + 17, bottomY - 122);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.9)';
  ctx.lineWidth = 3.2;
  ctx.stroke();
  ctx.restore();
}

function drawBeaker(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  w: number,
  h: number,
  liquidColor: string,
  fillFrac: number,
  swirlPhase = 0,
  label = '',
) {
  const half = w * 0.5;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - half, bottomY - h, w, h, [0, 0, 10, 10]);
  ctx.save();
  ctx.clip();
  if (fillFrac > 0.02) {
    const liqH = fillFrac * (h - 14);
    const ty = bottomY - liqH;
    const wave = Math.sin(swirlPhase) * 2.5;
    ctx.fillStyle = liquidColor;
    ctx.beginPath();
    ctx.moveTo(cx - half - 4, ty + wave);
    ctx.quadraticCurveTo(cx, ty - wave, cx + half + 4, ty + wave);
    ctx.lineTo(cx + half + 4, bottomY + 4);
    ctx.lineTo(cx - half - 4, bottomY + 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - half - 4, bottomY - h);
  ctx.lineTo(cx - half, bottomY - 8);
  ctx.quadraticCurveTo(cx - half, bottomY, cx - half + 8, bottomY);
  ctx.lineTo(cx + half - 8, bottomY);
  ctx.quadraticCurveTo(cx + half, bottomY, cx + half, bottomY - 8);
  ctx.lineTo(cx + half + 3, bottomY - h);
  ctx.stroke();

  // Graduations
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
  ctx.lineWidth = 1.2;
  for (let i = 1; i <= 4; i++) {
    const gy = bottomY - (i * h) / 5;
    ctx.beginPath();
    ctx.moveTo(cx - half + 8, gy);
    ctx.lineTo(cx - half + 20, gy);
    ctx.stroke();
  }

  if (label) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, bottomY + 18);
  }
  ctx.restore();
}

function drawDroplets(
  ctx: CanvasRenderingContext2D,
  x: number,
  yStart: number,
  yEnd: number,
  color: string,
  timeSec: number,
  count = 3,
) {
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const t = (timeSec * 1.9 + i / count) % 1;
    const dy = lerp(yStart, yEnd, t * t);
    ctx.beginPath();
    ctx.ellipse(x, dy, 3.2, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCalloutBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  lines: string[],
  accent = '#38bdf8',
) {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1.4;
  drawRoundedRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(title, x + 14, y + 24);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '500 12.5px "Plus Jakarta Sans", sans-serif';
  lines.forEach((line, idx) => {
    ctx.fillText(line, x + 14, y + 48 + idx * 20);
  });
  ctx.restore();
}

function renderAnimationScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  expId: ExperimentId,
  stageIdx: number,
  stageT: number,
  timeSec: number,
) {
  drawBenchBackdrop(ctx, w, h, expId === 'exp10_quantum_dots' && stageIdx === 3);

  // EXP 1 & EXP 2: Titration visual process
  if (expId === 'exp1_hardness' || expId === 'exp2_alkalinity') {
    const isExp1 = expId === 'exp1_hardness';
    // Retort stand + burette above flask
    ctx.fillStyle = '#64748b';
    ctx.fillRect(184, 48, 8, 254);
    ctx.fillRect(164, 294, 150, 10);
    ctx.fillRect(188, 114, 58, 6);

    // Burette glass tube
    ctx.fillStyle = 'rgba(226,232,240,0.16)';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.fillRect(241, 32, 18, 150);
    ctx.strokeRect(241, 32, 18, 150);

    // Burette liquid level drains in titration stages
    const titrantDrop = isExp1
      ? stageIdx < 2
        ? 0
        : stageIdx === 2
        ? lerp(0, 0.55, stageT)
        : 0.62
      : stageIdx === 0
      ? 0
      : stageIdx === 1
      ? lerp(0, 0.35, stageT)
      : stageIdx === 2
      ? 0.35
      : lerp(0.35, 0.72, stageT);

    const bTop = 44 + titrantDrop * 100;
    ctx.fillStyle = 'rgba(186, 230, 253, 0.68)';
    ctx.fillRect(243, bTop, 14, 178 - bTop);

    // Stopcock valve
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(236, 178, 28, 7);
    ctx.fillRect(247, 182, 6, 14);

    // Magnetic stirrer plate under flask
    ctx.fillStyle = '#334155';
    drawRoundedRect(ctx, 200, 290, 100, 16, 4);
    ctx.fill();

    // Animated Pipette on Stage 0
    if (stageIdx === 0) {
      const pipX = stageT < 0.45 ? lerp(110, 250, stageT / 0.45) : 250;
      const pipY = stageT < 0.45 ? lerp(125, 108, stageT / 0.45) : 108;
      // Source beaker on left
      drawBeaker(ctx, 110, 304, 62, 76, 'rgba(125,211,252,0.58)', lerp(0.75, 0.45, Math.min(1, stageT * 1.4)), timeSec * 2, 'Sample');
      // Pipette body
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pipX, pipY - 40);
      ctx.lineTo(pipX, pipY + 55);
      ctx.stroke();
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.arc(pipX, pipY - 48, 8, 0, Math.PI * 2);
      ctx.fill();
      if (stageT > 0.45) {
        drawDroplets(ctx, 250, 166, 238, '#7dd3fc', timeSec, 3);
      }
    }

    // Flask liquid color & fill
    let liqColor = 'rgba(203, 235, 255, 0.72)';
    let fillFrac = 0.35;
    if (isExp1) {
      if (stageIdx === 0) {
        fillFrac = lerp(0.08, 0.38, stageT);
      } else if (stageIdx === 1) {
        fillFrac = lerp(0.38, 0.48, stageT);
        liqColor = mixHex([203, 235, 255], [159, 18, 57], Math.min(1, stageT * 1.3)); // -> wine-red
      } else if (stageIdx === 2) {
        fillFrac = lerp(0.48, 0.62, stageT);
        liqColor = mixHex([159, 18, 57], [109, 40, 217], stageT); // wine-red -> violet transition
      } else {
        fillFrac = 0.64;
        liqColor = mixHex([109, 40, 217], [14, 165, 233], Math.min(1, stageT * 1.6)); // -> sky blue!
      }
    } else {
      if (stageIdx === 0) {
        fillFrac = 0.4;
        liqColor = mixHex([203, 235, 255], [236, 72, 153], Math.min(1, stageT * 1.4)); // phenolphthalein pink
      } else if (stageIdx === 1) {
        fillFrac = lerp(0.4, 0.52, stageT);
        liqColor = mixHex([236, 72, 153], [226, 232, 240], stageT); // colorless P
      } else if (stageIdx === 2) {
        fillFrac = 0.52;
        liqColor = mixHex([226, 232, 240], [250, 204, 21], stageT); // methyl orange yellow
      } else {
        fillFrac = lerp(0.52, 0.68, stageT);
        liqColor = mixHex([250, 204, 21], [234, 88, 12], Math.min(1, stageT * 1.4)); // orange-red
      }
    }

    drawFlask(ctx, 250, 288, liqColor, fillFrac, timeSec * 5);

    // Droplets from indicator dropper or burette
    if (stageIdx === 1 || (!isExp1 && stageIdx === 2)) {
      ctx.fillStyle = isExp1 ? '#7c3aed' : stageIdx === 1 ? '#ec4899' : '#f59e0b';
      ctx.fillRect(322, 118, 12, 26);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(324, 144);
      ctx.lineTo(318, 166);
      ctx.lineTo(332, 144);
      ctx.fill();
      drawDroplets(
        ctx,
        260,
        168,
        225,
        isExp1 ? '#a855f7' : stageIdx === 1 ? '#f472b6' : '#fbbf24',
        timeSec,
        2,
      );
    }
    if ((isExp1 && stageIdx >= 2) || (!isExp1 && (stageIdx === 1 || stageIdx === 3))) {
      drawDroplets(ctx, 250, 194, 245, '#bae6fd', timeSec, 3);
    }

    const eqLines = isExp1
      ? [
          stageIdx === 0 ? 'Ca2+/Mg2+ Sample = 10.0 mL' : 'pH 10 Buffer stabilizes chelation',
          stageIdx === 1 ? '[M-EBT] Complex -> Wine-Red' : stageIdx === 2 ? 'EDTA binds Ca2+/Mg2+ (1:1)' : 'Free EBT Dye -> Sky Blue!',
          `Burette Reading: ${(titrantDrop * 24).toFixed(1)} mL`,
        ]
      : [
          stageIdx === 0 ? 'OH- + 1/2 CO3^2- -> Pink' : stageIdx === 1 ? 'Endpoint P at pH 8.3 (Colorless)' : stageIdx === 2 ? 'Methyl Orange -> Yellow' : 'Endpoint M at pH 4.3 (Red-Orange)',
          `H2SO4 Added: ${(titrantDrop * 22).toFixed(1)} mL`,
          stageIdx >= 3 ? 'Use P & M relations for species!' : 'Swirl flask continuously',
        ];

    drawCalloutBox(ctx, 395, 72, 295, 130, isExp1 ? 'COMPLEXOMETRIC CHELATION' : 'ALKALINITY NEUTRALIZATION', eqLines, '#38bdf8');
    return;
  }

  // EXP 3 & EXP 5: Electrochemical Titration + Live Curve
  if (expId === 'exp3_ph_titration' || expId === 'exp5_conductometry') {
    const isPh = expId === 'exp3_ph_titration';
    // Beaker + immersed electrode
    drawBeaker(ctx, 175, 298, 96, 118, isPh ? 'rgba(125,211,252,0.48)' : 'rgba(186,230,253,0.48)', 0.62, timeSec * 4, isPh ? 'Acid Soln' : 'HCl + CH3COOH');
    // Stir bar
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(175 + Math.sin(timeSec * 12) * 14 - 9, 289, 18, 5);

    // Electrode rod dipping in/out on stage 0
    const rodTopY = stageIdx === 0 ? lerp(70, 126, Math.min(1, stageT * 1.4)) : 126;
    ctx.fillStyle = '#475569';
    ctx.fillRect(190, rodTopY, 12, 145);
    ctx.fillStyle = isPh ? '#38bdf8' : '#cbd5e1';
    ctx.beginPath();
    ctx.arc(196, rodTopY + 148, 7, 0, Math.PI * 2);
    ctx.fill();

    // Wire from electrode to digital meter box
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(196, rodTopY);
    ctx.quadraticCurveTo(235, 65, 290, 95);
    ctx.stroke();

    // Burette droplets
    const volFrac = stageIdx === 0 ? 0 : stageIdx === 1 ? lerp(0, 0.45, stageT) : stageIdx === 2 ? lerp(0.45, 0.62, stageT) : lerp(0.62, 1.0, stageT);
    if (stageIdx >= 1) {
      drawDroplets(ctx, 155, 86, 224, '#e0f2fe', timeSec, 3);
    }

    // Meter + live curve display panel
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 290, 52, 390, 245, 12);
    ctx.fill();
    ctx.stroke();

    const readingVal = isPh
      ? volFrac < 0.45
        ? (1.4 + volFrac * 3.1).toFixed(2)
        : volFrac < 0.56
        ? lerp(2.8, 10.6, (volFrac - 0.45) / 0.11).toFixed(2)
        : (10.6 + (volFrac - 0.56) * 3.4).toFixed(2)
      : (volFrac < 0.4 ? lerp(18.2, 6.4, volFrac / 0.4) : volFrac < 0.72 ? lerp(6.4, 8.9, (volFrac - 0.4) / 0.32) : lerp(8.9, 17.8, (volFrac - 0.72) / 0.28)).toFixed(2);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText(isPh ? `pH ${readingVal}` : `${readingVal} mS`, 312, 86);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.fillText(`NaOH Added: ${(volFrac * 25).toFixed(1)} mL`, 510, 84);

    // Axes
    const gx = 322;
    const gy = 266;
    const gw = 330;
    const gh = 148;
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(gx, gy - gh);
    ctx.lineTo(gx, gy);
    ctx.lineTo(gx + gw, gy);
    ctx.stroke();

    // Trace curve up to volFrac
    ctx.strokeStyle = isPh ? '#22d3ee' : '#34d399';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const steps = 40;
    const maxI = Math.max(1, Math.floor(volFrac * steps));
    for (let i = 0; i <= maxI; i++) {
      const f = i / steps;
      const px = gx + f * gw;
      let pyFrac = 0;
      if (isPh) {
        pyFrac = f < 0.45 ? 0.1 + f * 0.24 : f < 0.56 ? lerp(0.21, 0.78, (f - 0.45) / 0.11) : 0.78 + (f - 0.56) * 0.3;
      } else {
        pyFrac = f < 0.4 ? lerp(0.9, 0.24, f / 0.4) : f < 0.72 ? lerp(0.24, 0.42, (f - 0.4) / 0.32) : lerp(0.42, 0.92, (f - 0.72) / 0.28);
      }
      const py = gy - pyFrac * gh;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    return;
  }

  // EXP 4: Colorimetry Beer-Lambert beam
  if (expId === 'exp4_colorimetry') {
    // Lamp -> 620 nm Filter -> Cuvette -> Detector
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(92, 195, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('LAMP', 92, 199);

    // Optical filter wheel
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(172, 148, 14, 94);
    ctx.fillStyle = '#fed7aa';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillText('620 nm', 179, 138);

    // Incident light beam
    ctx.fillStyle = 'rgba(251, 146, 60, 0.42)';
    ctx.fillRect(114, 183, 58, 24);
    ctx.fillStyle = 'rgba(249, 115, 22, 0.75)';
    ctx.fillRect(186, 183, 84, 24);

    // Cuvette cell
    const conc = stageIdx === 0 ? 0.0 : stageIdx === 1 ? 0.0 : stageIdx === 2 ? lerp(0.01, 0.07, stageT) : 0.042;
    const cuvetteBlue = stageIdx <= 1 ? 'rgba(203,235,255,0.45)' : `rgba(2, 132, 199, ${(0.22 + conc * 9.5).toFixed(2)})`;
    drawBeaker(ctx, 294, 250, 48, 108, cuvetteBlue, 0.85, 0, conc === 0 ? 'Blank H2O' : `${conc.toFixed(2)} M CuSO4`);

    // Attenuated transmitted beam
    const transAlpha = Math.max(0.08, 0.78 - conc * 9.5);
    ctx.fillStyle = `rgba(249, 115, 22, ${transAlpha.toFixed(2)})`;
    ctx.fillRect(318, 183, 84, 24);

    // Photodetector
    ctx.fillStyle = '#334155';
    drawRoundedRect(ctx, 402, 152, 42, 86, 6);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.fillText('CELL', 423, 199);

    const absVal = (conc * 8.4).toFixed(3);
    drawCalloutBox(ctx, 472, 74, 215, 142, 'BEER-LAMBERT LAW', [
      `λ Filter: 620 nm`,
      `I / I0 Attenuation`,
      `Abs = ${absVal}`,
      `A = ε · c · l (Linear)`,
    ], '#fb923c');
    return;
  }

  // EXP 6: Bakelite Synthesis
  if (expId === 'exp6_phenol_resin') {
    const progress = stageIdx === 0 ? 0.08 : stageIdx === 1 ? 0.25 : stageIdx === 2 ? lerp(0.25, 0.92, stageT) : 1.0;
    const col = mixHex([241, 245, 249], [236, 72, 153], progress);

    // Burner flame under beaker in stage 2
    if (stageIdx === 2) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.beginPath();
      ctx.moveTo(228, 296);
      ctx.quadraticCurveTo(240, 260 - Math.sin(timeSec * 20) * 6, 252, 296);
      ctx.fill();
    }

    if (stageIdx < 3) {
      drawBeaker(ctx, 240, 276, 108, 126, col, 0.56, timeSec * (stageIdx === 2 ? 7 : 2), 'Reaction Beaker');
      // Stirring rod orbiting
      const rodX = 240 + (stageIdx === 2 ? Math.cos(timeSec * 6) * 26 : 10);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(rodX, 110);
      ctx.lineTo(rodX - 10, 266);
      ctx.stroke();

      if (stageIdx <= 1) {
        drawDroplets(ctx, 240, 95, 198, stageIdx === 0 ? '#bae6fd' : '#fda4af', timeSec, 3);
      }
      if (stageIdx === 2) {
        // Pink polymer clots forming
        ctx.fillStyle = '#db2777';
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          ctx.arc(215 + ((i * 19 + Math.floor(timeSec * 22)) % 50), 232 + (i % 3) * 14, 5 + stageT * 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      // Balance weighing solid pink Bakelite cake
      ctx.fillStyle = '#e2e8f0';
      drawRoundedRect(ctx, 165, 248, 155, 52, 8);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(190, 264, 106, 24);
      ctx.fillStyle = '#4ade80';
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('5.42 g RESIN', 243, 280);
      ctx.fillStyle = '#db2777';
      drawRoundedRect(ctx, 200, 212, 86, 28, 10);
      ctx.fill();
    }

    drawCalloutBox(ctx, 405, 80, 280, 128, 'CONDENSATION POLYMERIZATION', [
      stageIdx === 0 ? 'Phenol + HCHO + Glacial Acetic' : stageIdx === 1 ? '+ Conc. HCl Protonation Catalyst' : stageIdx === 2 ? 'Cross-linking into Pink Thermoset' : 'Dry Bakelite Resin Cake Isolated',
      stageIdx === 2 ? 'Exothermic Heating + Stirring' : 'Electrophilic -CH2- Bridging',
    ], '#f472b6');
    return;
  }

  // EXP 7: 3D Molecular Modeling
  if (expId === 'exp7_chemsketch') {
    const cx = 250;
    const cy = 190;
    const scaleR = stageIdx === 2 ? lerp(18, 34, Math.sin(stageT * Math.PI)) : 20;
    const angle = timeSec * 1.1;
    const nodes = [
      { x: -75, y: 0, c: '#38bdf8', l: 'C' },
      { x: -25, y: -42, c: '#38bdf8', l: 'C' },
      { x: 35, y: -42, c: '#ef4444', l: 'O' },
      { x: 75, y: 0, c: '#38bdf8', l: 'C' },
      { x: 35, y: 45, c: '#38bdf8', l: 'C' },
      { x: -25, y: 45, c: '#3b82f6', l: 'N' },
    ];
    const proj = nodes.map((n) => ({
      x: cx + n.x * Math.cos(angle) - n.y * 0.25 * Math.sin(angle),
      y: cy + n.y * 0.85,
      c: n.c,
      l: n.l,
    }));

    // Bonds
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = stageIdx >= 1 ? 5 : 3;
    for (let i = 0; i < proj.length; i++) {
      const a = proj[i];
      const b = proj[(i + 1) % proj.length];
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Atoms
    for (const p of proj) {
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y, scaleR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(p.l, p.x, p.y + 4);
    }

    drawCalloutBox(ctx, 415, 84, 270, 128, 'CONFORMATION & BONDING', [
      stageIdx === 0 ? 'Tetrahedral sp3 (109.5 deg)' : stageIdx === 1 ? 'Planar sp2 Rings + C=O Pi-Bonds' : stageIdx === 2 ? 'Van der Waals Steric Volume' : 'Macromolecular Repeat Unit',
      'Live Turntable Inspection',
    ], '#60a5fa');
    return;
  }

  // EXP 8: Coal Proximate Analysis
  if (expId === 'exp8_coal_proximate') {
    const chamberColor =
      stageIdx === 0
        ? '#334155'
        : stageIdx === 1
        ? '#b45309'
        : stageIdx === 2
        ? '#dc2626'
        : '#ea580c';

    if (stageIdx === 0) {
      // Analytical balance + crucible
      ctx.fillStyle = '#e2e8f0';
      drawRoundedRect(ctx, 165, 246, 175, 56, 8);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(190, 264, 125, 24);
      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('W2 = 25.500 g', 252, 280);
    } else {
      // Glowing oven / muffle chamber
      ctx.fillStyle = '#1e293b';
      drawRoundedRect(ctx, 130, 82, 245, 220, 12);
      ctx.fill();
      ctx.fillStyle = chamberColor;
      drawRoundedRect(ctx, 160, 114, 185, 160, 8);
      ctx.fill();
    }

    // Porcelain crucible
    const cx = 252;
    const cy = stageIdx === 0 ? 240 : 254;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(cx - 28, cy - 42);
    ctx.lineTo(cx + 28, cy - 42);
    ctx.lineTo(cx + 18, cy);
    ctx.lineTo(cx - 18, cy);
    ctx.closePath();
    ctx.fill();

    // Coal -> pale ash progression
    ctx.fillStyle = stageIdx === 3 ? mixHex([15, 23, 42], [148, 163, 184], stageT) : '#0f172a';
    ctx.fillRect(cx - 16, cy - 30, 32, 16);

    // Lid on in stage 2 (volatile test)
    if (stageIdx === 2) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(cx - 32, cy - 49, 64, 7);
    }

    // Steam or gas flames rising
    if (stageIdx >= 1) {
      ctx.strokeStyle = stageIdx === 1 ? 'rgba(226,232,240,0.7)' : 'rgba(251,146,60,0.85)';
      ctx.lineWidth = 2.5;
      for (let i = -1; i <= 1; i++) {
        const yOff = (timeSec * 45) % 38;
        ctx.beginPath();
        ctx.moveTo(cx + i * 14, cy - 52 - yOff);
        ctx.lineTo(cx + i * 14 + Math.sin(timeSec * 6 + i) * 5, cy - 72 - yOff);
        ctx.stroke();
      }
    }

    drawCalloutBox(ctx, 410, 78, 280, 138, 'THERMAL MASS LOSS STEPS', [
      stageIdx === 0 ? 'W1 Empty + 1.00 g Coal = W2' : stageIdx === 1 ? '110 °C Oven: Moisture Evaporates' : stageIdx === 2 ? '920 °C Covered: Volatiles Burn' : '750 °C Open: Carbon -> Mineral Ash',
      stageIdx === 1 ? '% Moisture = (W2-W3)/W × 100' : stageIdx === 2 ? '% Volatile = (W3-W4)/W × 100' : stageIdx === 3 ? '% Ash = (W5-W1)/W × 100' : 'Tare Analytical Precision',
    ], '#fb923c');
    return;
  }

  // EXP 9: Electroplating (Cu / Zn)
  if (expId === 'exp9_electroplating') {
    drawBeaker(ctx, 235, 298, 150, 138, 'rgba(2, 132, 199, 0.52)', 0.72, 0, 'Electrolyte Bath');
    // Anode & Cathode plates
    ctx.fillStyle = '#b45309';
    ctx.fillRect(184, 132, 16, 135);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(268, 132, 16, 135);

    // Growing deposited metal layer on cathode in stage 2 & 3
    const depThick = stageIdx === 2 ? lerp(0, 7, stageT) : stageIdx === 3 ? 7 : 0;
    if (depThick > 0.2) {
      ctx.fillStyle = '#d97706';
      ctx.fillRect(268 - depThick, 184, depThick + 16 + depThick, 83);
    }

    // DC supply & migrating ions
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(192, 132);
    ctx.lineTo(192, 80);
    ctx.lineTo(276, 80);
    ctx.lineTo(276, 132);
    ctx.stroke();

    if (stageIdx === 1 || stageIdx === 2) {
      for (let i = 0; i < 4; i++) {
        const t = (timeSec * 0.8 + i / 4) % 1;
        const ix = lerp(205, 266, t);
        const iy = 200 + Math.sin(timeSec * 4 + i) * 18;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(ix, iy, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.font = '700 8px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('M+', ix, iy + 3);
      }
    }

    drawCalloutBox(ctx, 415, 80, 275, 136, 'FARADAY ELECTRODEPOSITION', [
      stageIdx === 0 ? 'Clean & Weigh Cathode (W1)' : stageIdx === 1 ? '9V DC Field Migrates Cu2+ Cations' : stageIdx === 2 ? 'Cu2+ + 2e- -> Solid Cu Film' : 'Dry Cathode Δm = W2 - W1',
      'm = Z · I · t (1st Law)',
    ], '#f59e0b');
    return;
  }

  // EXP 10: CdTe Quantum Dots
  const uvGlow = stageIdx === 3;
  const qdColor = uvGlow
    ? mixHex([34, 197, 94], [239, 68, 68], stageT)
    : stageIdx === 0
    ? 'rgba(167, 139, 250, 0.5)'
    : 'rgba(249, 115, 22, 0.56)';
  drawBeaker(ctx, 240, 298, 120, 128, qdColor, 0.64, timeSec * (stageIdx === 0 ? 9 : 3), uvGlow ? '365 nm UV Excitation' : 'CdTe Dispersion');

  if (stageIdx === 0) {
    // Ultrasonic titanium horn oscillating
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(232, 74, 16, 150);
    // Cavitation acoustic rings
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.75)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const r = ((timeSec * 42 + i * 16) % 44) + 6;
      ctx.beginPath();
      ctx.arc(240, 226, r, 0, Math.PI);
      ctx.stroke();
    }
  } else if (stageIdx === 2) {
    // Rotating centrifuge symbol
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(240, 240, 26, timeSec * 12, timeSec * 12 + Math.PI * 1.4);
    ctx.stroke();
  } else if (uvGlow) {
    // 365 nm UV-A lamp rays
    ctx.fillStyle = 'rgba(168, 85, 247, 0.25)';
    ctx.beginPath();
    ctx.moveTo(132, 120);
    ctx.lineTo(295, 210);
    ctx.lineTo(295, 285);
    ctx.lineTo(132, 165);
    ctx.closePath();
    ctx.fill();
  }

  drawCalloutBox(ctx, 405, 80, 282, 138, 'SONOCHEMICAL QUANTUM DOTS', [
    stageIdx === 0 ? '20 kHz Horn Cavitation (Te -> Te2-)' : stageIdx === 1 ? 'Cd2+ + Te2- MPA Nanocrystal Growth' : stageIdx === 2 ? '4500 RPM Centrifuge Separation' : 'Quantum Confinement Fluorescence',
    uvGlow ? `Emission: ${Math.round(lerp(515, 630, stageT))} nm (${lerp(2.3, 4.1, stageT).toFixed(1)} nm dot)` : 'Nucleation & Ostwald Ripening',
  ], '#c084fc');
}

interface ExperimentAnimationPlayerProps {
  experimentId: ExperimentId;
  compact?: boolean;
}

export function ExperimentAnimationPlayer({
  experimentId,
  compact = false,
}: ExperimentAnimationPlayerProps) {
  const spec = ANIMATION_SPECS[experimentId];
  const totalSec = useMemo(
    () => spec.stages.reduce((acc, st) => acc + st.durationSec, 0),
    [spec],
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Reset timeline whenever user picks another experiment
  useEffect(() => {
    setElapsedSec(0);
    setPlaying(true);
  }, [experimentId]);

  useEffect(() => {
    let rafId = 0;
    let lastMs = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - lastMs) / 1000);
      lastMs = now;
      if (playing) {
        setElapsedSec((prev) => (prev + dt * speed) % totalSec);
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [playing, speed, totalSec]);

  // Determine current stage index + local stage progress
  const { stageIdx, stageT, stageStartOffsets } = useMemo(() => {
    const offsets: number[] = [];
    let acc = 0;
    let foundIdx = 0;
    let foundT = 0;
    spec.stages.forEach((st, idx) => {
      offsets.push(acc);
      if (elapsedSec >= acc && elapsedSec < acc + st.durationSec) {
        foundIdx = idx;
        foundT = (elapsedSec - acc) / st.durationSec;
      }
      acc += st.durationSec;
    });
    return { stageIdx: foundIdx, stageT: foundT, stageStartOffsets: offsets };
  }, [spec, elapsedSec]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderAnimationScene(ctx, canvas.width, canvas.height, experimentId, stageIdx, stageT, elapsedSec);
  }, [experimentId, stageIdx, stageT, elapsedSec]);

  const currentStage = spec.stages[stageIdx];

  return (
    <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
            <Sparkles className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>{spec.title}</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{spec.subtitle}</p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{playing ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setElapsedSec(0);
              setPlaying(true);
            }}
            className="p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            title="Restart process animation"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <div className="flex items-center rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
            {([1, 1.5, 2] as const).map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpeed(sp)}
                className={`px-1.5 py-0.5 text-[10px] font-mono rounded cursor-pointer ${
                  speed === sp
                    ? 'bg-sky-700 text-white font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {sp}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Process Canvas */}
      <div className="bg-slate-950 p-2 sm:p-3 flex justify-center">
        <canvas
          ref={canvasRef}
          width={720}
          height={360}
          className={`w-full ${compact ? 'max-h-[240px]' : 'max-h-[380px]'} object-contain rounded-lg border border-slate-800`}
        />
      </div>

      {/* Stage Stepper + Scrubber */}
      <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 space-y-2.5 bg-slate-50/70 dark:bg-slate-900/80">
        <div
          role="slider"
          aria-label="Animation progress"
          aria-valuemin={0}
          aria-valuemax={Math.round(totalSec)}
          aria-valuenow={Math.round(elapsedSec)}
          tabIndex={0}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            setElapsedSec(ratio * totalSec);
          }}
          className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden cursor-pointer"
        >
          <div
            className="h-full bg-sky-600 dark:bg-sky-500 transition-[width] duration-75"
            style={{ width: `${Math.min(100, (elapsedSec / totalSec) * 100)}%` }}
          />
        </div>

        <div className={`grid ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'} gap-1.5`}>
          {spec.stages.map((st, idx) => (
            <button
              key={st.label}
              type="button"
              onClick={() => {
                setElapsedSec(stageStartOffsets[idx] + 0.05);
                setPlaying(true);
              }}
              className={`px-2 py-1.5 rounded text-left text-[11px] font-medium border transition-colors cursor-pointer ${
                idx === stageIdx
                  ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-400 dark:border-sky-600 text-sky-900 dark:text-sky-100 font-semibold'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-md px-3 py-2">
          <span className="font-semibold text-sky-700 dark:text-sky-400 mr-1.5">
            {currentStage.label}:
          </span>
          <span>{currentStage.caption}</span>
        </div>
      </div>
    </div>
  );
}
