import * as THREE from 'three';
import { ExperimentId, ObservationRow, SimulationState } from '../types/lab';

export interface SamplePreset {
  label: string;
  hardnessPpm: number; // Exp 1 true hardness (ppm CaCO3)
  alkP: number; // Exp 2 Phenolphthalein V1 (mL)
  alkM: number; // Exp 2 Methyl Orange V2 (mL)
  hclNormality: number; // Exp 3 unknown HCl N
  unknownCuMolarity: number; // Exp 4 unknown CuSO4 M
  condV1: number; // Exp 5 HCl eq volume (mL)
  condV2: number; // Exp 5 total eq volume (mL)
  coalMoisturePct: number; // Exp 8
  coalVmPct: number;
  coalAshPct: number;
}

export const SAMPLE_PRESETS: SamplePreset[] = [
  {
    label: 'Sample A (PCCOER Standard)',
    hardnessPpm: 410,
    alkP: 2.43,
    alkM: 3.53,
    hclNormality: 0.09,
    unknownCuMolarity: 0.03,
    condV1: 4.9,
    condV2: 18.6,
    coalMoisturePct: 3.0,
    coalVmPct: 22.0,
    coalAshPct: 8.0,
  },
  {
    label: 'Sample B (Industrial Borewell)',
    hardnessPpm: 640,
    alkP: 1.65,
    alkM: 4.45,
    hclNormality: 0.115,
    unknownCuMolarity: 0.046,
    condV1: 6.2,
    condV2: 19.4,
    coalMoisturePct: 5.2,
    coalVmPct: 28.4,
    coalAshPct: 12.6,
  },
  {
    label: 'Sample C (Treated Municipal)',
    hardnessPpm: 195,
    alkP: 0.0,
    alkM: 3.15,
    hclNormality: 0.072,
    unknownCuMolarity: 0.022,
    condV1: 3.8,
    condV2: 15.2,
    coalMoisturePct: 2.1,
    coalVmPct: 17.5,
    coalAshPct: 5.4,
  },
];

export const COLORIMETER_FLASKS = [
  { index: 0, label: 'Blank (NH₃ + H₂O)', molarity: 0.0 },
  { index: 1, label: 'Flask 1 (0.07 M)', molarity: 0.07 },
  { index: 2, label: 'Flask 2 (0.06 M)', molarity: 0.06 },
  { index: 3, label: 'Flask 3 (0.05 M)', molarity: 0.05 },
  { index: 4, label: 'Flask 4 (0.04 M)', molarity: 0.04 },
  { index: 5, label: 'Flask 5 (0.02 M)', molarity: 0.02 },
  { index: 6, label: 'Flask 6 (0.01 M)', molarity: 0.01 },
  { index: 7, label: 'Flask 7 (Unknown)', molarity: -1 },
];

export const COLORIMETER_FILTERS_NM = [400, 420, 480, 500, 520, 540, 620, 680];

