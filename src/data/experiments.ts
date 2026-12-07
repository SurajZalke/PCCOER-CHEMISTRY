import { ExperimentId, ExperimentMeta } from '../types/lab';

export const EXPERIMENTS: ExperimentMeta[] = [
  {
    id: 'exp1_hardness',
    number: 'Exp. 01',
    shortTitle: 'Water Hardness (EDTA)',
    title: 'Determination of Total Hardness of Water by EDTA Method',
    aim: 'To standardize the given EDTA solution against standard 0.01 M ZnSO₄ and determine total hardness of a water sample in ppm CaCO₃ equivalent.',
    apparatus: [
      '50 mL Borosilicate Burette on Retort Stand',
      '10 mL Volumetric Pipette',
      '250 mL Erlenmeyer Conical Flask',
      'Magnetic Stirrer Plate',
      'Buffer & EBT Indicator Dropper Bottles',
    ],
    chemicals: [
      '0.01 M Standard ZnSO₄ Solution',
      'Disodium EDTA Titrant (~0.01 M)',
      'NH₄Cl–NH₄OH Buffer (pH 10)',
      'Eriochrome Black-T (EBT) Indicator',
      'Hard Water Sample',
    ],
    theorySummary:
      'In alkaline medium (pH 10), Ca²⁺ and Mg²⁺ ions form an unstable wine-red complex with Eriochrome Black-T (EBT). When titrated with disodium EDTA, EDTA chelates the metal ions to form a stable, colorless M–EDTA complex, releasing free EBT indicator which turns the solution sky blue at the endpoint.',
    equations: [
      'Ca²⁺ + EBT  →  [Ca–EBT] (Wine Red unstable complex)',
      '[Ca–EBT] + EDTA  →  [Ca–EDTA] (Colorless) + EBT (Sky Blue)',
      'M₁V₁ (ZnSO₄) = M₂V₂ (EDTA)  ⇒  M₂ = (0.01 × 10) / V_std',
      'Total Hardness = (V_sample × M₂ × 100 × 1000) / V_water  [ppm CaCO₃]',
    ],
    procedureSteps: [
      'Part I (Standardization): Take 10 mL of 0.01 M ZnSO₄ in the conical flask, add 5 mL pH 10 buffer and 3–4 drops of EBT indicator.',
      'Open the burette stopcock (click stopcock or use controls) to titrate with EDTA until wine-red turns sky blue. Record reading.',
      'Switch to Part II (Hard Water Sample), add pH 10 buffer + EBT indicator, and titrate 10 mL hard water sample to sky-blue endpoint.',
    ],
    cameraPresets: [
      { id: 'overview', label: 'Bench Overview', position: [3.6, 2.85, 5.75], target: [0.05, 1.78, 0] },
      { id: 'meniscus', label: 'Burette Meniscus', position: [1.3, 2.9, 2.15], target: [0.2, 2.75, 0.05] },
      { id: 'flask', label: 'Conical Flask', position: [1.6, 1.45, 2.3], target: [0.2, 0.78, 0] },
      { id: 'stopcock', label: 'Stopcock Valve', position: [1.45, 2.0, 1.85], target: [0.2, 1.65, 0.05] },
    ],
    videoId: 'ljNNZvxOw0g',
  },
  {
    id: 'exp2_alkalinity',
    number: 'Exp. 02',
    shortTitle: 'Water Alkalinity',
    title: 'Determination of Alkalinity of Water Sample',
    aim: 'To determine Phenolphthalein (P) and Methyl Orange (M) alkalinity of a water sample against N/50 (0.02 N) HCl and quantify OH⁻, CO₃²⁻, and HCO₃⁻.',
    apparatus: [
      '50 mL Borosilicate Burette on Stand',
      '10 mL Pipette & 250 mL Conical Flask',
      '100 mL Measuring Cylinder',
      'Magnetic Stirrer',
      'Phenolphthalein & Methyl Orange Droppers',
    ],
    chemicals: [
      'N/50 (0.02 N) Standard HCl',
      'Alkaline Water Sample (10 mL)',
      'Phenolphthalein Indicator',
      'Methyl Orange Indicator',
    ],
    theorySummary:
      'Water alkalinity arises from OH⁻, CO₃²⁻, and HCO₃⁻ ions. Titration to the phenolphthalein endpoint [P] (pH 8.3, pink to colorless) neutralizes all OH⁻ and half of CO₃²⁻. Continuing with methyl orange [M] (pH 4.3, yellow to reddish-orange) neutralizes the remaining carbonate and all bicarbonate.',
    equations: [
      'OH⁻ + H⁺ → H₂O  ;  CO₃²⁻ + H⁺ → HCO₃⁻  (Phenolphthalein endpoint V₁)',
      'HCO₃⁻ + H⁺ → H₂CO₃  (Methyl Orange cumulative endpoint V₂)',
      'P = (V₁ × 0.02 × 50 × 1000) / V_sample  [ppm CaCO₃]',
      'M = (V₂ × 0.02 × 50 × 1000) / V_sample  [ppm CaCO₃]',
    ],
    procedureSteps: [
      'Add 2–3 drops of Phenolphthalein indicator to 10 mL water sample (turns pink).',
      'Titrate with 0.02 N HCl until pink just disappears. Record Phenolphthalein reading V₁ [P].',
      'Add 2–3 drops of Methyl Orange to the same colorless solution (turns yellow), then continue titrating until yellow turns orange-red. Record cumulative V₂ [M].',
    ],
    cameraPresets: [
      { id: 'overview', label: 'Bench Overview', position: [3.6, 2.85, 5.75], target: [0.05, 1.78, 0] },
      { id: 'flask', label: 'Titration Flask', position: [1.6, 1.45, 2.3], target: [0.2, 0.78, 0] },
      { id: 'meniscus', label: 'Burette Scale', position: [1.3, 2.9, 2.15], target: [0.2, 2.75, 0.05] },
    ],
    videoId: 'ajYJvUray9w',
  },
  {
    id: 'exp3_ph_titration',
    number: 'Exp. 03',
    shortTitle: 'pH-Metric Titration',
    title: 'Determination of Strength of Strong Acid HCl using pH Meter',
    aim: 'To determine the unknown strength and molarity of a strong acid (HCl) by titrating against standard NaOH using a calibrated digital pH meter.',
    apparatus: [
      'Digital Benchtop pH Meter (0.01 pH)',
      'Combined Glass pH Electrode & BNC Cable',
      '50 mL Burette & Retort Stand',
      '100 mL Borosilicate Beaker',
      'Magnetic Stirrer with PTFE Stir Bar',
    ],
    chemicals: [
      '30 mL Unknown HCl Solution (~0.09 N)',
      'Standard 0.30 N NaOH Titrant',
      'pH 4.00 / 7.00 Calibration Buffers',
      'Distilled Water',
    ],
    theorySummary:
      'As NaOH is added to HCl, H⁺ ions are neutralized to form NaCl and H₂O, causing pH to rise gradually at first. Near the equivalence point, [H⁺] drops by orders of magnitude, producing a steep sigmoidal jump in pH whose inflection point (maximum ΔpH/ΔV) locates the exact equivalence volume V₁.',
    equations: [
      'HCl(aq) + NaOH(aq) → NaCl(aq) + H₂O(l)',
      'pH = −log₁₀[H⁺]  ;  M₁V₁ (NaOH) = M₂V₂ (HCl)',
      'Strength (mg/L) = (V_eq / V_HCl) × N_NaOH × 36.5 × 1000',
    ],
    procedureSteps: [
      'Calibrate the digital pH meter (click Calibrate or instrument panel) and start magnetic stirring.',
      'Record initial pH of 30 mL HCl at 0.0 mL NaOH.',
      'Add 0.3 N NaOH in 1.0 mL increments (0.2 mL near pH 3–10) and record pH after each addition to plot the sigmoidal curve and ΔpH/ΔV peak.',
    ],
    cameraPresets: [
      { id: 'overview', label: 'Bench Overview', position: [3.85, 2.85, 5.85], target: [0.35, 1.7, 0] },
      { id: 'meter', label: 'pH Meter Display', position: [2.15, 1.65, 2.15], target: [1.65, 0.6, -0.15] },
      { id: 'electrode', label: 'Electrode & Beaker', position: [1.45, 1.45, 2.15], target: [0.0, 0.85, 0] },
    ],
    videoId: 'LNG9rhmBu8E',
  },
  {
    id: 'exp4_colorimetry',
    number: 'Exp. 04',
    shortTitle: 'Colorimetry (CuSO₄)',
    title: 'Determination of λ_max of CuSO₄ & Verification of Beer-Lambert Law',
    aim: 'To determine the wavelength of maximum absorption (λ_max) of [Cu(NH₃)₄]²⁺ complex, verify Beer-Lambert’s Law, and find the unknown concentration.',
    apparatus: [
      'Digital Photoelectric Colorimeter',
      'Optical Glass Cuvette (1 cm path length)',
      '8-Filter Optical Wheel (400–680 nm)',
      '7-Tube Rack with Standard & Unknown Cu(NH₃)₄²⁺',
    ],
    chemicals: [
      '0.01 M – 0.07 M CuSO₄ Standards in NH₃',
      'Liquor Ammonia (NH₃) Complexing Agent',
      'Distilled Water + NH₃ Blank',
      'Unknown CuSO₄ Sample',
    ],
    theorySummary:
      'Adding excess NH₃ to aqueous CuSO₄ produces the deep royal-blue tetraamminecopper(II) complex [Cu(NH₃)₄]²⁺. By Beer-Lambert’s Law (A = εbc), monochromatic absorbance A is directly proportional to molar concentration c at fixed path length b = 1 cm and optimal wavelength λ_max.',
    equations: [
      'Cu²⁺ + 4 NH₃ → [Cu(NH₃)₄]²⁺ (Deep Blue Complex)',
      'A = log₁₀(P₀ / P) = ε · b · c   ;   %T = 10⁻ᴬ × 100',
      'C_unknown = A_unknown / (ε · b)  (from calibration slope)',
    ],
    procedureSteps: [
      'Insert the Blank cuvette (Flask 0), set wavelength filter, calibrate Set Zero & 100% T.',
      'Select Flask 4 (0.04 M) and scan across filters (400–680 nm) to record Absorbance vs Wavelength and identify λ_max.',
      'Fix the filter at λ_max, measure Absorbance for all standard flasks (0.01–0.07 M) and the Unknown flask to solve unknown molarity.',
    ],
    cameraPresets: [
      { id: 'overview', label: 'Colorimeter Bench', position: [3.2, 2.7, 4.6], target: [0.1, 0.9, 0] },
      { id: 'instrument', label: 'Optics & Readout', position: [1.0, 2.1, 2.8], target: [-0.7, 0.85, 0] },
      { id: 'rack', label: 'Standard Flask Rack', position: [2.5, 1.8, 2.6], target: [1.5, 0.75, 0] },
    ],
    videoId: 'lViHEozJJaE',
  },
  {
    id: 'exp5_conductometry',
    number: 'Exp. 05',
    shortTitle: 'Conductometry',
    title: 'Conductometric Titration of Strong & Weak Acid Mixture vs NaOH',
    aim: 'To titrate a mixture of strong acid (HCl) and weak acid (CH₃COOH) against 0.1 N NaOH using a Conductometer and find individual acid quantities.',
    apparatus: [
      'Digital Conductometer (mS readout)',
      'Dip-Type Platinum-Black Conductivity Cell',
      '50 mL Micro-Burette on Retort Stand',
      '100 mL Beaker & Magnetic Stirrer',
    ],
    chemicals: [
      '15 mL 0.1 N HCl + 15 mL 0.1 N CH₃COOH',
      '0.10 N Standard NaOH Titrant',
      'Distilled Water',
    ],
    theorySummary:
      'Fast-moving H⁺ ions (λ° = 349.8) are initially replaced by slower Na⁺ ions (λ° = 50.1), causing conductance to drop sharply up to V₁ (HCl neutralized). Next, weak CH₃COOH is neutralized to well-ionized CH₃COONa, causing a gentle rise to V₂. Excess OH⁻ (λ° = 198) causes a steep climb past V₂.',
    equations: [
      'V₁ mL of NaOH = HCl neutralized',
      '(V₂ − V₁) mL of NaOH = CH₃COOH neutralized',
      'HCl (mg/L) = (V₁ / V_mix) × N × 36.5 × 1000',
      'CH₃COOH (mg/L) = ((V₂ − V₁) / V_mix) × N × 60 × 1000',
    ],
    procedureSteps: [
      'Immerse the platinum conductivity cell in 30 mL acid mixture (15 mL HCl + 15 mL CH₃COOH) and record initial conductance at 0 mL NaOH.',
      'Add 0.1 N NaOH in 1.0 mL increments while stirring and record conductance from 0 to 26 mL.',
      'Identify the two intersection breaks V₁ (minimum) and V₂ (slope inflection) on the Conductance vs Volume plot.',
    ],
    cameraPresets: [
      { id: 'overview', label: 'Bench Overview', position: [3.85, 2.85, 5.85], target: [0.35, 1.7, 0] },
      { id: 'cell', label: 'Conductivity Cell', position: [1.45, 1.45, 2.15], target: [0.0, 0.85, 0] },
      { id: 'meter', label: 'Conductometer LCD', position: [2.15, 1.65, 2.15], target: [1.65, 0.6, -0.15] },
    ],
    videoId: 'APIw3Avb9lw',
  },
  {
    id: 'exp6_phenol_resin',
    number: 'Exp. 06',
    shortTitle: 'Bakelite Synthesis',
    title: 'Preparation of Phenol-Formaldehyde Resin (Bakelite)',
    aim: 'To synthesize thermosetting Phenol-Formaldehyde resin by acid-catalyzed condensation polymerization and determine the dry polymer yield.',
    apparatus: [
      '100 mL Borosilicate Reaction Beaker',
      'Glass Stirring Rod',
      '10 mL Measuring Cylinder',
      'Thermometer Probe & Ice/Fume Bath Tray',
    ],
    chemicals: [
      '5 mL Glacial Acetic Acid',
      '2.5 mL 40% Formaldehyde Solution',
      '2.0 g Phenol',
      'Concentrated HCl Catalyst',
    ],
    theorySummary:
      'Phenol and formaldehyde undergo step-growth electrophilic condensation in the presence of concentrated HCl to form methylene bridges (–CH₂–) between ortho/para positions of phenolic rings, cross-linking exothermically into a rigid pink thermosetting Bakelite resin.',
    equations: [
      'n C₆H₅OH + m HCHO  —(Conc. HCl)→  Cross-linked Phenol-Formaldehyde Resin + n H₂O',
      'Theoretical Yield ≈ 2.15 g  ;  Practical Yield ≈ 1.87 g (Pink Thermoset)',
    ],
    procedureSteps: [
      'Measure 5 mL glacial acetic acid and 2.5 mL 40% formaldehyde into the reaction beaker with 2.0 g phenol dissolved.',
      'Add Concentrated HCl catalyst carefully inside the ventilated fume tray and start continuous stirring.',
      'Observe exothermic temperature rise and precipitation of pink Phenol-Formaldehyde resin over ~5 minutes.',
    ],
    cameraPresets: [
      { id: 'overview', label: 'Reaction Bench', position: [3.2, 2.6, 4.4], target: [0, 0.9, 0] },
      { id: 'beaker', label: 'Reaction Beaker', position: [1.5, 1.7, 2.0], target: [0, 0.75, 0] },
    ],
    videoId: '1SH_8GpLZy4',
  },
  {
    id: 'exp7_chemsketch',
    number: 'Exp. 07',
    shortTitle: '3D Molecular Structures',
    title: 'Molecular Modeling & Structure Study (ChemSketch / ChemDraw)',
    aim: 'To construct and inspect 3D chemical structures, bond geometries, and functional groups of Bisphenol-A, Polycarbonate, EDTA, and PHBV (Biopol).',
    apparatus: [
      '3D Molecular Geometry Stage',
      'CPK Atomic Radius & Bond-Order Renderer',
      'Structural Isomer & Repeat-Unit Inspector',
    ],
    chemicals: [
      'Bisphenol-A (C₁₅H₁₆O₂)',
      'Polycarbonate Repeat Unit (–[O–C₆H₄–C(CH₃)₂–C₆H₄–O–CO]–)',
      'EDTA (C₁₀H₁₆N₂O₈)',
      'PHBV Biopolymer (Poly-3-hydroxybutyrate-co-3-hydroxyvalerate)',
    ],
    theorySummary:
      'Molecular modeling tools compute accurate sp³ tetrahedral (109.5°), sp² trigonal planar (120°), and aromatic benzene ring bond geometries. Inspecting monomer-to-polymer repeat linkages reveals why aromatic polycarbonate is rigid while aliphatic ester PHBV is biodegradable.',
    equations: [
      'Bisphenol-A + Phosgene (COCl₂) → Polycarbonate + 2 HCl',
      'EDTA: Hexadentate ligand (2 amine N + 4 carboxylate O donors)',
    ],
    procedureSteps: [
      'Select any target molecule from the PCCOER ChemSketch syllabus (Bisphenol-A, Polycarbonate, EDTA, or PHBV).',
      'Orbit freely around the 3D molecular geometry to inspect single, double, and aromatic ring bonds.',
      'Toggle between Ball-and-Stick and Space-Filling van der Waals representations.',
    ],
    cameraPresets: [
      { id: 'overview', label: 'Front Axis', position: [0, 2.0, 7.6], target: [0, 1.35, 0] },
      { id: 'top', label: 'Top Planar View', position: [0, 6.6, 1.3], target: [0, 1.35, 0] },
      { id: 'closeup', label: 'Bond Close-up', position: [2.5, 2.0, 3.4], target: [0, 1.35, 0] },
    ],
  },
  {
    id: 'exp8_coal_proximate',
    number: 'Exp. 08',
    shortTitle: 'Coal Proximate Analysis',
    title: 'Proximate Analysis of Coal (Moisture, Volatile Matter, Ash & Fixed Carbon)',
    aim: 'To determine % Moisture, % Volatile Matter, % Ash, and % Fixed Carbon of a powdered coal sample using Oven, Muffle Furnace, and Analytical Balance.',
    apparatus: [
      'Analytical Digital Balance (0.0001 g)',
      'Electric Drying Oven (110 °C)',
      'High-Temperature Muffle Furnace (up to 920 °C)',
      'Silica Crucible with Lid & Glass Desiccator',
      'Long-Legged Stainless Steel Tongs',
    ],
    chemicals: [
      '1.00 g Powdered Coal Sample',
      'Silica Gel Desiccant (Anhydrous)',
    ],
    theorySummary:
      'Proximate analysis evaluates coal rank and calorific quality gravimetrically in three thermal stages: (A) Moisture loss at 105–110 °C, (B) Volatile Matter expulsion at 920 °C for 7 min with lid closed, and (C) Ash residue ignition at 750 °C for 30 min with lid open.',
    equations: [
      '% Moisture = [(W₂ − W₃) / W] × 100',
      '% Volatile Matter = [(W₃ − W₄) / W] × 100',
      '% Ash = [(W₅ − W₁) / W] × 100',
      '% Fixed Carbon = 100 − (% Moisture + % V.M. + % Ash)',
    ],
    procedureSteps: [
      'Weigh empty silica crucible (W₁) and crucible + 1.00 g coal sample (W₂) on the Analytical Balance.',
      'Part A (Moisture): Transfer crucible to Electric Oven (110 °C) and heat to constant mass W₃.',
      'Part B (Volatile Matter): Cover with lid, place in Muffle Furnace at 920 °C for 7 min, cool in desiccator, and weigh W₄.',
      'Part C (Ash): Remove lid, ignite at 750 °C for 30 min until pale ash remains, cool, and weigh W₅.',
    ],
    cameraPresets: [
      { id: 'overview', label: 'Thermal Bench', position: [3.8, 2.8, 5.8], target: [0, 1.0, 0] },
      { id: 'balance', label: 'Analytical Balance', position: [-1.8, 1.8, 2.6], target: [-2.1, 0.9, 0.2] },
      { id: 'furnace', label: 'Muffle Furnace', position: [1.9, 1.8, 3.0], target: [1.5, 1.0, -0.3] },
    ],
    videoId: '1oaO4IfQltE',
  },
  {
    id: 'exp9_electroplating',
    number: 'Exp. 09',
    shortTitle: 'Electroplating (Cu / Zn)',
    title: 'Electroplating of Copper & Zinc on Iron Plate and Mass Determination',
    aim: 'To electroplate Copper or Zinc onto a cleaned Iron plate cathode using DC electrolysis and verify Faraday’s Law via gravimetric mass gain.',
    apparatus: [
      '9 V / Regulated DC Power Supply',
      'Red (Anode) & Black (Cathode) Alligator Clip Leads',
      '250 mL Electrolytic Beaker & Acrylic Bridge',
      'Iron Cathode Plate & Cu/Zn Anode Plate',
      'Precision Analytical Balance',
    ],
    chemicals: [
      '150 mL Copper Sulphate (CuSO₄) Electrolyte',
      '150 mL Zinc Sulphate (ZnSO₄) Electrolyte',
      'Dilute Cleaning Acid / Vinegar Rinse',
    ],
    theorySummary:
      'Under an applied DC potential, metal cations (Cu²⁺ or Zn²⁺) migrate toward the negatively biased Iron cathode, gain 2 electrons, and deposit as an adherent metallic coating. Simultaneously, the sacrificial anode oxidizes to replenish electrolyte ion concentration.',
    equations: [
      'Cathode (Iron): Cu²⁺ + 2e⁻ → Cu(s)   or   Zn²⁺ + 2e⁻ → Zn(s)',
      'Anode: Cu(s) → Cu²⁺ + 2e⁻   or   Zn(s) → Zn²⁺ + 2e⁻',
      'Faraday’s Law: Δm = (I · t · M) / (n · F)   (F = 96485 C/mol)',
    ],
    procedureSteps: [
      'Select Copper (CuSO₄) or Zinc (ZnSO₄) electrolyte bath and note the initial mass of the cleaned Iron cathode plate.',
      'Verify Red clip on Anode (+) and Black clip on Iron Cathode (−), adjust DC voltage, and switch Power ON.',
      'Observe progressive metallic deposition on the submerged Iron plate over 30–60 min and compute Δm = m_final − m_initial.',
    ],
    cameraPresets: [
      { id: 'overview', label: 'Cell Overview', position: [3.4, 2.5, 4.6], target: [0, 1.0, 0] },
      { id: 'cathode', label: 'Cathode Deposition', position: [1.4, 1.4, 2.1], target: [0.3, 0.75, 0] },
      { id: 'supply', label: 'DC Power Unit', position: [-2.0, 1.7, 2.6], target: [-1.7, 0.85, -0.2] },
    ],
    videoId: 'r0Z5DC2rgow',
  },
  {
    id: 'exp10_quantum_dots',
    number: 'Exp. 10',
    shortTitle: 'CdTe Quantum Dots',
    title: 'Colloidal Synthesis of II–VI Semiconductor Quantum Dots (CdTe)',
    aim: 'To synthesize colloidal CdTe semiconductor quantum dots via ultrasonic probe cavitation and observe quantum-confinement optical band-gap tuning.',
    apparatus: [
      'Ultrasonic Probe Sonicator (20 kHz Horn)',
      '50 mL Reaction Beakers (Te/NaOH & CdSO₄/EDTA)',
      'High-Speed Laboratory Centrifuge (5000 rpm)',
      '365 nm UV Fluorescence Inspection Chamber',
    ],
    chemicals: [
      '0.077 g Tellurium Powder in 27 mL 5 M NaOH',
      '0.154 g CdSO₄·8/3H₂O in 10 mL 0.05 M EDTA',
      'Distilled Water & Absolute Ethanol',
    ],
    theorySummary:
      'When semiconductor CdTe nanocrystals shrink below their exciton Bohr radius (~7.3 nm), quantum confinement widens the effective band gap (Brus equation) above bulk 1.44 eV. Consequently, smaller QDs emit shorter wavelengths (green) while larger ripened QDs shift toward yellow and deep red.',
    equations: [
      'E_g(r) = E_bulk + (h² / 8r²)(1/m_e* + 1/m_h*) − (1.8 e² / 4πεε₀r)',
      'Bulk CdTe E_g = 1.44 eV ;  Centrifugation: 5000 rpm × 5 min',
    ],
    procedureSteps: [
      'Step 1 (Ultrasonic Probe): Sonicate Te powder in 5 M NaOH to form telluride precursor.',
      'Step 2 (Nucleation & Ripening): Mix CdSO₄–EDTA precursor under ultrasonic irradiation; watch colloidal growth shift quantum fluorescence.',
      'Step 3 (Centrifuge & UV Inspect): Spin at 5000 rpm to separate dark-gray CdTe nanoparticles and inspect under 365 nm UV lamp.',
    ],
    cameraPresets: [
      { id: 'overview', label: 'Nanotech Bench', position: [3.8, 2.8, 5.2], target: [0, 1.1, 0] },
      { id: 'sonicator', label: 'Ultrasonic Probe', position: [-1.0, 1.8, 2.5], target: [-1.1, 1.0, 0] },
      { id: 'centrifuge', label: 'Centrifuge Unit', position: [2.2, 1.9, 2.7], target: [1.6, 0.85, -0.1] },
    ],
    videoId: 'Fi055GPBofo',
  },
];

export function getExperimentMeta(id: ExperimentId): ExperimentMeta {
  return EXPERIMENTS.find((e) => e.id === id) ?? EXPERIMENTS[0];
}
