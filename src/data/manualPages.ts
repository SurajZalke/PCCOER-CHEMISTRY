import { ExperimentId } from '../types/lab';

export const LAB_MANUAL_PDF_URL = '/assets/aistudio/Engg._Chemistry_Lab_Manual_2026_-_27__1__05a247a0.pdf';

export interface ManualReactionBlock {
  label: string;
  equation: string;
}

export interface ManualProcedureSection {
  heading: string;
  steps: string[];
}

export interface ManualObservationTableSpec {
  title: string;
  subtitle?: string;
  columns: string[];
  sampleRows: string[][];
}

export interface ManualCalculationBlock {
  title: string;
  formulaLines: string[];
}

export interface ExperimentManualPageData {
  experimentId: ExperimentId;
  experimentNumber: string;
  title: string;
  pdfStartPage: number;
  pdfEndPage: number;
  pageLabel: string;
  courseOutcome: string;
  aim: string;
  chemicals: string[];
  apparatus: string[];
  safetyPrecautions?: string[];
  theoryParagraphs: string[];
  reactions: ManualReactionBlock[];
  procedureSections: ManualProcedureSection[];
  observationTables: ManualObservationTableSpec[];
  calculations: ManualCalculationBlock[];
  resultTemplate: string;
  applications: string[];
}

export const MANUAL_FRONT_MATTER = {
  institute: "PCET's Pimpri Chinchwad College of Engineering & Research, Ravet, Pune – 412101",
  department: 'Applied Sciences & Humanities Department',
  subject: 'Engineering Chemistry Laboratory',
  academicYear: '2026 – 27',
  semesters: 'Semesters I / II',
  vision:
    'To be a globally recognized Institute of technological education and research for the holistic development of aspirants, through excellence in education, innovation and collaborations to fulfil the expectations of all stakeholders.',
  mission: [
    'To design and deliver state-of-art knowhow through experiential learning based on changing needs of industry and society worldwide, to ensure the employability and employment of each aspirant.',
    'To enhance the collaborative partnership between Industry and Institute at national and international levels for commercializing and transferring the latest technological know-how towards societal, ethical and economic development.',
    'To achieve and sustain institute position as one of the topmost recognized and ranked institutes in technical and technological education.',
  ],
  indexNote:
    'All ten laboratory experiments in this 2026–27 Applied Sciences & Humanities manual map directly to the interactive 3D workbench modules, analytical observation sheets, and digital calculation verifiers.',
};