export function createInitialSimulationState(experimentId: ExperimentId = 'exp1_hardness'): SimulationState {
  return {
    experimentId,
    sampleAdded: false,
    flaskStation: 'stirrer',
    sourceBeakerStation: 'prep_pad',
    sourceBeakerVolumeMl: 50.0,
    pipetteLocation: 'stand',
    pipetteVolumeMl: 0.0,
    flaskSampleVolumeMl: 0.0,
    flaskWarmedC: 25.0,
    buretteVolumeAdded: 0,
    stopcockOpen: false,
    stopcockAngle: 0.45,
    stirrerRpm: 240,
    indicatorAdded: false,
    secondIndicatorAdded: false,
    bufferAdded: false,
    exp1Part: 'standardization',
    samplePresetIndex: 0,

    electrodeImmersed: false,
    phCalibrated: false,
    displayedPh: 1.05,
    displayedConductance: 1.47,

    selectedFilterNm: 620,
    selectedFlaskIndex: 0,
    cuvetteInserted: true,
    cuvetteLidOpen: false,
    zeroAdjusted: false,
    transmittanceCalibrated: false,
    measuredAbsorbance: 0.0,
    measuredTransmittance: 100.0,

    aceticAdded: false,
    formalinAdded: false,
    hclCatalystAdded: false,
    manualStirCount: 0,
    reactionTimeSec: 0,
    reactionRunning: false,
    reactionTempC: 24.5,
    resinYieldGrams: 0,

    selectedMolecule: 'bisphenol_a',
    showBondLabels: true,
    molecularRepresentation: 'ball_stick',

    coalSampleAdded: false,
    coalStage: 'initial',
    furnaceDoorOpen: false,
    crucibleLocation: 'balance',
    crucibleLidOn: false,
    coalHeatingActive: false,
    coalElapsedMin: 0,
    chamberTempC: 25,
    crucibleCurrentMassG: 24.5,
    coalMassW1: 24.5,
    coalMassW2: 25.5,
    coalMassW3: null,
    coalMassW4: null,
    coalMassW5: null,

    platingMetal: 'copper',
    cathodeOnScale: false,
    cathodeLifted: false,
    platingVoltageV: 9.0,
    platingPowerOn: false,
    platingTimeMin: 0,
    initialCathodeMassG: 4.416,
    currentCathodeMassG: 4.416,
    platingCurrentA: 0,

    tePrecursorAdded: false,
    cdPrecursorAdded: false,
    hornImmersed: false,
    centrifugeTubeLoaded: false,
    qdStep: 'idle',
    qdReactionTimeMin: 0,
    qdUltrasonicPowerW: 250,
    qdCentrifugeRpm: 0,
    qdUvLampOn: false,
    qdParticleDiameterNm: 2.1,
    qdEmissionNm: 528,

    observations: {
      exp1_hardness: [],
      exp2_alkalinity: [],
      exp3_ph_titration: [],
      exp4_colorimetry: [],
      exp5_conductometry: [],
      exp6_phenol_resin: [],
      exp7_chemsketch: [],
      exp8_coal_proximate: [],
      exp9_electroplating: [],
      exp10_quantum_dots: [],
    },
  };
}

/** Exp 1: Equivalence volume for EDTA titration */
export function getExp1EquivalenceMl(state: SimulationState): number {
  const preset = SAMPLE_PRESETS[state.samplePresetIndex] ?? SAMPLE_PRESETS[0];
  if (state.exp1Part === 'standardization') {
    return 10.0; // 10 mL of 0.01 M ZnSO4 vs 0.01 M EDTA
  }
  return preset.hardnessPpm / 100; // V = Hardness * 10 / (0.01 * 100 * 1000)
}

export const EXP1_ENDPOINT_TOLERANCE_ML = 0.5;

export function isExp1EndpointReading(state: SimulationState): boolean {
  const volume = state.buretteVolumeAdded;
  const target = getExp1EquivalenceMl(state);
  return (
    state.sampleAdded &&
    state.bufferAdded &&
    state.indicatorAdded &&
    !state.stopcockOpen &&
    Number.isFinite(volume) &&
    volume > 0 &&
    Math.abs(volume - target) <= EXP1_ENDPOINT_TOLERANCE_ML
  );
}

export function calculateExp1Hardness(observations: ObservationRow[], presetIndex: number): {
  validStandardizationRows: ObservationRow[];
  validSampleRows: ObservationRow[];
  meanStandardizationMl: number | null;
  edtaMolarity: number | null;
  meanSampleMl: number | null;
  hardnessPpm: number | null;
} {
  const samplePreset = SAMPLE_PRESETS[presetIndex] ?? SAMPLE_PRESETS[0];
  const isValidVolume = (row: ObservationRow, target: number) => {
    const volume = Number(row.values.volume);
    return Number.isFinite(volume) && volume > 0 && Math.abs(volume - target) <= EXP1_ENDPOINT_TOLERANCE_ML;
  };
  const validStandardizationRows = observations.filter(
    (row) => row.values.part === 'standardization' && isValidVolume(row, 10),
  );
  const validSampleRows = observations.filter(
    (row) =>
      row.values.part === 'sample' &&
      isValidVolume(row, samplePreset.hardnessPpm / 100),
  );
  const mean = (rows: ObservationRow[]) =>
    rows.reduce((total, row) => total + Number(row.values.volume), 0) / rows.length;
  const meanStandardizationMl =
    validStandardizationRows.length > 0 ? mean(validStandardizationRows) : null;
  const edtaMolarity =
    meanStandardizationMl !== null ? (0.01 * 10) / meanStandardizationMl : null;
  const meanSampleMl = validSampleRows.length > 0 ? mean(validSampleRows) : null;
  const hardnessPpm =
    edtaMolarity !== null && meanSampleMl !== null
      ? (meanSampleMl * edtaMolarity * 100 * 1000) / 10
      : null;

  return {
    validStandardizationRows,
    validSampleRows,
    meanStandardizationMl,
    edtaMolarity,
    meanSampleMl,
    hardnessPpm,
  };
}

