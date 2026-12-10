export type ExperimentId =
  | 'exp1_hardness'
  | 'exp2_alkalinity'
  | 'exp3_ph_titration'
  | 'exp4_colorimetry'
  | 'exp5_conductometry'
  | 'exp6_phenol_resin'
  | 'exp7_chemsketch'
  | 'exp8_coal_proximate'
  | 'exp9_electroplating'
  | 'exp10_quantum_dots';

export type ConsoleTab = 'controls' | 'observations' | 'theory';

export interface CameraPreset {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface ExperimentMeta {
  id: ExperimentId;
  number: string;
  shortTitle: string;
  title: string;
  aim: string;
  apparatus: string[];
  chemicals: string[];
  theorySummary: string;
  equations: string[];
  procedureSteps: string[];
  cameraPresets: CameraPreset[];
  /** Primary YouTube animation/demo video ID shown on the Manual Video tab. */
  videoId?: string;
  videoTitle?: string;
  /** Optional secondary lab/software demonstration video ID. */
  altVideoId?: string;
  altVideoTitle?: string;
}

export interface ObservationRow {
  id: string;
  values: Record<string, string | number>;
}

export type MoleculeKey = 'bisphenol_a' | 'polycarbonate' | 'edta' | 'phbv';

export interface SimulationState {
  experimentId: ExperimentId;

  // Common titration / burette state (Exp 1, 2, 3, 5)
  sampleAdded: boolean; // Poured/pipetted sample into conical flask / beaker
  flaskStation: 'stirrer' | 'burner' | 'balance' | 'bench';
  sourceBeakerStation: 'prep_pad' | 'burner' | 'balance' | 'bench';
  sourceBeakerVolumeMl: number; // Remaining volume in stock beaker (0..50 mL)
  pipetteLocation: 'stand' | 'beaker' | 'flask' | 'bench';
  pipetteVolumeMl: number; // Currently held volume inside 3D volumetric pipette (0..10 or 25 mL)
  flaskSampleVolumeMl: number; // Exact mL transferred into conical flask
  flaskWarmedC: number; // Temperature of active vessel (°C, rises on burner)
  buretteVolumeAdded: number; // mL (0 to 50)
  stopcockOpen: boolean;
  stopcockAngle: number; // 0 (closed) to 1 (full stream)
  stirrerRpm: number; // 0 to 800
  indicatorAdded: boolean; // EBT or Phenolphthalein
  secondIndicatorAdded: boolean; // Methyl Orange (Exp 2)
  bufferAdded: boolean; // pH 10 NH4Cl-NH4OH buffer (Exp 1)
  exp1Part: 'standardization' | 'sample'; // Exp 1 Part I vs Part II
  samplePresetIndex: number; // Allows switching unknown/preset water or acid samples

  // Exp 3 & 5 instrument state
  electrodeImmersed: boolean;
  phCalibrated: boolean;
  displayedPh: number;
  displayedConductance: number; // mS

  // Exp 4 Colorimetry state
  selectedFilterNm: number; // 400, 420, 480, 500, 520, 540, 620, 680
  selectedFlaskIndex: number; // 0=blank, 1..6=0.07..0.01M, 7=unknown
  cuvetteInserted: boolean;
  cuvetteLidOpen: boolean;
  zeroAdjusted: boolean;
  transmittanceCalibrated: boolean;
  measuredAbsorbance: number;
  measuredTransmittance: number;

  // Exp 6 Phenol-Formaldehyde Resin state
  aceticAdded: boolean;
  formalinAdded: boolean;
  hclCatalystAdded: boolean;
  manualStirCount: number;
  reactionTimeSec: number; // 0 to 300s simulated
  reactionRunning: boolean;
  reactionTempC: number;
  resinYieldGrams: number;

  // Exp 7 ChemSketch 3D Molecule state
  selectedMolecule: MoleculeKey;
  showBondLabels: boolean;
  molecularRepresentation: 'ball_stick' | 'space_fill';