export const MANUAL_EXPERIMENT_PAGES: Record<ExperimentId, ExperimentManualPageData> = {
  exp1_hardness: {
    experimentId: 'exp1_hardness',
    experimentNumber: 'EXPERIMENT No. 1',
    title: 'Determination of Total Hardness of Water by EDTA Method',
    pdfStartPage: 6,
    pdfEndPage: 10,
    pageLabel: 'pp. 6–10',
    courseOutcome: 'Analyze water quality parameters using complexometric titration.',
    aim: 'To determine the total hardness of a given water sample using standard EDTA solution.',
    chemicals: [
      '0.01 M Standard ZnSO4 solution',
      'Disodium salt of EDTA (~0.01 M) in burette',
      'Ammoniacal Buffer solution (pH = 10)',
      'Eriochrome Black-T (EBT) indicator',
      'Hard water sample',
    ],
    apparatus: ['50 mL Burette & Stand', '10 mL Volumetric Pipette', '250 mL Conical Flask', 'Beakers & Funnel'],
    safetyPrecautions: [
      'Maintain alkaline pH 10 using ammoniacal buffer before adding EBT indicator so the M–EBT complex forms cleanly.',
      'Perform titration slowly near the equivalence point as EDTA–metal chelation takes 1–2 seconds.',
    ],
    theoryParagraphs: [
      'Water becomes hard due to the presence of dissolved Ca2+ and Mg2+ salts. Total hardness is determined by complexometric titration using the disodium salt of Ethylene Diamine Tetra Acetic Acid (EDTA), which forms stable 1:1 colorless metal–EDTA chelates.',
      'Efficiency of complex formation with EDTA is favorable in basic solutions (pH 10). When Eriochrome Black-T (EBT) indicator is added to hard water in alkaline medium, it forms a wine-red unstable complex with Ca2+ and Mg2+ ions. As EDTA is added from the burette, it extracts Ca2+ and Mg2+ ions from the metal–EBT complex to form a colorless stable Ca/Mg–EDTA chelate and liberates free EBT blue dye, giving a sharp wine-red to sky-blue endpoint.',
    ],
    reactions: [
      { label: 'Step 1 (Indicator Complex)', equation: 'M2+ + EBT (Blue)  →  [M–EBT] (Unstable Wine-Red Complex)' },
      { label: 'Step 2 (Free Ion Chelation)', equation: 'M2+ + H2Y2- (EDTA)  →  [M–Y]2- (Colorless Stable Complex) + 2H+' },
      { label: 'Step 3 (Endpoint Displacement)', equation: '[Ca/Mg–EBT] (Wine-Red) + EDTA  →  [Ca/Mg–EDTA] (Colorless) + EBT (Sky-Blue)' },
    ],
    procedureSections: [
      {
        heading: 'Part I — Standardization of EDTA Solution',
        steps: [
          'Rinse and fill the burette with the given EDTA solution up to the zero mark.',
          'Pipette out 10 mL of 0.01 M ZnSO4 solution into a clean conical flask and add 5 mL of buffer solution (pH 10).',
          'Add 3–4 drops of Eriochrome Black-T indicator (solution turns wine-red).',
          'Titrate against EDTA solution with constant swirling until the wine-red color changes sharply to sky blue. Record the reading and repeat for concordant readings to find EDTA molarity (M2).',
        ],
      },
      {
        heading: 'Part II — Estimation of Total Hardness in Water',
        steps: [
          'Pipette out 10 mL of the hard water sample into a clean conical flask.',
          'Add 5 mL of pH 10 buffer solution and 3–4 drops of Eriochrome Black-T indicator.',
          'Titrate against standardized EDTA solution until the wine-red color changes completely to sky blue.',
          'Repeat for concordant readings to obtain mean burette reading (V2) and calculate hardness in ppm CaCO3 equivalent.',
        ],
      },
    ],
    observationTables: [
      {
        title: 'Observation Table I — Standardization of EDTA vs 0.01 M ZnSO4',
        subtitle: 'Burette: EDTA · Flask: 10 mL 0.01 M ZnSO4 + 5 mL Buffer (pH 10) + EBT · Endpoint: Wine Red → Sky Blue',
        columns: ['Sr. No.', 'IBR (mL)', 'FBR (mL)', 'Diff (mL)', 'Mean (M.B.R.)'],
        sampleRows: [
          ['1', '0.0', '10.0', '10.0', '10.0 mL'],
          ['2', '0.0', '10.0', '10.0', '—'],
          ['3', '0.0', '10.0', '10.0', '—'],
        ],
      },
      {
        title: 'Observation Table II — Estimation of Total Hardness of Water Sample',
        subtitle: 'Burette: EDTA · Flask: 10 mL Water Sample + 5 mL Buffer (pH 10) + EBT · Endpoint: Wine Red → Sky Blue',
        columns: ['Sr. No.', 'IBR (mL)', 'FBR (mL)', 'Diff (mL)', 'Mean (V2 mL)'],
        sampleRows: [
          ['1', '0.0', 'V', 'V', 'V2 mL'],
          ['2', '0.0', 'V', 'V', '—'],
        ],
      },
    ],
    calculations: [
      {
        title: '1. Standardization of EDTA (M2)',
        formulaLines: [
          'M1 · V1 (ZnSO4) = M2 · V2 (EDTA)',
          '0.01 × 10 = M2 × M.B.R.',
          'M2 = (0.01 × 10) / M.B.R.  mol/L',
        ],
      },
      {
        title: '2. Total Hardness of Water Sample',
        formulaLines: [
          '1000 mL of 1 M EDTA = 100 g CaCO3 (1 mL 1 M EDTA = 100 mg CaCO3)',
          'Total Hardness = (V2 × M2 × 100 × 1000) / Vsample   ppm CaCO3 eq.',
        ],
      },
    ],
    resultTemplate: 'Total hardness of the water sample = _______ ppm CaCO3 equivalent.',
    applications: [
      'Monitoring boiler feed water to prevent scale formation and tube overheating.',
      'Evaluating municipal drinking water quality and sewage treatment plant effluents.',
    ],
  },

  exp2_alkalinity: {
    experimentId: 'exp2_alkalinity',
    experimentNumber: 'EXPERIMENT No. 2',
    title: 'Determination of Total Alkalinity of Water Sample',
    pdfStartPage: 11,
    pdfEndPage: 14,
    pageLabel: 'pp. 11–14',
    courseOutcome: 'Differentiate and quantify OH-, CO3^2-, and HCO3- ions in water.',
    aim: 'To determine the nature and total alkalinity (Phenolphthalein P and Methyl Orange M) of a water sample using standard N/50 HCl.',
    chemicals: ['Water sample', 'Standard N/50 (0.02 N) HCl in burette', 'Phenolphthalein indicator', 'Methyl Orange indicator'],
    apparatus: ['50 mL Burette & Clamp', '10 mL Pipette', '250 mL Conical Flask', '100 mL Measuring Cylinder'],
    safetyPrecautions: [
      'Perform both stages continuously in the same flask: record P first (pink to colorless), then add Methyl Orange to the exact same solution to measure total reading M.',
    ],
    theoryParagraphs: [
      'Alkalinity of water is mainly due to hydroxide (OH-), carbonate (CO3^2-), and bicarbonate (HCO3-) ions. Highly alkaline water can cause caustic embrittlement and sludge deposition in boiler tubes and pipelines.',
      'Because OH- and HCO3- cannot coexist stably together, a water sample contains one or a pair of compatible ions among OH-, CO3^2-, and HCO3-. Titration against N/50 HCl using Phenolphthalein (pH 8.3) neutralizes all OH- and half of CO3^2- (volume V1 = P). Adding Methyl Orange (pH 4.5) continues titration to neutralize the remaining half of CO3^2- and all HCO3- (total volume V2 = M).',
    ],
    reactions: [
      { label: 'Hydroxide Neutralization', equation: 'OH- + H+  →  H2O   (Completed before P endpoint)' },
      { label: 'Carbonate Stage 1 (P)', equation: 'CO3^2- + H+  →  HCO3-   (Completed at Phenolphthalein endpoint, P)' },
      { label: 'Carbonate Stage 2 & Bicarbonate (M)', equation: 'HCO3- + H+  →  H2CO3 (H2O + CO2)   (Completed at Methyl Orange endpoint, M)' },
    ],
    procedureSections: [
      {
        heading: 'Two-Stage Sequential Titration (Same Conical Flask)',
        steps: [
          'Rinse and fill the burette with standard N/50 (0.02 N) HCl solution.',
          'Pipette 10 mL of the water sample into a clean conical flask and add 2–3 drops of phenolphthalein indicator.',
          'Titrate slowly against N/50 HCl until the pink color just disappears to colorless. Record the phenolphthalein reading V1 (P).',
          'Without refilling the flask, add 2–3 drops of methyl orange indicator to the same solution (turns yellow).',
          'Continue titration against N/50 HCl until the color sharply changes from yellow to orange/red. Record the cumulative total burette reading V2 (M).',
        ],
      },
    ],
    observationTables: [
      {
        title: 'Observation Table I — Volume of N/50 HCl Required',
        subtitle: 'Burette: N/50 HCl · Flask: 10 mL Water Sample · Endpoints: Pink→Colorless (P), Yellow→Orange (M)',
        columns: ['Trial No.', 'Phenolphthalein [P] (V1 mL)', 'Methyl Orange [M] (Total V2 mL)'],
        sampleRows: [
          ['1', 'V1', 'V2'],
          ['2', 'V1', 'V2'],
          ['Mean', 'Mean V1', 'Mean V2'],
        ],
      },
      {
        title: 'Observation Table II — Ion Distribution Matrix (ppm CaCO3)',
        columns: ['Condition (P vs M)', 'OH- (ppm)', 'CO3^2- (ppm)', 'HCO3- (ppm)'],
        sampleRows: [
          ['P = 0 (V1 = 0)', '0', '0', 'M'],
          ['P = M (V1 = V2)', 'P', '0', '0'],
          ['P = 1/2 M (V1 = 1/2 V2)', '0', '2P', '0'],
          ['P > 1/2 M (V1 > 1/2 V2)', '2P - M', '2(M - P)', '0'],
          ['P < 1/2 M (V1 < 1/2 V2)', '0', '2P', 'M - 2P'],
        ],
      },
    ],
    calculations: [
      {
        title: 'Alkalinity in mg/L (ppm CaCO3 equivalent)',
        formulaLines: [
          '1000 mL of 1 N HCl = 50 g CaCO3',
          'Phenolphthalein Alkalinity P = (V1 × N_HCl × 50 × 1000) / Vsample  ppm',
          'Methyl Orange Alkalinity M = (V2 × N_HCl × 50 × 1000) / Vsample  ppm',
        ],
      },
    ],
    resultTemplate: 'OH- = _____ ppm · CO3^2- = _____ ppm · HCO3- = _____ ppm CaCO3 eq.',
    applications: [
      'Controlling boiler feed conditioning to prevent caustic embrittlement.',
      'Evaluating stream buffering capacity against acid rain and wastewater effluents.',
    ],
  },

  exp3_ph_titration: {
    experimentId: 'exp3_ph_titration',
    experimentNumber: 'EXPERIMENT No. 3',
    title: 'Determination of Strength of Strong Acid (HCl) Using pH Meter',
    pdfStartPage: 15,
    pdfEndPage: 18,
    pageLabel: 'pp. 15–18',
    courseOutcome: 'Determine unknown acid normality using potentiometric pH titration curves.',
    aim: 'To determine the strength (molarity and mg/L) of strong acid HCl by titrating against standard NaOH using a calibrated pH meter.',
    chemicals: ['Unknown strength HCl solution (30 mL in beaker)', 'Standard 0.1 N NaOH solution in burette', 'pH 4.0 and pH 7.0 calibration buffers'],
    apparatus: ['Digital pH Meter', 'Combined Glass pH Electrode', '50 mL Burette', '10 mL / 25 mL Pipette', '100 mL Beaker', 'Magnetic Stirrer / Glass Rod'],
    safetyPrecautions: [
      'Always calibrate the glass electrode with buffer solutions (pH 7.0 and pH 4.0) and rinse with distilled water before dipping into HCl.',
      'Ensure the glass bulb stays submerged below the liquid level and avoid striking the electrode tip with the stirrer.',
    ],
    theoryParagraphs: [
      'pH is defined as -log10[H+], ranging from 0 to 14 (pH < 7 acidic, pH = 7 neutral, pH > 7 basic). During titration of a strong acid (HCl) with a strong base (NaOH), OH- ions consume H+ ions to form NaCl and water.',
      'Initially, pH increases very gradually because [H+] remains substantial. Near the equivalence point, [H+] drops by orders of magnitude with a single drop of NaOH, producing a sharp vertical inflection jump from ~pH 3 to ~pH 10. Past the equivalence point, excess OH- flattens the curve. Plotting ΔpH/ΔV vs average volume locates the exact equivalence volume V1.',
    ],
    reactions: [
      { label: 'Neutralization Reaction', equation: 'HCl (aq) + NaOH (aq)  →  NaCl (aq) + H2O (l)' },
      { label: 'pH Definition', equation: 'pH = -log10[H+],   Endpoint V1 = Peak of ΔpH / ΔV' },
    ],
    procedureSections: [
      {
        heading: 'Potentiometric pH Titration Workflow',
        steps: [
          'Calibrate the digital pH meter using pH 7.0 and pH 4.0 standard buffers and wash the glass electrode with distilled water.',
          'Take 30 mL of the given HCl solution in a 100 mL beaker, dip the electrode completely, and record the initial pH at 0.0 mL NaOH.',
          'Add standard 0.1 N NaOH from the burette in 1 mL increments (use smaller 0.2–0.5 mL steps near the inflection point), stir thoroughly, and record pH after each addition.',
          'Continue adding NaOH well past the neutralization jump until the pH plateaus near 11.5–12.5.',
          'Plot pH vs Volume of NaOH added and locate equivalence volume V1 at the steepest vertical rise (or ΔpH/ΔV peak).',
        ],
      },
    ],
    observationTables: [
      {
        title: 'Observation Table — pH vs Volume of 0.1 N NaOH Added',
        subtitle: 'Beaker: 30 mL HCl · Burette: 0.1 N NaOH · Plot pH vs V and ΔpH/ΔV vs V',
        columns: ['Sr. No.', 'Volume of NaOH (mL)', 'Observed pH', 'ΔpH / ΔV'],
        sampleRows: [
          ['1', '0.0', '~1.0', '—'],
          ['2', '10.0', '~1.3', '0.03'],
          ['3', 'V1 (Equiv)', '~7.0', 'Maximum Peak'],
          ['4', '35.0', '~12.0', '0.05'],
        ],
      },
    ],
    calculations: [
      {
        title: 'A. Molarity of Given HCl',
        formulaLines: [
          'M1 · V1 (NaOH) = M2 · V2 (HCl)',
          'M2 = (M1 × V1) / V2   (where V1 is equivalence volume from graph, V2 = 30 mL)',
        ],
      },
      {
        title: 'B. Concentration in mg/L',
        formulaLines: [
          '1 mL of 1 N NaOH = 36.5 mg HCl',
          'Strength (mg/L) = (V1 / V2) × N_NaOH × 36.5 × 1000   mg/L',
        ],
      },
    ],
    resultTemplate: 'The strength of the given strong acid HCl = _______ M (_______ mg/L).',
    applications: [
      'Precise acid-base strength assay in colored or turbid industrial effluents where visual indicators fail.',
      'Automated titration quality control in pharmaceuticals and electroplating baths.',
    ],
  },

  exp4_colorimetry: {
    experimentId: 'exp4_colorimetry',
    experimentNumber: 'EXPERIMENT No. 4',
    title: 'Determination of λmax of CuSO4 and Verification of Beer–Lambert Law',
    pdfStartPage: 19,
    pdfEndPage: 24,
    pageLabel: 'pp. 19–24',
    courseOutcome: 'Apply Beer–Lambert Law spectrophotometry to quantify unknown concentrations.',
    aim: 'To determine the wavelength of maximum absorption (λmax) of copper-ammonia complex, verify Beer–Lambert law, and find the unknown CuSO4 concentration.',
    chemicals: ['0.01 M (stock) CuSO4 solution', 'Liquor Ammonia (NH3)', 'Distilled water'],
    apparatus: ['Digital Photoelectric Colorimeter', 'Matched Optical Glass Cuvettes', 'Seven 50 mL Volumetric Flasks', 'Burette / Graduated Pipette'],
    safetyPrecautions: [
      'Always handle cuvettes by frosted edges and wipe optical faces with tissue before inserting.',
      'Zero absorbance (100% Transmittance) using dilute ammonia blank at every wavelength filter change.',
    ],
    theoryParagraphs: [
      'Colorimetry measures the intensity of light absorbed by a colored solution at a characteristic wavelength. When CuSO4 reacts with excess liquor ammonia, it forms an intense deep-blue tetraamminecopper(II) complex: [Cu(NH3)4]2+.',
      'According to Beer–Lambert Law, absorbance A of monochromatic light passing through a homogeneous absorbing medium is directly proportional to both optical path length (b) and concentration (c): A = ε · b · c. Plotting absorbance at λmax (620 nm) against concentration yields a straight calibration line passing through the origin.',
    ],
    reactions: [
      { label: 'Complex Formation', equation: 'Cu2+ + 4 NH3  →  [Cu(NH3)4]2+  (Deep Blue Tetraammine Complex, λmax = 620 nm)' },
      { label: 'Beer–Lambert Law', equation: 'A = log10(I0 / I) = ε · b · c   (A ∝ c for constant b = 1 cm)' },
    ],
    procedureSections: [
      {
        heading: 'Part A — Preparation of Calibration Series & Unknown Flask',
        steps: [
          'Take seven 50 mL volumetric flasks. Add 35, 30, 25, 20, Unknown, 10, and 5 mL of CuSO4 stock into flasks 1–7 respectively.',
          'Add 12.5 mL of liquor NH3 to each flask to develop the deep-blue [Cu(NH3)4]2+ complex and dilute up to the 50 mL mark with distilled water.',
        ],
      },
      {
        heading: 'Part B — Determination of λmax',
        steps: [
          'Warm up the colorimeter for 10 min, insert the first optical filter (400 nm), and set 100% T (A = 0.000) using the dilute ammonia blank cuvette.',
          'Insert the middle concentration standard (Flask 3) and record absorbance. Repeat for all wavelength filters (400, 420, 480, 500, 520, 540, 620, 680 nm) and identify the filter giving maximum absorbance (λmax).',
        ],
      },
      {
        heading: 'Part C — Calibration Curve & Unknown Estimation',
        steps: [
          'Lock the filter at λmax (620 nm), re-zero with the blank, and measure absorbance A and %T for every known flask and the unknown flask.',
          'Plot Absorbance vs Concentration and interpolate the unknown concentration directly from the linear Beer–Lambert line.',
        ],
      },
    ],
    observationTables: [
      {
        title: 'Part A — Preparation of Cu(II)–Ammonia Standard Solutions (Total = 50 mL)',
        columns: ['Flask No.', 'CuSO4 Vol (mL)', 'Liq. NH3 (mL)', 'Total Vol (mL)', 'Conc. (M)'],
        sampleRows: [
          ['1', '35', '12.5', '50', '0.07'],
          ['2', '30', '12.5', '50', '0.06'],
          ['3', '25', '12.5', '50', '0.05'],
          ['4', '20', '12.5', '50', '0.04'],
          ['5', 'Unknown', '12.5', '50', 'Unknown'],
          ['6', '10', '12.5', '50', '0.02'],
          ['7', '5', '12.5', '50', '0.01'],
        ],
      },
      {
        title: 'Part B & C — Wavelength Selection (λmax) & Absorbance Readings',
        columns: ['Filter λ (nm)', '400', '420', '480', '500', '520', '540', '620 (λmax)', '680'],
        sampleRows: [['Absorbance (O.D)', '0.08', '0.06', '0.11', '0.18', '0.29', '0.41', 'Peak', '0.48']],
      },
    ],
    calculations: [
      {
        title: 'Graphical & Regression Concentration',
        formulaLines: [
          'Slope (m) = ΔA / ΔC = ε · b',
          'Unknown Concentration C_unknown = A_unknown / Slope   mol/L',
        ],
      },
    ],
    resultTemplate: 'λmax = 620 nm · Beer–Lambert law verified (linear A vs C) · Unknown Conc. = _______ M.',
    applications: [
      'Trace metal ion and dye assay in metallurgy, clinical diagnostics, and water treatment.',
    ],
  },

  exp5_conductometry: {
    experimentId: 'exp5_conductometry',
    experimentNumber: 'EXPERIMENT No. 5',
    title: 'Conductometric Titration of Mixture of Weak Acid & Strong Acid vs Strong Base',
    pdfStartPage: 25,
    pdfEndPage: 28,
    pageLabel: 'pp. 25–28',
    courseOutcome: 'Separate dual acid neutralization breaks using ionic conductance curves.',
    aim: 'To determine the amounts of strong acid (HCl) and weak acid (CH3COOH) present in a mixture by titrating against 0.1 N NaOH conductometrically.',
    chemicals: ['0.1 N HCl solution (15 mL)', '0.1 N CH3COOH solution (15 mL)', 'Standard 0.1 N NaOH solution in burette', 'Distilled water'],
    apparatus: ['Digital Conductometer', 'Dip-Type Platinum Conductivity Cell', '50 mL Micro-Burette', 'Pipette & 100 mL Beaker'],
    safetyPrecautions: [
      'Ensure both platinized electrodes of the conductivity cell stay fully immersed throughout stirring.',
      'Add titrant in small 1 mL portions so dilution effects remain minimal and the two intersection breaks are crisp.',
    ],
    theoryParagraphs: [
      'When a mixture of strong acid (HCl) and weak acid (CH3COOH) is titrated against strong base (NaOH), the strong acid is completely neutralized first because it is fully dissociated and suppresses ionization of CH3COOH by the common-ion effect.',
      'During neutralization of HCl, fast-moving H+ ions (λ° = 350 S·cm²/mol) are replaced by slower Na+ ions (λ° = 50 S·cm²/mol), causing a sharp drop in conductance up to the first break V1. Between V1 and V2, weakly ionized CH3COOH is neutralized to strongly ionized CH3COONa, causing a gentle rise in conductance until break V2. Beyond V2, excess fast OH- ions (λ° = 198 S·cm²/mol) cause conductance to rise steeply.',
    ],
    reactions: [
      { label: 'Break 1 (V1 mL · Strong Acid)', equation: 'HCl + NaOH  →  NaCl + H2O   (Sharp Conductance Drop)' },
      { label: 'Break 2 (V2 - V1 mL · Weak Acid)', equation: 'CH3COOH + NaOH  →  CH3COONa + H2O   (Gradual Conductance Rise)' },
      { label: 'Post-V2 Excess Base', equation: 'Excess Na+ + OH-  →  Steep Linear Rise in Conductance' },
    ],
    procedureSections: [
      {
        heading: 'Dual-Break Conductometric Titration',
        steps: [
          'Rinse the conductivity cell with distilled water and calibrate the conductometer.',
          'Take 15 mL of 0.1 N HCl and 15 mL of 0.1 N CH3COOH in a clean beaker, immerse the conductivity cell, and measure the initial conductance.',
          'Add 0.1 N NaOH from the burette in 1 mL steps, stir well, and record conductance after each addition.',
          'Continue adding NaOH past the initial minimum (V1) and second inflection (V2) into the steep rising region.',
          'Plot Conductance vs Volume of NaOH added and extrapolate the three linear branches to read V1 and V2 accurately.',
        ],
      },
    ],
    observationTables: [
      {
        title: 'Observation Table — Conductance vs Volume of 0.1 N NaOH',
        subtitle: 'Beaker: 15 mL HCl + 15 mL CH3COOH · Burette: 0.1 N NaOH',
        columns: ['Sr. No.', 'Volume of NaOH (mL)', 'Conductance (mS/cm)', 'Region'],
        sampleRows: [
          ['1', '0', 'High', 'Initial H+ + Cl-'],
          ['2', 'V1', 'Minimum Break 1', 'HCl Neutralized'],
          ['3', 'V2', 'Inflection Break 2', 'CH3COOH Neutralized'],
          ['4', 'V > V2', 'Steep Rise', 'Excess OH-'],
        ],
      },
    ],
    calculations: [
      {
        title: '1. Quantity of Strong Acid (HCl)',
        formulaLines: [
          '1 mL of 1 N NaOH = 36.5 mg HCl',
          'HCl (mg/L) = (V1 / V_HCl) × N_NaOH × 36.5 × 1000',
        ],
      },
      {
        title: '2. Quantity of Weak Acid (CH3COOH)',
        formulaLines: [
          'Volume for CH3COOH = (V2 - V1) mL · 1 mL of 1 N NaOH = 60 mg CH3COOH',
          'CH3COOH (mg/L) = ((V2 - V1) / V_CH3COOH) × N_NaOH × 60 × 1000',
        ],
      },
    ],
    resultTemplate: '1) Quantity of HCl = _____ mg/L · 2) Quantity of CH3COOH = _____ mg/L.',
    applications: [
      'Simultaneous acid mixture analysis in chemical manufacturing, food vinegar testing, and effluent neutralization.',
    ],
  },

  exp6_phenol_resin: {
    experimentId: 'exp6_phenol_resin',
    experimentNumber: 'EXPERIMENT No. 6',
    title: 'Preparation of Phenol–Formaldehyde Resin (Novolac / Bakelite)',
    pdfStartPage: 29,
    pdfEndPage: 32,
    pageLabel: 'pp. 29–32',
    courseOutcome: 'Synthesize a step-growth thermosetting condensation polymer safely.',
    aim: 'To prepare phenol–formaldehyde resin by acid-catalyzed condensation polymerization and determine its dry yield.',
    chemicals: ['Glacial acetic acid (5 mL)', '40% Formaldehyde solution (2.5 mL)', 'Phenol crystals (2 g)', 'Concentrated HCl catalyst (fume hood)'],
    apparatus: ['100 mL Beaker', 'Glass Stirring Rod', '10 mL Measuring Cylinder', 'Protective Cloth Wrap', 'Analytical Balance'],
    safetyPrecautions: [
      'The condensation reaction after adding concentrated HCl is exothermic and vigorous — add HCl dropwise inside a fume hood with a cloth wrapped around the beaker.',
      'Avoid skin contact with phenol or formaldehyde; wear lab coat, gloves, and eye protection.',
    ],
    theoryParagraphs: [
      'A monomer is a low-molecular-weight molecule with at least bifunctionality that links to form macromolecules (polymers). Step-growth or condensation polymerization involves elimination of small molecules like H2O or NH3.',
      'Thermoplastics soften reversibly on heating (linear/branched chains), whereas thermosetting polymers like Bakelite (phenol–formaldehyde resin) cure into rigid three-dimensional cross-linked networks that do not soften on reheating. Below glass transition temperature (Tg) polymers are glassy and brittle; above Tg they become softer.',
    ],
    reactions: [
      { label: 'Step 1 (Methylolation)', equation: 'C6H5OH + CH2O  —(HCl)→  o-/p-Hydroxymethylphenol' },
      { label: 'Step 2 (Condensation)', equation: 'n C6H5OH + n CH2O  —(CH3COOH / HCl)→  -[C6H3(OH)–CH2]-n  +  n H2O' },
    ],
    procedureSections: [
      {
        heading: 'Condensation Synthesis Workflow',
        steps: [
          'Measure 5 mL of glacial acetic acid and 2.5 mL of 40% formaldehyde solution into a dry 100 mL beaker.',
          'Add 2 g of phenol into the mixture and stir thoroughly with a glass rod until completely dissolved.',
          'Wrap a cloth securely around the beaker in the fume hood and slowly pass dry HCl gas (or add 2–3 mL Conc. HCl cautiously).',
          'Stir continuously for ~5 minutes as the exothermic reaction sets into a pink solid mass of phenol–formaldehyde resin.',
          'Wash the solid product thoroughly with distilled water, dry, and weigh the final yield.',
        ],
      },
    ],
    observationTables: [
      {
        title: 'Synthesis Record — Phenol–Formaldehyde Condensation',
        columns: ['Reagent / Metric', 'Measured Value', 'Role'],
        sampleRows: [
          ['Glacial Acetic Acid', '5.0 mL', 'Solvent / Reaction Medium'],
          ['40% Formaldehyde (HCHO)', '2.5 mL', 'Cross-linking / Methylene Monomer'],
          ['Phenol (C6H5OH)', '2.0 g', 'Phenolic Monomer'],
          ['Conc. HCl', 'Catalytic (few mL)', 'Acid Condensation Catalyst'],
        ],
      },
    ],
    calculations: [
      {
        title: 'Dry Resin Mass & Visual Check',
        formulaLines: ['Mass of Dry Pink Resin = W(resin + filter) - W(filter)   g'],
      },
    ],
    resultTemplate: 'A pink-colored thermosetting phenol–formaldehyde resin of _______ g is formed.',
    applications: [
      'Electrical switches, plug sockets, wire insulation, and non-conducting radio/appliance housings.',
      'Automotive brake pads, clutch facings, and heat-resistant industrial laminates.',
    ],
  },

  exp7_chemsketch: {
    experimentId: 'exp7_chemsketch',
    experimentNumber: 'EXPERIMENT No. 7',
    title: 'To Study ChemSketch / ChemDraw Molecular Modeling Software',
    pdfStartPage: 33,
    pdfEndPage: 36,
    pageLabel: 'pp. 33–36',
    courseOutcome: 'Sketch and inspect 2D/3D engineering polymers and nanomaterials digitally.',
    aim: 'To study ACD/ChemSketch chemical drawing software and construct standard polymer, nanomaterial, and chelating molecular structures.',
    chemicals: ['Digital Molecular Templates (No wet reagents)'],
    apparatus: ['64-bit Computer Workstation', 'ACD/ChemSketch Freeware / Open-Source Chemistry Editor'],
    safetyPrecautions: [
      'Verify valency, bond angles, and SMILES/IUPAC naming consistency after Clean Structure / 3D Optimization.',
    ],
    theoryParagraphs: [
      'ChemSketch and ChemDraw are specialized chemical drawing and molecular visualization packages used to generate publication-grade chemical structures, stereochemistry, reaction schemes, and 3D molecular conformations.',
      'In the PCCOER 2026–27 manual, students install ACD/ChemSketch Freeware (Step I: visit acdlabs.com; Step II: download ChemSketch Freeware; Step III: run Setup.exe; Step IV: open ChemSketch) and draw six prescribed engineering molecules covering polycarbonate precursors, biodegradable PHBV, carbon nanotubes, EDTA, and vegetable oil triglycerides.',
    ],
    reactions: [
      { label: 'Polycarbonate Polymerization', equation: 'Bisphenol-A + Phosgene / Diphenyl Carbonate  →  Polycarbonate + HCl' },
      { label: 'Structure Tasks', equation: 'Q.1: Bisphenol-A, Polycarbonate  |  Q.2: Biopol (PHBV), CNT, EDTA, Triacylglycerol' },
    ],
    procedureSections: [
      {
        heading: 'Software Setup & Molecular Drawing Assignment',
        steps: [
          'Download and install ACD/ChemSketch Freeware on a 64-bit Windows system (or launch the integrated 3D Molecular Studio in this virtual lab).',
          'Q.1: Draw the 2D and 3D-optimized structures of (1) Bisphenol-A and (2) Polycarbonate repeat unit.',
          'Q.2: Draw and inspect (1) Biopol (PHBV biodegradable copolymer), (2) Single-Walled Carbon Nanotube (CNT), (3) EDTA hexadentate chelator, and (4) Triacylglycerol (vegetable oil).',
          'Use Clean Structure / 3D Optimization to inspect bond lengths, functional groups, and export diagrams into reports.',
        ],
      },
    ],
    observationTables: [
      {
        title: 'Prescribed Manual Molecules (Q.1 & Q.2)',
        columns: ['Question', 'Molecule / Material', 'Key Functional Class'],
        sampleRows: [
          ['Q.1 (1)', 'Bisphenol-A', 'Aromatic Diol Monomer'],
          ['Q.1 (2)', 'Polycarbonate', 'Engineering Thermoplastic Polyester'],
          ['Q.2 (1)', 'Biopol (PHBV)', 'Biodegradable Microbial Polyester'],
          ['Q.2 (2)', 'Carbon Nanotube (CNT)', 'sp2 Graphitic Nanostructure'],
          ['Q.2 (3)', 'EDTA', 'Hexadentate Chelating Ligand'],
          ['Q.2 (4)', 'Triacylglycerol', 'Triglyceride Ester (Vegetable Oil)'],
        ],
      },
    ],
    calculations: [
      {
        title: 'Molecular Verification',
        formulaLines: ['Verify IUPAC formula, molecular weight, and valence satisfaction across Q.1 (1–2) & Q.2 (1–4).'],
      },
    ],
    resultTemplate: 'All six prescribed chemical structures (Q.1 & Q.2) were drawn, 3D-optimized, and verified.',
    applications: [
      'Drafting reaction schemes, polymer repeat units, and spectroscopic figures for engineering reports and patents.',
    ],
  },

  exp8_coal_proximate: {
    experimentId: 'exp8_coal_proximate',
    experimentNumber: 'EXPERIMENT No. 8',
    title: 'Proximate Analysis of Coal',
    pdfStartPage: 37,
    pdfEndPage: 41,
    pageLabel: 'pp. 37–41',
    courseOutcome: 'Evaluate fuel grade via gravimetric moisture, volatile matter, ash, and fixed carbon percentages.',
    aim: 'To determine the percentage of moisture, volatile matter, ash, and fixed carbon in a powdered coal sample.',
    chemicals: ['Air-dried powdered coal sample (~1 g)'],
    apparatus: ['Analytical Balance (0.1 mg)', 'Electric Drying Oven (110 °C)', 'Muffle Furnace (920 °C & 750 °C)', 'Desiccator', 'Silica Crucible with Lid', 'Long-Legged Tongs'],
    safetyPrecautions: [
      'Always handle hot silica crucibles with long-legged metal tongs and cool inside a desiccator before weighing so atmospheric moisture is not reabsorbed.',
      'Keep the crucible lid ON during Part B (920 °C for exactly 7 min) to drive off volatile gases without burning fixed carbon.',
    ],
    theoryParagraphs: [
      'Coal quality, rank, and industrial price depend on its moisture, volatile matter, ash, and fixed carbon content. It is called "proximate" analysis because measured fractions depend strictly on standardized heating temperature, duration, and crucible geometry.',
      'Lower moisture, lower volatile matter, and lower ash yield higher calorific value and cleaner combustion, whereas higher percentage of fixed carbon signifies superior thermal grade.',
    ],
    reactions: [
      { label: 'Moisture Loss (110 °C)', equation: 'Coal (wet)  —(100–110 °C, 1 h)→  Dry Coal + H2O(g)↑' },
      { label: 'Volatile Matter (920 °C)', equation: 'Dry Coal  —(920 °C, 7 min, Covered)→  Coke + (H2, CO, CH4, CO2, N2)↑' },
      { label: 'Ash Ignition (750 °C)', equation: 'Coke  +  O2  —(750 °C, 30 min, Open)→  Non-combustible Ash (SiO2, Al2O3, Fe2O3) + CO2↑' },
    ],
    procedureSections: [
      {
        heading: 'Part A — Moisture Content (100–110 °C)',
        steps: [
          'Weigh a clean empty silica crucible (W1), add ~1 g powdered coal, and record total weight (W2). Coal mass w = W2 - W1.',
          'Heat uncovered in an electric oven at 100–110 °C for 1 hour. Cool in a desiccator and weigh to constant mass (W3).',
        ],
      },
      {
        heading: 'Part B — Volatile Matter (920 °C)',
        steps: [
          'Cover the crucible containing moisture-free coal with its lid and place in a muffle furnace at 920 °C for exactly 7 minutes.',
          'Remove with tongs, cool in a desiccator, and weigh (W4).',
        ],
      },
      {
        heading: 'Part C — Ash Content & Fixed Carbon (750 °C)',
        steps: [
          'Ignite the residual sample in the uncovered crucible inside the muffle furnace at 750 °C for 30 minutes until carbon burns off completely.',
          'Cool in a desiccator and record final crucible + ash weight (W5).',
        ],
      },
    ],
    observationTables: [
      {
        title: 'Observation Table — Gravimetric Mass Measurements',
        columns: ['Sr. No.', 'Description', 'Symbol', 'Unit'],
        sampleRows: [
          ['1', 'Empty silica crucible', 'W1', 'g'],
          ['2', 'Crucible + coal before heating', 'W2', 'g'],
          ['3', 'Initial coal mass', 'w = W2 - W1', 'g'],
          ['4', 'After oven heating at 110 °C (1 h)', 'W3', 'g'],
          ['5', 'After muffle furnace at 920 °C (7 min, lid on)', 'W4', 'g'],
          ['6', 'After open ignition at 750 °C (30 min)', 'W5', 'g'],
        ],
      },
    ],
    calculations: [
      {
        title: 'Proximate Percentages',
        formulaLines: [
          '% Moisture = ((W2 - W3) / w) × 100',
          '% Volatile Matter = ((W3 - W4) / w) × 100',
          '% Ash = ((W5 - W1) / w) × 100',
          '% Fixed Carbon = 100 - (% Moisture + % Volatile Matter + % Ash)',
        ],
      },
    ],
    resultTemplate: '% Moisture = ____ · % V.M. = ____ · % Ash = ____ · % Fixed Carbon = ____.',
    applications: [
      'Grading thermal power station coal and estimating boiler furnace sizing and ash handling cost.',
    ],
  },

  exp9_electroplating: {
    experimentId: 'exp9_electroplating',
    experimentNumber: 'EXPERIMENT No. 9',
    title: 'Electroplating of Copper & Zinc on Iron Plate and Mass Determination',
    pdfStartPage: 42,
    pdfEndPage: 45,
    pageLabel: 'pp. 42–45',
    courseOutcome: 'Apply Faraday’s laws of electrolysis to coat corrosion-resistant metal layers.',
    aim: 'To coat Copper / Zinc onto an Iron plate (or coin) by electroplating and determine the mass of deposited metal.',
    chemicals: ['Copper sulphate (CuSO4) or Zinc sulphate (ZnSO4) electrolyte (150 mL)', 'Mild salt/vinegar cleaning solution', 'Distilled water'],
    apparatus: ['Iron plate / coin cathode', 'Cu / Zn anode plate', '9 V DC Power Supply / Battery', '18-gauge Cu wire & alligator clips', '250 mL Beaker', 'Precision Analytical Balance'],
    safetyPrecautions: [
      'Wear gloves and safety goggles throughout handling of metal salt electrolytes and DC leads.',
      'Connect the Iron article to the NEGATIVE terminal (cathode) and the coating metal strip to the POSITIVE terminal (anode).',
    ],
    theoryParagraphs: [
      'Electroplating deposits a thin adherent layer of a noble or corrosion-protective coating metal onto a base metal via electrolysis. The object to be plated is cleaned thoroughly and made the cathode (negative terminal), while the coating metal acts as the anode (positive terminal).',
      'Under applied DC voltage, metal cations (Cu2+ or Zn2+) in the electrolyte migrate to the cathode, gain electrons, and reduce to solid metal atoms on the surface. Simultaneously, anode atoms oxidize into solution to replenish electrolyte concentration.',
    ],
    reactions: [
      { label: 'At Cathode (Reduction)', equation: 'Cu2+ + 2e-  →  Cu(s)   |   Zn2+ + 2e-  →  Zn(s)' },
      { label: 'At Anode (Oxidation)', equation: 'M(s)  →  M2+ + 2e-   (Faraday Mass: m = (I · t · M) / (n · F))' },
    ],
    procedureSections: [
      {
        heading: 'Electrolytic Deposition & Gravimetric Weighing',
        steps: [
          'Clean the iron plate / coin using mild acid-salt cleaning solution, rinse with water, dry completely, and weigh initial dry mass (m_initial).',
          'Pour 150 mL of CuSO4 or ZnSO4 electrolyte solution into a 250 mL beaker.',
          'Clip the Iron plate to the black negative lead (cathode) and the Cu/Zn strip to the red positive lead (anode), suspending both inside the electrolyte without touching.',
          'Switch on the 9 V DC supply and run electrolysis for 30–60 minutes.',
          'Lift out the plated cathode carefully, dry without disturbing the coating, and weigh final mass (m_final) on the analytical scale.',
        ],
      },
    ],
    observationTables: [
      {
        title: 'Observation Table — Gravimetric Coating Mass',
        columns: ['Measurement Parameter', 'Value'],
        sampleRows: [
          ['Initial dry mass of Iron plate (m_i)', '_____ g'],
          ['Final dry mass after plating (m_f)', '_____ g'],
          ['Mass of deposited metal (Δm = m_f - m_i)', '_____ g'],
        ],
      },
    ],
    calculations: [
      {
        title: 'Deposited Mass & Faraday Relation',
        formulaLines: [
          'Observed Deposit Δm = m_final - m_initial  (g)',
          'Faraday Theoretical Mass = (I × t × Atomic Mass) / (2 × 96500)  (g)',
        ],
      },
    ],
    resultTemplate: 'Mass of Cu / Zn coated on the Iron plate = _______ g.',
    applications: [
      'Corrosion protection (galvanizing steel with zinc), decorative chrome/copper finishes, and electroforming.',
    ],
  },

  exp10_quantum_dots: {
    experimentId: 'exp10_quantum_dots',
    experimentNumber: 'EXPERIMENT No. 10',
    title: 'Colloidal Synthesis of II–VI Semiconductor Quantum Dots (CdTe)',
    pdfStartPage: 46,
    pdfEndPage: 49,
    pageLabel: 'pp. 46–49',
    courseOutcome: 'Synthesize size-tunable semiconductor nanocrystals via ultrasonic colloidal chemistry.',
    aim: 'To synthesize CdTe II–VI semiconductor quantum dot nanoparticles by high-intensity ultrasonic colloidal precipitation.',
    chemicals: [
      'Tellurium powder (0.077 g ≈ 0.6 mmol) in 27 mL of 5 M NaOH',
      'CdSO4·8/3H2O (0.154 g) in 10 mL of 0.05 M EDTA (cationic precursor)',
      'Distilled water & Absolute ethanol (washing)',
    ],
    apparatus: ['Ultrasonic Probe Sonicator', 'High-Speed Centrifuge (5000 rpm)', 'Beakers & Glass Rod', 'UV Fluorescence Inspection Chamber'],
    safetyPrecautions: [
      'Handle cadmium salts inside a ventilated fume hood and dispose of heavy-metal washings in designated chemical waste containers.',
      'Wear ear protection and eye shields when operating the high-intensity ultrasonic probe.',
    ],
    theoryParagraphs: [
      'CdTe is a direct-band-gap II–VI semiconductor whose bulk band gap (1.44 eV) is ideally matched for solar photovoltaic absorption (>29% theoretical single-junction efficiency). When synthesized at the nanoscale (2–6 nm diameter), quantum confinement widens the effective band gap Eg(R) as particle radius shrinks.',
      'Consequently, smaller CdTe quantum dots emit shorter-wavelength green/yellow fluorescence under UV illumination while larger dots shift toward orange and deep red fluorescence.',
    ],
    reactions: [
      { label: 'Precursor Reduction & Mixing', equation: 'Te + NaOH (Ultrasonic) + [Cd–EDTA]2-  →  CdTe Quantum Dots (Colloidal Precipitate)' },
      { label: 'Quantum Confinement', equation: 'Eg(nano) = Eg(bulk) + (h² / 8 R²) · (1/me* + 1/mh*) - 1.8 e² / (4πε0εrR)' },
    ],
    procedureSections: [
      {
        heading: 'Sonochemical Synthesis & Centrifugation',
        steps: [
          'Take 0.077 g (0.6 mmol) of Tellurium in 27 mL of 5 M NaOH and dissolve completely using an ultrasonic probe for 1 hour.',
          'Prepare the cationic precursor separately by dissolving 0.154 g CdSO4·8/3H2O in 10 mL of 0.05 M EDTA.',
          'Mix both precursor solutions and irradiate with high-intensity ultrasound for 30 minutes.',
          'Centrifuge the precipitated colloid at 5000 rpm for 5 minutes; wash twice with distilled water and once with absolute ethanol.',
          'Inspect fluorescence under UV light and record the dried gray CdTe yield.',
        ],
      },
    ],
    observationTables: [
      {
        title: 'Synthesis & Optical Inspection Parameters',
        columns: ['Stage / Parameter', 'Specification'],
        sampleRows: [
          ['Anionic Tellurium Precursor', '0.077 g Te in 27 mL 5 M NaOH (1 h ultrasound)'],
          ['Cationic Cadmium Precursor', '0.154 g CdSO4·8/3H2O in 10 mL 0.05 M EDTA'],
          ['Reaction & Separation', '30 min ultrasonic irradiation · Centrifuge 5000 rpm (5 min)'],
          ['Product Appearance', 'Dark gray CdTe nanoparticles · Size-tunable UV fluorescence'],
        ],
      },
    ],
    calculations: [
      {
        title: 'Band Gap & Emission Shift',
        formulaLines: [
          'Emission Peak λ (nm) ≈ 1240 / Band Gap Eg (eV)',
          'Longer growth / larger nanocrystal diameter → narrower Eg → red-shifted emission.',
        ],
      },
    ],
    resultTemplate: 'A gray-colored _______ g precipitate of CdTe semiconductor quantum dots is formed.',
    applications: [
      'Thin-film CdTe solar cells, infrared optics, photodetectors, and electro-optic modulators.',
    ],
  },
};

export function getManualExperimentPage(id: ExperimentId): ExperimentManualPageData {
  return MANUAL_EXPERIMENT_PAGES[id];
}