/** Exp 2: P and M equivalence volumes (mL) */
export function getExp2Endpoints(state: SimulationState): { v1: number; v2: number } {
  const preset = SAMPLE_PRESETS[state.samplePresetIndex] ?? SAMPLE_PRESETS[0];
  return { v1: preset.alkP, v2: preset.alkM };
}

/** Exp 3: Exact aqueous strong-acid/strong-base pH solver */
export function computeExp3Ph(volumeNaohMl: number, presetIndex = 0): number {
  const preset = SAMPLE_PRESETS[presetIndex] ?? SAMPLE_PRESETS[0];
  const vAcid = 30.0; // mL
  const cAcid = preset.hclNormality; // N
  const cBase = 0.30; // N NaOH
  const vTotal = vAcid + Math.max(0, volumeNaohMl);

  const molesH = cAcid * vAcid;
  const molesOH = cBase * Math.max(0, volumeNaohMl);
  const delta = (molesH - molesOH) / vTotal; // >0 acidic, <0 basic
  const Kw = 1e-14;

  // Exact quadratic solution: [H+]^2 - delta*[H+] - Kw = 0
  const disc = Math.sqrt(delta * delta + 4 * Kw);
  const hPlus = delta >= 0 ? (delta + disc) / 2 : (2 * Kw) / (-delta + disc);
  return THREE.MathUtils.clamp(-Math.log10(Math.max(hPlus, 1e-14)), 0.5, 13.5);
}

/** Exp 4: Molar absorptivity epsilon(lambda) for [Cu(NH3)4]2+ */
export function getCuAmmoniaEpsilon(wavelengthNm: number): number {
  // Gaussian d-d absorption band centered at 620 nm (sigma ~ 78 nm), peak epsilon ~ 11.4 L/(mol cm)
  // Plus small UV-blue charge-transfer tail below 440 nm
  const peak = 11.4 * Math.exp(-0.5 * Math.pow((wavelengthNm - 620) / 78, 2));
  const uvTail = 2.6 * Math.exp(-0.5 * Math.pow((wavelengthNm - 395) / 26, 2));
  return peak + uvTail;
}

export function computeColorimeterReadings(state: SimulationState): {
  absorbance: number;
  transmittance: number;
  molarity: number;
} {
  if (!state.cuvetteInserted) {
    return { absorbance: 0, transmittance: 100, molarity: 0 };
  }
  const preset = SAMPLE_PRESETS[state.samplePresetIndex] ?? SAMPLE_PRESETS[0];
  const flask = COLORIMETER_FLASKS[state.selectedFlaskIndex] ?? COLORIMETER_FLASKS[0];
  const c = flask.molarity < 0 ? preset.unknownCuMolarity : flask.molarity;
  const eps = getCuAmmoniaEpsilon(state.selectedFilterNm);
  const b = 1.0; // 1 cm cuvette
  const rawAbs = eps * b * c;
  // Account for calibration knobs (if uncalibrated, small baseline offset)
  const offset = state.transmittanceCalibrated ? 0 : 0.045;
  const absorbance = THREE.MathUtils.clamp(rawAbs + offset, 0, 2.0);
  const transmittance = THREE.MathUtils.clamp(Math.pow(10, -absorbance) * 100, 0.5, 100);
  return { absorbance, transmittance, molarity: c };
}

/** Exp 5: Conductometric titration of HCl + CH3COOH vs 0.1 N NaOH */
export function computeExp5Conductance(volumeNaohMl: number, presetIndex = 0): number {
  const preset = SAMPLE_PRESETS[presetIndex] ?? SAMPLE_PRESETS[0];
  const v1 = preset.condV1; // First break: HCl neutralized
  const v2 = preset.condV2; // Second break: CH3COOH neutralized
  const v0 = 30.0;
  const v = Math.max(0, volumeNaohMl);

  // Calibrated ionic conductance model matching PCCOER Conductometer scale (mS)
  // Initial conductance ~1.47 mS, drops linearly to ~0.56 mS at V1, rises gently to ~0.96 mS at V2, then climbs steeply
  const dilution = v0 / (v0 + v * 0.35);
  const gMin = 0.56;
  const g0 = 1.47;
  const gV2 = 0.96;

  if (v <= v1) {
    const t = v / Math.max(0.01, v1);
    return (g0 + (gMin - g0) * t) * (1 - 0.02 * t);
  } else if (v <= v2) {
    const t = (v - v1) / Math.max(0.01, v2 - v1);
    return gMin + (gV2 - gMin) * t;
  } else {
    const excess = v - v2;
    return (gV2 + excess * 0.078) * (0.98 + 0.02 * dilution);
  }
}