  // Exp 8 Coal Proximate Analysis state
  coalSampleAdded: boolean; // 1.0000 g coal scooped into empty crucible
  coalStage: 'initial' | 'oven_110' | 'furnace_920' | 'furnace_750' | 'complete';
  furnaceDoorOpen: boolean;
  crucibleLocation: 'balance' | 'oven' | 'furnace' | 'desiccator';
  crucibleLidOn: boolean;
  coalHeatingActive: boolean;
  coalElapsedMin: number;
  chamberTempC: number;
  crucibleCurrentMassG: number; // W1..W5 live mass
  coalMassW1: number; // Empty crucible ~24.50 g
  coalMassW2: number; // Crucible + 1.00 g coal = 25.50 g
  coalMassW3: number | null; // After 110C
  coalMassW4: number | null; // After 920C
  coalMassW5: number | null; // After 750C

  // Exp 9 Electroplating state
  platingMetal: 'copper' | 'zinc';
  cathodeOnScale: boolean; // Lifted from bath onto analytical scale to weigh Δm
  cathodeLifted: boolean; // Held up out of the bath in hand to inspect the deposited layer
  platingVoltageV: number; // 0 to 12 V (default 9V per manual)
  platingPowerOn: boolean;
  platingTimeMin: number; // 0 to 60 min simulated
  initialCathodeMassG: number;
  currentCathodeMassG: number;
  platingCurrentA: number;

  // Exp 10 Quantum Dots (CdTe) state
  tePrecursorAdded: boolean;
  cdPrecursorAdded: boolean;
  hornImmersed: boolean;
  centrifugeTubeLoaded: boolean;
  qdStep: 'idle' | 'sonicating_te' | 'mixing_precursors' | 'centrifuging' | 'uv_inspect';
  qdReactionTimeMin: number; // 0 to 30 min
  qdUltrasonicPowerW: number; // 100 to 400 W
  qdCentrifugeRpm: number; // 0 to 5000 rpm
  qdUvLampOn: boolean;
  qdParticleDiameterNm: number;
  qdEmissionNm: number;

  // Recorded user observations
  observations: Record<ExperimentId, ObservationRow[]>;
}

export interface InteractiveHitInfo {
  targetId: string;
  label: string;
  hint: string;
  dragMode?: 'pour' | 'place' | 'rotate' | 'slide' | 'stir' | 'pipette' | 'inspect' | 'toggle';
}

export interface ActiveDragInfo {
  label: string;
  instruction: string;
  readyDropLabel?: string;
  volumeBadge?: string;
}

export type LabAction =
  | { type: 'trigger'; targetId: string }
  | { type: 'set_stopcock_angle'; angle: number; open: boolean }
  | { type: 'set_stirrer_rpm'; rpm: number }
  | { type: 'set_filter_nm'; nm: number }
  | { type: 'set_voltage'; voltage: number }
  | { type: 'set_electrode_immersed'; immersed: boolean }
  | { type: 'set_horn_immersed'; immersed: boolean }
  | { type: 'stir_stroke'; amount: number }
  | { type: 'place_crucible'; location: 'balance' | 'furnace' | 'desiccator' }
  | { type: 'set_crucible_lid'; on: boolean }
  | { type: 'place_cathode'; onScale: boolean }
  | { type: 'set_cathode_lifted'; lifted: boolean }
  | { type: 'set_cuvette_inserted'; inserted: boolean }
  | { type: 'place_flask_station'; station: 'stirrer' | 'burner' | 'balance' | 'bench' }
  | { type: 'place_source_beaker_station'; station: 'prep_pad' | 'burner' | 'balance' | 'bench' }
  | { type: 'dock_pipette'; location: 'stand' | 'beaker' | 'flask' | 'bench' }
  | { type: 'pipette_draw'; volumeMl: number }
  | { type: 'pipette_dispense'; volumeMl: number; deltaDispensedMl: number };