/** Exp 2: Aqueous pH during carbonate/hydroxide alkalinity titration */
export function computeExp2Ph(volumeHclMl: number, presetIndex = 0): number {
  const preset = SAMPLE_PRESETS[presetIndex] ?? SAMPLE_PRESETS[0];
  const v1 = preset.alkP;
  const v2 = preset.alkM;
  const v = Math.max(0, volumeHclMl);

  if (v1 <= 0.05) {
    // Pure bicarbonate sample (initial pH ~8.1, drops to 4.3 at V2)
    if (v < v2) {
      return 8.1 - 3.8 * Math.pow(v / Math.max(0.1, v2), 1.4);
    }
    return Math.max(2.2, 4.3 - 0.9 * (v - v2));
  }
  if (v < v1) {
    return 11.4 - 3.1 * Math.pow(v / v1, 2.2);
  }
  if (v < v2) {
    return 8.3 - 4.0 * Math.pow((v - v1) / Math.max(0.1, v2 - v1), 1.3);
  }
  return Math.max(2.0, 4.3 - 0.95 * (v - v2));
}

/**
 * Computes physical liquid RGBA/Color and opacity for the reaction vessel
 * based on active experiment and chemical state.
 */
const _c1 = new THREE.Color();
const _c2 = new THREE.Color();
const _cOut = new THREE.Color();

export function getVesselLiquidAppearance(state: SimulationState): {
  color: THREE.Color;
  attenuationColor: THREE.Color;
  opacity: number;
  fillFraction: number; // 0 to 1
  precipitateProgress: number; // 0 to 1 (Bakelite / QDs)
} {
  const id = state.experimentId;

  if (id === 'exp1_hardness') {
    const sampleMl = state.flaskSampleVolumeMl > 0.05 ? state.flaskSampleVolumeMl * 2.4 : state.sampleAdded ? 24 : 0;
    const baseMl = sampleMl + (state.bufferAdded ? 8 : 0) + state.buretteVolumeAdded;
    if (baseMl <= 0.1) {
      _cOut.set('#d8edf8');
      return { color: _cOut, attenuationColor: _cOut, opacity: 0.0, fillFraction: 0.0, precipitateProgress: 0 };
    }
    const fillFraction = THREE.MathUtils.clamp(baseMl / 95, 0.05, 0.78);
    if (!state.indicatorAdded) {
      _cOut.set('#d8edf8');
      return { color: _cOut, attenuationColor: _cOut, opacity: 0.38, fillFraction, precipitateProgress: 0 };
    }
    const eq = getExp1EquivalenceMl(state);
    // Sharp sigmoidal transition at eq +/- 0.35 mL: Wine Red (#be123c) -> Violet (#7e22ce) -> Sky Blue (#0284c7)
    const s = 1 / (1 + Math.exp(-(state.buretteVolumeAdded - eq) / 0.14));
    _c1.set('#be123c'); // Vivid ruby wine-red [Ca-EBT]
    _c2.set('#0284c7'); // Crisp sky-blue free EBT
    if (s > 0.15 && s < 0.85) {
      const mid = 1 - Math.abs(s - 0.5) * 2;
      _cOut.copy(_c1).lerp(_c2, s).lerp(_c1.set('#7e22ce'), mid * 0.5);
    } else {
      _cOut.copy(_c1).lerp(_c2, s);
    }
    return {
      color: _cOut.clone(),
      attenuationColor: _cOut.clone(),
      opacity: 0.86,
      fillFraction,
      precipitateProgress: 0,
    };
  }

  if (id === 'exp2_alkalinity') {
    const sampleMl = state.flaskSampleVolumeMl > 0.05 ? state.flaskSampleVolumeMl * 2.8 : state.sampleAdded ? 28 : 0;
    const baseMl = sampleMl + state.buretteVolumeAdded;
    if (baseMl <= 0.1) {
      _cOut.set('#d8edf8');
      return { color: _cOut, attenuationColor: _cOut, opacity: 0.0, fillFraction: 0.0, precipitateProgress: 0 };
    }
    const fillFraction = THREE.MathUtils.clamp(baseMl / 95, 0.06, 0.78);
    const ph = computeExp2Ph(state.buretteVolumeAdded, state.samplePresetIndex);

    if (!state.indicatorAdded && !state.secondIndicatorAdded) {
      _cOut.set('#d8edf8');
      return { color: _cOut, attenuationColor: _cOut, opacity: 0.34, fillFraction, precipitateProgress: 0 };
    }

    if (state.secondIndicatorAdded) {
      // Methyl orange: Amber-Yellow (pH >= 4.5) -> Red-Orange (pH <= 3.7)
      const t = THREE.MathUtils.clamp((4.5 - ph) / 0.9, 0, 1);
      _c1.set('#f59e0b');
      _c2.set('#dc2626');
      _cOut.copy(_c1).lerp(_c2, t);
      return {
        color: _cOut.clone(),
        attenuationColor: _cOut.clone(),
        opacity: 0.82,
        fillFraction,
        precipitateProgress: 0,
      };
    }

    // Phenolphthalein: Magenta-Pink (pH > 8.4) -> Colorless (pH <= 8.2)
    const pinkness = THREE.MathUtils.clamp((ph - 8.2) / 1.4, 0, 1);
    _c1.set('#dceef8');
    _c2.set('#ec4899');
    _cOut.copy(_c1).lerp(_c2, pinkness);
    return {
      color: _cOut.clone(),
      attenuationColor: _cOut.clone(),
      opacity: 0.34 + pinkness * 0.48,
      fillFraction,
      precipitateProgress: 0,
    };
  }

  if (id === 'exp3_ph_titration' || id === 'exp5_conductometry') {
    const fillFraction = THREE.MathUtils.clamp((35 + state.buretteVolumeAdded) / 90, 0.38, 0.82);
    _cOut.set('#d8edf8');
    return {
      color: _cOut,
      attenuationColor: _cOut,
      opacity: 0.36,
      fillFraction,
      precipitateProgress: 0,
    };
  }

  if (id === 'exp6_phenol_resin') {
    const volFrac =
      (state.aceticAdded ? 0.24 : 0) +
      (state.formalinAdded ? 0.16 : 0) +
      (state.hclCatalystAdded ? 0.08 : 0);
    if (volFrac <= 0.01) {
      _cOut.set('#f4ebe1');
      return { color: _cOut, attenuationColor: _cOut, opacity: 0.0, fillFraction: 0.0, precipitateProgress: 0 };
    }
    const progress = THREE.MathUtils.clamp(state.reactionTimeSec / 300, 0, 1);
    _c1.set('#f4ebe1'); // Phenol + glacial acetic + formalin clear amber
    _c2.set('#e05d87'); // Pink Phenol-Formaldehyde Bakelite resin
    _cOut.copy(_c1).lerp(_c2, Math.pow(progress, 0.75));
    return {
      color: _cOut.clone(),
      attenuationColor: _cOut.clone(),
      opacity: 0.42 + progress * 0.48,
      fillFraction: THREE.MathUtils.clamp(volFrac, 0.15, 0.56),
      precipitateProgress: progress,
    };
  }

  if (id === 'exp9_electroplating') {
    if (state.platingMetal === 'copper') {
      _cOut.set('#0284c7'); // CuSO4 aqueous sky-azure blue
      return { color: _cOut, attenuationColor: _cOut, opacity: 0.7, fillFraction: 0.68, precipitateProgress: 0 };
    }
    _cOut.set('#dbeafe'); // ZnSO4 clear aqueous
    return { color: _cOut, attenuationColor: _cOut, opacity: 0.36, fillFraction: 0.68, precipitateProgress: 0 };
  }

  if (id === 'exp10_quantum_dots') {
    const volFrac = (state.tePrecursorAdded ? 0.28 : 0) + (state.cdPrecursorAdded ? 0.26 : 0);
    if (volFrac <= 0.01) {
      _cOut.set('#d8edf8');
      return { color: _cOut, attenuationColor: _cOut, opacity: 0.0, fillFraction: 0.0, precipitateProgress: 0 };
    }
    const t = THREE.MathUtils.clamp(state.qdReactionTimeMin / 30, 0, 1);
    if (state.qdUvLampOn && state.cdPrecursorAdded) {
      if (t < 0.5) {
        _c1.set('#22c55e');
        _c2.set('#eab308');
        _cOut.copy(_c1).lerp(_c2, t * 2);
      } else {
        _c1.set('#eab308');
        _c2.set('#ef4444');
        _cOut.copy(_c1).lerp(_c2, (t - 0.5) * 2);
      }
      return { color: _cOut.clone(), attenuationColor: _cOut.clone(), opacity: 0.88, fillFraction: volFrac, precipitateProgress: t };
    }
    _c1.set(state.cdPrecursorAdded ? '#52525b' : '#cbd5e1');
    _c2.set('#7f1d1d');
    _cOut.copy(_c1).lerp(_c2, state.cdPrecursorAdded ? t : 0);
    return { color: _cOut.clone(), attenuationColor: _cOut.clone(), opacity: state.cdPrecursorAdded ? 0.76 : 0.45, fillFraction: volFrac, precipitateProgress: t };
  }

  _cOut.set('#e2f1f8');
  return { color: _cOut, attenuationColor: _cOut, opacity: 0.35, fillFraction: 0.5, precipitateProgress: 0 };
}

/** Exp 9: Faraday's Law Electroplating Mass Calculation */
export function computeElectroplatingStats(state: SimulationState): {
  currentA: number;
  depositedMassG: number;
  thicknessUm: number;
} {
  // Effective cell resistance ~ 14 Ohm for 150 mL CuSO4 / ZnSO4 with 9V battery
  const effectiveR = state.platingMetal === 'copper' ? 13.5 : 15.2;
  const currentA = state.platingPowerOn ? THREE.MathUtils.clamp(state.platingVoltageV / effectiveR, 0, 1.5) : 0;
  const tSec = state.platingTimeMin * 60;
  const M = state.platingMetal === 'copper' ? 63.546 : 65.38;
  const n = 2;
  const F = 96485;
  const efficiency = 0.92;
  const avgCurrent = state.platingVoltageV / effectiveR;
  const depositedMassG = (avgCurrent * tSec * M * efficiency) / (n * F);
  const density = state.platingMetal === 'copper' ? 8.96 : 7.14; // g/cm3
  const areaCm2 = 12.0; // submerged cathode area (both sides)
  const thicknessUm = (depositedMassG / (density * areaCm2)) * 10000;
  return { currentA, depositedMassG, thicknessUm };
}

/** Exp 10: Quantum Dots Brus Equation size & emission wavelength */
export function computeQuantumDotOpticalProps(reactionTimeMin: number): {
  diameterNm: number;
  bandGapEv: number;
  emissionNm: number;
} {
  const t = THREE.MathUtils.clamp(reactionTimeMin / 30, 0, 1);
  // Ostwald ripening diameter grows from 2.1 nm to 4.4 nm
  const diameterNm = 2.1 + t * 2.3;
  // Simplified Brus confinement shift for CdTe (bulk 1.44 eV)
  const rNm = diameterNm / 2;
  const bandGapEv = 1.44 + 1.05 / (rNm * rNm);
  const emissionNm = THREE.MathUtils.clamp(1240 / bandGapEv, 515, 655);
  return { diameterNm, bandGapEv, emissionNm };
}

/**
 * True once the student has captured the required data set for the current
 * practical, i.e. the bench report is ready to file. Used to surface the
 * full-screen completion overlay.
 */
export function isExperimentCaptureComplete(state: SimulationState): boolean {
  const rows = state.observations[state.experimentId] ?? [];
  switch (state.experimentId) {
    case 'exp1_hardness':
      return rows.length >= 2;
    case 'exp2_alkalinity':
      return rows.length >= 2;
    case 'exp3_ph_titration':
      return rows.length >= 6;
    case 'exp4_colorimetry':
      return rows.length >= 6;
    case 'exp5_conductometry':
      return rows.length >= 8;
    case 'exp6_phenol_resin':
      return state.resinYieldGrams >= 1.0;
    case 'exp7_chemsketch':
      // No numeric capture for this practical — the student files it manually.
      return false;
    case 'exp8_coal_proximate':
      return state.coalStage === 'complete' || state.coalMassW5 !== null;
    case 'exp9_electroplating':
      // Full plating run finished, and the plated cathode has been lifted to
      // inspect the deposit or placed on the analytical balance to weigh it.
      return state.platingTimeMin >= 60 && (state.cathodeLifted || state.cathodeOnScale);
    case 'exp10_quantum_dots':
      return state.qdStep === 'uv_inspect';
    default:
      return false;
  }
}
