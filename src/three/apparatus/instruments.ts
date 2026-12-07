import * as THREE from 'three';
import { MoleculeSpec } from '../../data/molecules';
import { COLORIMETER_FLASKS } from '../../simulation/chemistryEngine';
import {
  createBorosilicateGlassMaterial,
  InstrumentDisplayCanvas,
  MaterialFactoryOptions,
} from '../materials';
import {
  createBeaker,
  createDropperBottle,
  createReagentTransferVessel,
  registerInteractive,
} from './commonLab';

/**
 * Exp 3: Digital Benchtop pH Meter + BNC Cable + Sliding Combination Electrode
 */
export interface PHMeterRig {
  group: THREE.Group;
  display: InstrumentDisplayCanvas;
  electrodeGroup: THREE.Group;
  updateReadout: (ph: number, calibrated: boolean, immersed: boolean, tempC?: number) => void;
  dispose: () => void;
}

export function createPHMeterRig(opts: MaterialFactoryOptions): PHMeterRig {
  const group = new THREE.Group();
  group.name = 'PHMeterRig';

  const housingMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.38, metalness: 0.08 });
  const bezelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.15 });
  const steelMat = new THREE.MeshPhysicalMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.22, anisotropy: 0.6 });

  const unit = new THREE.Group();
  unit.position.set(1.65, 0, -0.15);

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.42, 1.05), housingMat);
  chassis.position.y = 0.21;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  unit.add(chassis);

  const deckGroup = new THREE.Group();
  deckGroup.position.set(0, 0.45, 0.03);
  deckGroup.rotation.x = 0.28;

  const slope = new THREE.Mesh(new THREE.BoxGeometry(1.33, 0.14, 0.92), housingMat);
  slope.castShadow = true;
  deckGroup.add(slope);

  const plate = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.025, 0.78), bezelMat);
  plate.position.set(0, 0.078, 0);
  deckGroup.add(plate);

  const display = new InstrumentDisplayCanvas(opts.maxAnisotropy);
  const lcdMat = new THREE.MeshBasicMaterial({ map: display.texture });
  const lcd = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.44), lcdMat);
  lcd.position.set(0, 0.094, -0.09);
  lcd.rotation.x = -Math.PI / 2;
  deckGroup.add(lcd);

  const calBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.06, 0.035, 16),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 }),
  );
  calBtn.position.set(-0.34, 0.105, 0.25);
  registerInteractive(calBtn, 'ph_calibrate', 'Calibrate pH Meter', 'Click to calibrate with pH 7.00 / 4.00 buffers');
  deckGroup.add(calBtn);

  unit.add(deckGroup);
  group.add(unit);

  // Sliding Electrode + Stand Clamp Collar Assembly (y = 0 immersed, y = 0.68 lifted)
  const electrodeGroup = new THREE.Group();
  electrodeGroup.name = 'PHCombinationElectrode';

  // Sliding bosshead collar on retort stand rod at (-0.58, 1.72, -0.22)
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.11, 14), bezelMat);
  collar.position.set(-0.58, 1.72, -0.22);
  electrodeGroup.add(collar);

  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.92, 12), steelMat);
  arm.rotation.z = Math.PI / 2;
  arm.position.set(-0.18, 1.72, -0.08);
  arm.rotation.y = -0.32;
  electrodeGroup.add(arm);

  const elecX = 0.22;
  const elecZ = 0.08;
  const glassMat = createBorosilicateGlassMaterial(opts);
  const elecBody = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.18, 18), glassMat);
  elecBody.position.set(elecX, 1.05, elecZ);
  elecBody.renderOrder = 3;
  electrodeGroup.add(elecBody);

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.046, 16, 14),
    new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, roughness: 0.06, transparent: true, opacity: 0.72 }),
  );
  bulb.position.set(elecX, 0.44, elecZ);
  electrodeGroup.add(bulb);

  const refStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 1.02, 10),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.3 }),
  );
  refStem.position.set(elecX, 1.0, elecZ);
  electrodeGroup.add(refStem);

  const elecCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.048, 0.14, 16),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 }),
  );
  elecCap.position.set(elecX, 1.69, elecZ);
  electrodeGroup.add(elecCap);

  // Flexible coiled-slack BNC cable inside group
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(elecX, 1.76, elecZ),
    new THREE.Vector3(elecX + 0.38, 2.15, -0.08),
    new THREE.Vector3(1.15, 1.35, -0.35),
    new THREE.Vector3(1.45, 0.42, -0.52),
  ]);
  const cable = new THREE.Mesh(
    new THREE.TubeGeometry(cableCurve, 28, 0.018, 10, false),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72 }),
  );
  cable.castShadow = true;
  group.add(cable);

  group.add(electrodeGroup);

  return {
    group,
    display,
    electrodeGroup,
    updateReadout(ph: number, calibrated: boolean, immersed: boolean, tempC = 25.0) {
      if (!immersed) {
        display.update({
          key: `air_${calibrated}`,
          header: 'pH METER · PROBE IN AIR',
          primaryValue: '--.--',
          primaryUnit: 'pH',
          secondaryLine: 'DIP ELECTRODE IN BEAKER TO READ',
          accentColor: '#fbbf24',
        });
        return;
      }
      const mv = ((7.0 - ph) * 59.16).toFixed(1);
      display.update({
        key: `${ph.toFixed(2)}_${calibrated}_in`,
        header: calibrated ? 'pH METER · CAL OK' : 'pH METER · UNCAL',
        primaryValue: ph.toFixed(2),
        primaryUnit: 'pH',
        secondaryLine: `${mv} mV   ATC ${tempC.toFixed(1)}°C`,
        accentColor: calibrated ? '#38bdf8' : '#fbbf24',
      });
    },
    dispose() {
      display.dispose();
    },
  };
}

/**
 * Exp 5: Digital Conductometer + Sliding Dip-Type Platinum-Black Conductivity Cell
 */
export interface ConductometerRig {
  group: THREE.Group;
  display: InstrumentDisplayCanvas;
  electrodeGroup: THREE.Group;
  updateReadout: (conductanceMs: number, immersed: boolean) => void;
  dispose: () => void;
}

export function createConductometerRig(opts: MaterialFactoryOptions): ConductometerRig {
  const group = new THREE.Group();
  group.name = 'ConductometerRig';

  const housingMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.08 });
  const bezelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
  const steelMat = new THREE.MeshPhysicalMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.22, anisotropy: 0.6 });

  const unit = new THREE.Group();
  unit.position.set(1.65, 0, -0.15);

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.42, 1.05), housingMat);
  chassis.position.y = 0.21;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  unit.add(chassis);

  const deckGroup = new THREE.Group();
  deckGroup.position.set(0, 0.45, 0.03);
  deckGroup.rotation.x = 0.28;

  const slope = new THREE.Mesh(new THREE.BoxGeometry(1.33, 0.14, 0.92), housingMat);
  deckGroup.add(slope);

  const plate = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.025, 0.78), bezelMat);
  plate.position.set(0, 0.078, 0);
  deckGroup.add(plate);

  const display = new InstrumentDisplayCanvas(opts.maxAnisotropy);
  const lcd = new THREE.Mesh(
    new THREE.PlaneGeometry(0.98, 0.44),
    new THREE.MeshBasicMaterial({ map: display.texture }),
  );
  lcd.position.set(0, 0.094, -0.09);
  lcd.rotation.x = -Math.PI / 2;
  deckGroup.add(lcd);

  unit.add(deckGroup);
  group.add(unit);

  // Sliding conductivity dip cell assembly mounted on stand rod
  const electrodeGroup = new THREE.Group();
  electrodeGroup.name = 'ConductivityDipCell';

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.11, 14), bezelMat);
  collar.position.set(-0.58, 1.72, -0.22);
  electrodeGroup.add(collar);

  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.92, 12), steelMat);
  arm.rotation.z = Math.PI / 2;
  arm.position.set(-0.18, 1.72, -0.08);
  arm.rotation.y = -0.32;
  electrodeGroup.add(arm);

  const cellX = 0.22;
  const cellZ = 0.08;
  const glassMat = createBorosilicateGlassMaterial(opts);
  const cellTube = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 1.2, 18), glassMat);
  cellTube.position.set(cellX, 1.06, cellZ);
  cellTube.renderOrder = 3;
  electrodeGroup.add(cellTube);

  const ptMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.55 });
  [-0.016, 0.016].forEach((ox) => {
    const platePt = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.11, 0.036), ptMat);
    platePt.position.set(cellX + ox, 0.52, cellZ);
    electrodeGroup.add(platePt);
  });

  const cellCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.054, 0.05, 0.14, 16),
    new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.4 }),
  );
  cellCap.position.set(cellX, 1.71, cellZ);
  electrodeGroup.add(cellCap);

  group.add(electrodeGroup);

  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(cellX, 1.78, cellZ),
    new THREE.Vector3(cellX + 0.35, 2.08, -0.05),
    new THREE.Vector3(1.1, 1.25, -0.35),
    new THREE.Vector3(1.45, 0.42, -0.52),
  ]);
  const cable = new THREE.Mesh(
    new THREE.TubeGeometry(cableCurve, 28, 0.018, 10, false),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 }),
  );
  group.add(cable);

  return {
    group,
    display,
    electrodeGroup,
    updateReadout(conductanceMs: number, immersed: boolean) {
      if (!immersed) {
        display.update({
          key: 'air_cond',
          header: 'CONDUCTOMETER · CELL IN AIR',
          primaryValue: '--.--',
          primaryUnit: 'mS',
          secondaryLine: 'DIP PLATINUM CELL INTO BEAKER',
          accentColor: '#fbbf24',
        });
        return;
      }
      display.update({
        key: `${conductanceMs.toFixed(2)}_in`,
        header: 'CONDUCTOMETER · K=1.00 cm⁻¹',
        primaryValue: conductanceMs.toFixed(2),
        primaryUnit: 'mS',
        secondaryLine: 'FREQ 1.0 kHz   TEMP 25.0°C',
        accentColor: '#34d399',
      });
    },
    dispose() {
      display.dispose();
    },
  };
}

/**
 * Exp 4: Digital Photoelectric Colorimeter + Cuvette Chamber + 8 Pickable CuSO4 Tubes
 */
export interface ColorimeterTubeRig {
  index: number;
  label: string;
  group: THREE.Group;
  homePos: THREE.Vector3;
  liquidHex: number;
}

export interface ColorimeterRig {
  group: THREE.Group;
  display: InstrumentDisplayCanvas;
  lidPivot: THREE.Group;
  filterWheel: THREE.Group;
  zeroKnob: THREE.Mesh;
  cuvetteGroup: THREE.Group;
  cuvetteWellPos: THREE.Vector3;
  cuvetteRestPos: THREE.Vector3;
  cuvetteLiquidMat: THREE.MeshPhysicalMaterial;
  tubeRigs: ColorimeterTubeRig[];
  updateState: (opts: {
    nm: number;
    abs: number;
    pctT: number;
    lidOpen: boolean;
    cuvetteInserted: boolean;
    selectedFlask: number;
  }) => void;
  dispose: () => void;
}

function getWavelengthHex(nm: number): number {
  if (nm <= 430) return 0x6d28d9;
  if (nm <= 490) return 0x0284c7;
  if (nm <= 530) return 0x16a34a;
  if (nm <= 560) return 0xca8a04;
  if (nm <= 630) return 0xea580c;
  return 0xdc2626;
}

export function createColorimeterRig(opts: MaterialFactoryOptions): ColorimeterRig {
  const group = new THREE.Group();
  group.name = 'ColorimeterRig';

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.36, metalness: 0.1 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.18 });
  const glassMat = createBorosilicateGlassMaterial(opts);

  const inst = new THREE.Group();
  inst.position.set(-0.75, 0, 0);

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.56, 1.55), bodyMat);
  base.position.y = 0.28;
  base.castShadow = true;
  base.receiveShadow = true;
  inst.add(base);

  const frontPanel = new THREE.Group();
  frontPanel.position.set(0, 0.52, 0.48);
  frontPanel.rotation.x = 0.42;

  const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.24, 0.56), darkMat);
  frontPanel.add(bezel);

  const display = new InstrumentDisplayCanvas(opts.maxAnisotropy);
  const lcd = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 0.38),
    new THREE.MeshBasicMaterial({ map: display.texture }),
  );
  lcd.position.set(-0.24, 0.125, 0);
  lcd.rotation.x = -Math.PI / 2;
  frontPanel.add(lcd);

  const knobMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.78, roughness: 0.24 });
  const zeroKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.072, 0.06, 20), knobMat);
  zeroKnob.position.set(0.58, 0.14, 0.02);
  registerInteractive(zeroKnob, 'colorimeter_cal', 'Calibrate 0 / 100%T', 'Click to zero/calibrate colorimeter on Blank');
  frontPanel.add(zeroKnob);
  inst.add(frontPanel);

  // Wavelength Filter Wheel housing & interactive dial
  const filterWheel = new THREE.Group();
  filterWheel.position.set(-0.55, 0.62, -0.25);
  const wheelDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.09, 24), darkMat);
  filterWheel.add(wheelDisc);
  const filterGem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 0.1, 16),
    new THREE.MeshPhysicalMaterial({ color: 0xea580c, roughness: 0.05, transparent: true, opacity: 0.85 }),
  );
  filterGem.position.set(0.12, 0.01, 0);
  filterWheel.add(filterGem);
  registerInteractive(filterWheel, 'colorimeter_filter', 'Wavelength Filter Wheel', 'Drag horizontally or click to change filter wavelength');
  inst.add(filterWheel);

  // Cuvette optical well + hinged lid
  const well = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.36), darkMat);
  well.position.set(0.32, 0.56, -0.24);
  inst.add(well);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0.32, 0.62, -0.44);
  const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.38), darkMat);
  lidMesh.position.set(0, 0, 0.2);
  lidMesh.castShadow = true;
  lidPivot.add(lidMesh);
  registerInteractive(lidPivot, 'colorimeter_lid', 'Cuvette Compartment Lid', 'Click to open/close sample lid');
  inst.add(lidPivot);
  group.add(inst);

  // Front benchtop Cuvette Holder Stand for resting / refilling the cuvette
  const cuvetteWellPos = new THREE.Vector3(-0.43, 0.57, -0.24);
  const cuvetteRestPos = new THREE.Vector3(-0.43, 0.06, 1.12);
  const restBlock = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.36), darkMat);
  restBlock.position.set(cuvetteRestPos.x, 0.03, cuvetteRestPos.z);
  restBlock.receiveShadow = true;
  group.add(restBlock);

  // 1 cm optical cuvette placed at root group level for clean world-space drag & drop
  const cuvetteGroup = new THREE.Group();
  cuvetteGroup.position.copy(cuvetteWellPos);
  const cuvGlass = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.18), glassMat);
  cuvGlass.position.y = 0.17;
  cuvGlass.renderOrder = 3;
  cuvetteGroup.add(cuvGlass);
  const cuvetteLiquidMat = new THREE.MeshPhysicalMaterial({
    color: 0x0369a1,
    roughness: 0.06,
    transparent: true,
    opacity: 0.75,
  });
  const cuvLiq = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.24, 0.15), cuvetteLiquidMat);
  cuvLiq.position.y = 0.13;
  cuvLiq.renderOrder = 2;
  cuvetteGroup.add(cuvLiq);
  group.add(cuvetteGroup);

  // 7-Tube Test Tube Rack on the right (x = 1.65)
  const rack = new THREE.Group();
  rack.position.set(1.65, 0, 0.1);
  const rackMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.78, roughness: 0.28 });

  const rackBase = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.06, 0.62), rackMat);
  rackBase.position.y = 0.03;
  rackBase.castShadow = true;
  rackBase.receiveShadow = true;
  rack.add(rackBase);

  const rackTop = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.04, 0.58), rackMat);
  rackTop.position.y = 0.56;
  rackTop.castShadow = true;
  rack.add(rackTop);

  [-0.98, 0.98].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.54, 12), rackMat);
    post.position.set(px, 0.3, -0.22);
    rack.add(post);
    const post2 = post.clone();
    post2.position.z = 0.22;
    rack.add(post2);
  });
  group.add(rack);

  // 8 Pickable Test Tubes added directly to `group` at rack hole world coords
  const tubeRigs: ColorimeterTubeRig[] = [];
  COLORIMETER_FLASKS.forEach((f, idx) => {
    const tx = 1.65 + (-0.84 + idx * 0.24);
    const tz = 0.1;
    const homePos = new THREE.Vector3(tx, 0.08, tz);
    const tubeGrp = new THREE.Group();
    tubeGrp.position.copy(homePos);

    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.92, 18), glassMat);
    tube.position.y = 0.48;
    tube.renderOrder = 3;
    tubeGrp.add(tube);

    const conc = f.molarity < 0 ? 0.03 : f.molarity;
    const norm = THREE.MathUtils.clamp(conc / 0.07, 0, 1);
    const deepBlue = new THREE.Color('#dbeafe').lerp(new THREE.Color('#1d4ed8'), Math.pow(norm, 0.7));
    const tLiq = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.062, 0.64, 16),
      new THREE.MeshPhysicalMaterial({
        color: deepBlue,
        roughness: 0.08,
        envMapIntensity: 0.5,
        transparent: true,
        opacity: conc === 0 ? 0.36 : 0.78 + norm * 0.18,
      }),
    );
    tLiq.position.y = 0.35;
    tLiq.renderOrder = 2;
    tubeGrp.add(tLiq);

    registerInteractive(tubeGrp, `colorimeter_flask_${idx}`, f.label, 'Drag tube over optical cuvette to pour sample');
    group.add(tubeGrp);

    tubeRigs.push({
      index: idx,
      label: f.label,
      group: tubeGrp,
      homePos,
      liquidHex: deepBlue.getHex(),
    });
  });

  return {
    group,
    display,
    lidPivot,
    filterWheel,
    zeroKnob,
    cuvetteGroup,
    cuvetteWellPos,
    cuvetteRestPos,
    cuvetteLiquidMat,
    tubeRigs,
    updateState({ nm, abs, pctT, lidOpen, cuvetteInserted, selectedFlask }) {
      const flask = COLORIMETER_FLASKS[selectedFlask] ?? COLORIMETER_FLASKS[0];
      const conc = flask.molarity < 0 ? 0.035 : flask.molarity;
      const col = new THREE.Color('#e0f2fe').lerp(new THREE.Color('#1e3a8a'), THREE.MathUtils.clamp(conc / 0.07, 0, 1));
      cuvetteLiquidMat.color.copy(col);
      cuvetteLiquidMat.opacity = conc === 0 ? 0.35 : 0.68 + (conc / 0.07) * 0.26;
      cuvetteGroup.visible = true;

      lidPivot.rotation.x = lidOpen ? -Math.PI * 0.46 : 0;
      filterGem.material.color.setHex(getWavelengthHex(nm));
      filterWheel.rotation.y = ((nm - 400) / 280) * Math.PI * 1.4;

      display.update({
        key: `${nm}_${abs.toFixed(3)}_${selectedFlask}_${cuvetteInserted}`,
        header: cuvetteInserted
          ? `COLORIMETER · ${nm} nm · ${flask.label.slice(0, 12)}`
          : `COLORIMETER · ${nm} nm · NO CUVETTE`,
        primaryValue: cuvetteInserted ? abs.toFixed(3) : '---',
        primaryUnit: 'ABS',
        secondaryLine: cuvetteInserted
          ? `TRANS: ${pctT.toFixed(1)} %T   PATH: 1.0 cm`
          : 'INSERT CUVETTE INTO SAMPLE WELL',
        accentColor: cuvetteInserted ? '#38bdf8' : '#fbbf24',
      });
    },
    dispose() {
      display.dispose();
    },
  };
}

/**
 * Exp 8: Proximate Analysis of Coal Bench
 * Analytical Digital Balance + Coal Jar + Glass Desiccator + Muffle Furnace + Silica Crucible + Lid
 */
export interface CoalAnalysisRig {
  group: THREE.Group;
  balanceDisplay: InstrumentDisplayCanvas;
  furnaceDisplay: InstrumentDisplayCanvas;
  furnaceDoorPivot: THREE.Group;
  furnaceGlowMat: THREE.MeshStandardMaterial;
  crucibleGroup: THREE.Group;
  crucibleLid: THREE.Mesh;
  coalMound: THREE.Mesh;
  coalPowderMat: THREE.MeshStandardMaterial;
  coalJarGroup: THREE.Group;
  balancePos: THREE.Vector3;
  desiccatorPos: THREE.Vector3;
  furnacePos: THREE.Vector3;
  ovenPos: THREE.Vector3;
  lidRestPos: THREE.Vector3;
  updateState: (opts: {
    massG: number;
    tempC: number;
    doorOpen: boolean;
    crucibleLocation: 'balance' | 'oven' | 'furnace' | 'desiccator';
    lidOn: boolean;
    coalSampleAdded: boolean;
    stage: string;
  }) => void;
  dispose: () => void;
}

export function createCoalAnalysisRig(opts: MaterialFactoryOptions): CoalAnalysisRig {
  const group = new THREE.Group();
  group.name = 'CoalAnalysisRig';

  const steelMat = new THREE.MeshPhysicalMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.28 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42, metalness: 0.1 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.25 });
  const glassMat = createBorosilicateGlassMaterial(opts);

  const balancePos = new THREE.Vector3(-2.05, 0.375, 0.02);
  const desiccatorPos = new THREE.Vector3(-0.25, 0.295, 0.45);
  // Crucible sits centered inside the refractory chamber so it is clearly
  // visible through the open furnace door.
  const furnacePos = new THREE.Vector3(1.65, 1.0, 0.18);
  // Drying-oven stage uses a lower shelf inside the same unit so the 110 °C
  // moisture step is visually distinct from the high-temp muffle furnace.
  const ovenPos = new THREE.Vector3(1.65, 0.52, 0.18);
  const lidRestPos = new THREE.Vector3(-0.25, 0.02, 1.24);

  // 1) Analytical Balance on Left (x = -2.05)
  const bal = new THREE.Group();
  bal.position.set(-2.05, 0, 0.1);
  const balBase = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.34, 1.55), bodyMat);
  balBase.position.y = 0.17;
  balBase.castShadow = true;
  balBase.receiveShadow = true;
  bal.add(balBase);

  const balanceDisplay = new InstrumentDisplayCanvas(opts.maxAnisotropy);
  const balLcd = new THREE.Mesh(
    new THREE.PlaneGeometry(0.96, 0.24),
    new THREE.MeshBasicMaterial({ map: balanceDisplay.texture }),
  );
  balLcd.position.set(0, 0.24, 0.785);
  bal.add(balLcd);

  const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 28), steelMat);
  pan.position.set(0, 0.36, -0.08);
  bal.add(pan);

  const shield = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.92, 1.05), glassMat);
  shield.position.set(0, 0.8, -0.08);
  shield.renderOrder = 3;
  bal.add(shield);

  [-0.55, 0.55].forEach((px) => {
    [-0.59, 0.43].forEach((pz) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.94, 0.035), steelMat);
      pillar.position.set(px, 0.8, pz);
      bal.add(pillar);
    });
  });

  const topFrame = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.04, 1.09), darkMat);
  topFrame.position.set(0, 1.28, -0.08);
  bal.add(topFrame);
  group.add(bal);

  // Powdered Coal Sample Jar placed cleanly between Analytical Balance and Desiccator
  const coalJarGroup = createReagentTransferVessel(
    opts,
    'COAL SAMPLE',
    '1.00 g Scoop',
    '#18181b',
    0x18181b,
    'add_coal_sample',
    'Drag Coal Sample jar over Silica Crucible to pour 1.0000 g powdered coal',
  );
  coalJarGroup.position.set(-1.08, 0, 1.18);
  group.add(coalJarGroup);

  // 2) Glass Desiccator in Center
  const des = new THREE.Group();
  des.position.set(-0.25, 0, 0.45);
  const desBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.52, 28), glassMat);
  desBase.position.y = 0.26;
  desBase.renderOrder = 3;
  des.add(desBase);
  const silicaGel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.3, 0.08, 24),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.75 }),
  );
  silicaGel.position.y = 0.06;
  des.add(silicaGel);
  const desPlate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.38, 0.025, 24),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }),
  );
  desPlate.position.y = 0.28;
  des.add(desPlate);
  const desDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.45),
    glassMat,
  );
  desDome.position.y = 0.48;
  desDome.renderOrder = 3;
  des.add(desDome);
  group.add(des);

  // Porcelain lid resting coaster on front benchtop
  const lidCoaster = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.28, 0.02, 24),
    darkMat,
  );
  lidCoaster.position.set(lidRestPos.x, 0.01, lidRestPos.z);
  lidCoaster.receiveShadow = true;
  group.add(lidCoaster);

  // 3) High-Temperature Muffle Furnace & Drying Oven Unit on Right
  const fur = new THREE.Group();
  fur.position.set(1.65, 0, -0.15);

  const outerShell = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.85, 1.55), darkMat);
  outerShell.position.y = 0.925;
  outerShell.castShadow = true;
  outerShell.receiveShadow = true;
  fur.add(outerShell);

  const ventStack = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.24, 16), steelMat);
  ventStack.position.set(0, 1.96, -0.25);
  fur.add(ventStack);

  const furnaceGlowMat = new THREE.MeshStandardMaterial({
    color: 0x27272a,
    emissive: 0x000000,
    emissiveIntensity: 0,
    roughness: 0.85,
  });
  const cavity = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.75, 0.95), furnaceGlowMat);
  cavity.position.set(0, 1.12, 0.25);
  fur.add(cavity);

  const furnaceDoorPivot = new THREE.Group();
  furnaceDoorPivot.position.set(-0.62, 1.12, 0.78);
  const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.95, 0.14), bodyMat);
  doorMesh.position.set(0.62, 0, 0);
  doorMesh.castShadow = true;
  furnaceDoorPivot.add(doorMesh);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.1), steelMat);
  handle.position.set(1.14, 0, 0.1);
  furnaceDoorPivot.add(handle);
  registerInteractive(furnaceDoorPivot, 'furnace_door', 'Muffle Furnace Door', 'Click to open/close refractory chamber door');
  fur.add(furnaceDoorPivot);

  const furnaceDisplay = new InstrumentDisplayCanvas(opts.maxAnisotropy);
  const furLcd = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 0.32),
    new THREE.MeshBasicMaterial({ map: furnaceDisplay.texture }),
  );
  furLcd.position.set(0, 0.34, 0.785);
  fur.add(furLcd);

  group.add(fur);

  // 4) Porcelain/Silica Crucible + Independent Crucible Lid + Coal/Ash Powder
  const crucibleGroup = new THREE.Group();
  crucibleGroup.position.copy(balancePos);
  const porcMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24, metalness: 0.02 });
  const crucPts: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.14, 0),
    new THREE.Vector2(0.21, 0.26),
    new THREE.Vector2(0.185, 0.26),
    new THREE.Vector2(0.125, 0.03),
    new THREE.Vector2(0, 0.03),
  ];
  const crucBody = new THREE.Mesh(new THREE.LatheGeometry(crucPts, 28), porcMat);
  crucBody.castShadow = true;
  crucibleGroup.add(crucBody);

  const coalPowderMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.95, metalness: 0.05 });
  const coalMound = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.08, 20), coalPowderMat);
  coalMound.position.y = 0.075;
  coalMound.visible = false;
  crucibleGroup.add(coalMound);
  group.add(crucibleGroup);

  const crucibleLid = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.025, 24), porcMat);
  crucibleLid.position.copy(lidRestPos);
  const lidKnob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 12), porcMat);
  lidKnob.position.y = 0.025;
  crucibleLid.add(lidKnob);
  group.add(crucibleLid);

  return {
    group,
    balanceDisplay,
    furnaceDisplay,
    furnaceDoorPivot,
    furnaceGlowMat,
    crucibleGroup,
    crucibleLid,
    coalMound,
    coalPowderMat,
    coalJarGroup,
    balancePos,
    desiccatorPos,
    furnacePos,
    ovenPos,
    lidRestPos,
    updateState({ massG, tempC, doorOpen, crucibleLocation, coalSampleAdded, stage }) {
      coalMound.visible = coalSampleAdded;
      // Door rotation is damped smoothly in LabSceneController.updateFrame.

      if (tempC > 120) {
        const heat = THREE.MathUtils.clamp((tempC - 120) / 820, 0, 1);
        // Warm orange→white-hot glow that scales with chamber temperature.
        furnaceGlowMat.emissive.setRGB(1.0, 0.32 + heat * 0.5, 0.04 + heat * 0.25);
        furnaceGlowMat.emissiveIntensity = 0.4 + heat * 1.8;
      } else {
        furnaceGlowMat.emissive.setHex(0x000000);
        furnaceGlowMat.emissiveIntensity = 0;
      }

      if (stage === 'complete' || stage === 'furnace_750') {
        coalPowderMat.color.setHex(stage === 'complete' ? 0x9ca3af : 0x4b5563);
      } else {
        coalPowderMat.color.setHex(0x18181b);
      }

      balanceDisplay.update({
        key: `${massG.toFixed(4)}_${crucibleLocation}_${coalSampleAdded}`,
        header: 'ANALYTICAL BALANCE · 0.1 mg',
        primaryValue: crucibleLocation === 'balance' ? massG.toFixed(4) : '0.0000',
        primaryUnit: 'g',
        secondaryLine:
          crucibleLocation === 'balance'
            ? coalSampleAdded
              ? 'STABLE · COAL IN CRUCIBLE'
              : 'EMPTY CRUCIBLE W1 · ADD COAL'
            : 'TARE READY',
        accentColor: '#38bdf8',
      });

      furnaceDisplay.update({
        key: `${Math.round(tempC)}_${stage}`,
        header: tempC > 150 ? 'MUFFLE FURNACE · PID' : 'DRYING CHAMBER · OVEN',
        primaryValue: `${Math.round(tempC)}`,
        primaryUnit: '°C',
        secondaryLine: `STAGE: ${stage.toUpperCase()}`,
        accentColor: tempC > 500 ? '#fb923c' : '#34d399',
      });
    },
    dispose() {
      balanceDisplay.dispose();
      furnaceDisplay.dispose();
    },
  };
}

/**
 * Exp 9: Electroplating Cell + Rotary Voltage Dial + Pickable Iron Cathode + Digital Balance
 */
export interface ElectroplatingRig {
  group: THREE.Group;
  display: InstrumentDisplayCanvas;
  scaleDisplay: InstrumentDisplayCanvas;
  voltageKnob: THREE.Group;
  beakerRig: ReturnType<typeof createBeaker>;
  anodeMesh: THREE.Mesh;
  cathodeGroup: THREE.Group;
  cathodeCoatingMesh: THREE.Mesh;
  cathodeCoatingMat: THREE.MeshStandardMaterial;
  cathodeBathPos: THREE.Vector3;
  cathodeScalePos: THREE.Vector3;
  cathodeInspectPos: THREE.Vector3;
  cuBottle: THREE.Group;
  znBottle: THREE.Group;
  bathDropPos: THREE.Vector3;
  anodeMat: THREE.MeshStandardMaterial;
  bubbleGroup: THREE.Group;
  updateState: (opts: {
    metal: 'copper' | 'zinc';
    voltageV: number;
    currentA: number;
    powerOn: boolean;
    cathodeOnScale: boolean;
    cathodeLifted: boolean;
    cathodeMassG: number;
    progress: number;
    timeSec: number;
  }) => void;
  dispose: () => void;
}

export function createElectroplatingRig(opts: MaterialFactoryOptions): ElectroplatingRig {
  const group = new THREE.Group();
  group.name = 'ElectroplatingRig';

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.3 });
  const frontMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.48 });
  const steelMat = new THREE.MeshPhysicalMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.24 });

  // Regulated DC Power Supply at x = -1.75
  const psu = new THREE.Group();
  psu.position.set(-1.75, 0, -0.1);
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.05, 1.15), bodyMat);
  box.position.y = 0.525;
  box.castShadow = true;
  box.receiveShadow = true;
  psu.add(box);

  const face = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.95, 0.04), frontMat);
  face.position.set(0, 0.525, 0.575);
  psu.add(face);

  const display = new InstrumentDisplayCanvas(opts.maxAnisotropy);
  const lcd = new THREE.Mesh(
    new THREE.PlaneGeometry(1.04, 0.42),
    new THREE.MeshBasicMaterial({ map: display.texture }),
  );
  lcd.position.set(0, 0.68, 0.6);
  psu.add(lcd);

  const pwrSwitch = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.12, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.38 }),
  );
  pwrSwitch.position.set(-0.36, 0.25, 0.6);
  registerInteractive(pwrSwitch, 'plating_power', 'DC Power Supply Switch', 'Click to toggle electrolysis current');
  psu.add(pwrSwitch);

  // Rotary DC Voltage Knob
  const voltageKnob = new THREE.Group();
  voltageKnob.position.set(-0.04, 0.25, 0.61);
  voltageKnob.rotation.x = Math.PI / 2;
  const knobCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.075, 0.06, 20),
    new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.72, roughness: 0.28 }),
  );
  voltageKnob.add(knobCyl);
  const knobPtr = new THREE.Mesh(
    new THREE.BoxGeometry(0.015, 0.075, 0.045),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3 }),
  );
  knobPtr.position.set(0, 0.01, 0.035);
  voltageKnob.add(knobPtr);
  registerInteractive(voltageKnob, 'plating_voltage_dial', 'DC Voltage Control Dial', 'Drag horizontally to adjust 1.5–12.0 V');
  psu.add(voltageKnob);

  const postRed = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.09, 14),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 }),
  );
  postRed.rotation.x = Math.PI / 2;
  postRed.position.set(0.24, 0.25, 0.61);
  psu.add(postRed);

  const postBlack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.09, 14),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.35 }),
  );
  postBlack.rotation.x = Math.PI / 2;
  postBlack.position.set(0.44, 0.25, 0.61);
  psu.add(postBlack);
  group.add(psu);

  // 250 mL Electrolytic Beaker at x = 0.25
  const beakerRig = createBeaker(opts, 1.38, '250 mL');
  beakerRig.group.position.set(0.25, 0, 0);
  beakerRig.stirBar.visible = false;
  group.add(beakerRig.group);

  const bathDropPos = new THREE.Vector3(0.25, 1.25, 0);

  const bridge = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 0.04, 0.26),
    new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, roughness: 0.2, transparent: true, opacity: 0.72 }),
  );
  bridge.position.set(0.25, 1.29, 0);
  group.add(bridge);

  const anodeMat = new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.88, roughness: 0.28 });
  const anodeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.96, 0.26), anodeMat);
  anodeMesh.position.set(0.01, 0.85, 0);
  anodeMesh.castShadow = true;
  group.add(anodeMesh);

  // Pickable Iron Cathode Group
  const cathodeBathPos = new THREE.Vector3(0.49, 0.85, 0);
  const cathodeScalePos = new THREE.Vector3(2.05, 0.38, 0.08);
  // Held up in front of the beaker so the plated layer can be viewed from all sides
  const cathodeInspectPos = new THREE.Vector3(0.72, 1.78, 0.42);
  const cathodeGroup = new THREE.Group();
  cathodeGroup.position.copy(cathodeBathPos);

  const ironMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.82, roughness: 0.36 });
  const cathodeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.96, 0.26), ironMat);
  cathodeMesh.castShadow = true;
  cathodeGroup.add(cathodeMesh);

  const cathodeCoatingMat = new THREE.MeshStandardMaterial({
    color: 0xb87333,
    metalness: 0.92,
    roughness: 0.22,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
    transparent: true,
    opacity: 0.0,
  });
  const cathodeCoatingMesh = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.64, 0.27), cathodeCoatingMat);
  cathodeCoatingMesh.position.y = -0.17;
  cathodeCoatingMesh.castShadow = true;
  cathodeGroup.add(cathodeCoatingMesh);
  group.add(cathodeGroup);

  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a34a, metalness: 0.85, roughness: 0.28 });
  const clipAnode = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.09), brassMat);
  clipAnode.position.set(0.01, 1.36, 0);
  group.add(clipAnode);
  const bootAnode = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.036, 0.1, 10),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 }),
  );
  bootAnode.position.set(0.01, 1.44, 0);
  group.add(bootAnode);

  const clipCathodeGroup = new THREE.Group();
  clipCathodeGroup.position.set(0.49, 1.36, 0);
  const clipCat = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.09), brassMat);
  clipCathodeGroup.add(clipCat);
  const bootCat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.036, 0.1, 10),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55 }),
  );
  bootCat.position.y = 0.08;
  clipCathodeGroup.add(bootCat);
  group.add(clipCathodeGroup);

  const redCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.51, 0.25, 0.54),
    new THREE.Vector3(-0.9, 0.12, 0.75),
    new THREE.Vector3(-0.25, 1.52, 0.32),
    new THREE.Vector3(0.01, 1.48, 0),
  ]);
  group.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(redCurve, 28, 0.016, 8, false),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 }),
    ),
  );

  const blackCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.31, 0.25, 0.54),
    new THREE.Vector3(-0.6, 0.08, 0.92),
    new THREE.Vector3(0.35, 1.58, 0.44),
    new THREE.Vector3(0.49, 1.48, 0),
  ]);
  group.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(blackCurve, 28, 0.016, 8, false),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.6 }),
    ),
  );

  // Precision Digital Weighing Scale on Right (x = 2.05) for weighing plated mass Δm
  const scaleGroup = new THREE.Group();
  scaleGroup.position.set(2.05, 0, 0.08);
  const scaleBody = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 1.25), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.38 }));
  scaleBody.position.y = 0.14;
  scaleBody.castShadow = true;
  scaleBody.receiveShadow = true;
  scaleGroup.add(scaleBody);
  const scalePan = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 24), steelMat);
  scalePan.position.set(0, 0.3, -0.05);
  scaleGroup.add(scalePan);
  const scaleDisplay = new InstrumentDisplayCanvas(opts.maxAnisotropy);
  const sLcd = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.22), new THREE.MeshBasicMaterial({ map: scaleDisplay.texture }));
  sLcd.position.set(0, 0.16, 0.635);
  scaleGroup.add(sLcd);
  group.add(scaleGroup);

  // Two selectable Electrolyte Stock Bottles placed neatly between stations
  const cuBottle = createReagentTransferVessel(
    opts,
    'CuSO₄ 1M',
    'Copper Bath',
    '#0284c7',
    0x0284c7,
    'select_copper_bath',
    'Drag CuSO₄ bottle over beaker to fill Copper electroplating bath',
  );
  cuBottle.position.set(-0.92, 0, 1.25);
  group.add(cuBottle);

  const znBottle = createReagentTransferVessel(
    opts,
    'ZnSO₄ 1M',
    'Zinc Bath',
    '#475569',
    0xbae6fd,
    'select_zinc_bath',
    'Drag ZnSO₄ bottle over beaker to fill Zinc electroplating bath',
  );
  znBottle.position.set(1.38, 0, 1.28);
  group.add(znBottle);

  const bubbleGroup = new THREE.Group();
  const bGeo = new THREE.SphereGeometry(0.012, 8, 8);
  const bMat = new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.05, transparent: true, opacity: 0.75 });
  for (let i = 0; i < 18; i++) {
    const bm = new THREE.Mesh(bGeo, bMat);
    bm.position.set(
      (i % 2 === 0 ? 0.46 : 0.04) + ((i * 13) % 7 - 3) * 0.008,
      0.22 + (i / 18) * 0.75,
      ((i * 7) % 10 - 5) * 0.02,
    );
    bm.userData.phase = i * 0.45;
    bubbleGroup.add(bm);
  }
  bubbleGroup.visible = false;
  group.add(bubbleGroup);

  return {
    group,
    display,
    scaleDisplay,
    voltageKnob,
    beakerRig,
    anodeMesh,
    cathodeGroup,
    cathodeCoatingMesh,
    cathodeCoatingMat,
    cathodeBathPos,
    cathodeScalePos,
    cathodeInspectPos,
    cuBottle,
    znBottle,
    bathDropPos,
    anodeMat,
    bubbleGroup,
    updateState({ metal, voltageV, currentA, powerOn, cathodeOnScale, cathodeLifted, cathodeMassG, progress, timeSec }) {
      const hex = metal === 'copper' ? 0xc87533 : 0xa6b1bc;
      anodeMat.color.setHex(hex);
      cathodeCoatingMat.color.setHex(hex);
      const coatOpacity = THREE.MathUtils.clamp(progress * 1.1, 0, 1);
      cathodeCoatingMat.opacity = coatOpacity;
      // Fresh, still-wet deposit catches the light — glow strongest while inspecting.
      cathodeCoatingMat.emissive.setHex(hex);
      cathodeCoatingMat.emissiveIntensity = cathodeLifted ? coatOpacity * 0.55 : coatOpacity * 0.16;
      clipCathodeGroup.position.y = cathodeOnScale ? 1.56 : 1.36;

      const vFrac = THREE.MathUtils.clamp((voltageV - 1.5) / 10.5, 0, 1);
      voltageKnob.rotation.y = -Math.PI * 0.7 + vFrac * Math.PI * 1.4;

      const liqColor = new THREE.Color(metal === 'copper' ? '#0284c7' : '#dbeafe');
      beakerRig.setLiquidState(liqColor, metal === 'copper' ? 0.72 : 0.36, 0.72);

      bubbleGroup.visible = powerOn && !cathodeOnScale && !cathodeLifted && currentA > 0.01;
      if (bubbleGroup.visible) {
        bubbleGroup.children.forEach((child) => {
          const p = child.userData.phase as number;
          child.position.y = 0.22 + (((timeSec * 0.55 + p) % 1.0) * 0.72);
        });
      }

      display.update({
        key: `${voltageV.toFixed(1)}_${currentA.toFixed(2)}_${powerOn}_${metal}`,
        header: `DC SUPPLY · ${metal.toUpperCase()} BATH`,
        primaryValue: `${voltageV.toFixed(2)}`,
        primaryUnit: 'V',
        secondaryLine: `CURRENT: ${currentA.toFixed(2)} A   ${powerOn ? 'OUTPUT ON' : 'STANDBY'}`,
        accentColor: powerOn ? '#38bdf8' : '#94a3b8',
      });

      scaleDisplay.update({
        key: `${cathodeOnScale}_${cathodeMassG.toFixed(4)}`,
        header: 'PRECISION BALANCE · 0.1 mg',
        primaryValue: cathodeOnScale ? cathodeMassG.toFixed(4) : '0.0000',
        primaryUnit: 'g',
        secondaryLine: cathodeOnScale ? 'CATHODE PLATE MASS (W)' : 'PLACE CATHODE TO WEIGH',
        accentColor: cathodeOnScale ? '#34d399' : '#94a3b8',
      });
    },
    dispose() {
      display.dispose();
      scaleDisplay.dispose();
    },
  };
}

/**
 * Exp 6: Phenol-Formaldehyde Resin (Bakelite) Bench + Pourable Reagents + Stirrable Rod
 */
export interface PhenolResinRig {
  group: THREE.Group;
  beakerRig: ReturnType<typeof createBeaker>;
  glassRod: THREE.Mesh;
  resinMass: THREE.Mesh;
  tempDisplay: InstrumentDisplayCanvas;
  aceticBottle: THREE.Group;
  formalinBottle: THREE.Group;
  hclDropper: THREE.Group;
  beakerDropPos: THREE.Vector3;
  rodHomePos: THREE.Vector3;
  updateState: (opts: {
    tempC: number;
    progress: number;
    volFrac: number;
    running: boolean;
    rodDragged: boolean;
    timeSec: number;
  }) => void;
  dispose: () => void;
}

export function createPhenolResinRig(opts: MaterialFactoryOptions): PhenolResinRig {
  const group = new THREE.Group();
  group.name = 'PhenolResinRig';

  const tray = new THREE.Mesh(
    new THREE.BoxGeometry(1.65, 0.08, 1.45),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.08 }),
  );
  tray.position.set(0, 0.04, 0);
  tray.receiveShadow = true;
  group.add(tray);

  const beakerRig = createBeaker(opts, 1.25, '100 mL');
  beakerRig.group.position.set(0, 0.08, 0);
  beakerRig.stirBar.visible = false;
  group.add(beakerRig.group);

  const beakerDropPos = new THREE.Vector3(0, 1.15, 0);
  const rodHomePos = new THREE.Vector3(0.08, 0.85, 0);

  const glassMat = createBorosilicateGlassMaterial(opts);
  const glassRod = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.55, 14), glassMat);
  glassRod.position.copy(rodHomePos);
  glassRod.rotation.z = -0.18;
  group.add(glassRod);

  const resinMass = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.24, 1),
    new THREE.MeshStandardMaterial({ color: 0xdb4b7c, roughness: 0.42, metalness: 0.04 }),
  );
  resinMass.position.set(0, 0.14, 0);
  resinMass.scale.set(1.1, 0.55, 1.0);
  resinMass.visible = false;
  beakerRig.group.add(resinMass);

  // 3 Interactive reagent vessels around the tray
  const aceticBottle = createReagentTransferVessel(
    opts,
    'GL. ACETIC',
    '5 mL Acid',
    '#0284c7',
    0xe0f2fe,
    'add_acetic',
    'Drag Glacial Acetic Acid over beaker to pour',
  );
  aceticBottle.position.set(-1.55, 0, 0.65);
  group.add(aceticBottle);

  const formalinBottle = createReagentTransferVessel(
    opts,
    'FORMALIN',
    '2.5 mL HCHO',
    '#0d9488',
    0xe2f1f8,
    'add_formalin',
    'Drag 40% Formalin over beaker to pour',
  );
  formalinBottle.position.set(-0.92, 0, -0.88);
  group.add(formalinBottle);

  const hclDropper = createDropperBottle(
    opts,
    'Conc. HCl',
    'Catalyst',
    '#dc2626',
    0xfef2f2,
    'add_hcl',
    'Drag Conc. HCl dropper over beaker to initiate condensation',
  );
  hclDropper.position.set(0.85, 0, 0.92);
  group.add(hclDropper);

  // Benchtop digital thermocouple monitor
  const meter = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 0.36, 0.82),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45 }),
  );
  meter.position.set(1.55, 0.18, -0.58);
  meter.castShadow = true;
  group.add(meter);

  const tempDisplay = new InstrumentDisplayCanvas(opts.maxAnisotropy);
  const lcd = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 0.32),
    new THREE.MeshBasicMaterial({ map: tempDisplay.texture }),
  );
  lcd.position.set(1.55, 0.37, -0.50);
  lcd.rotation.x = -Math.PI / 2 + 0.12;
  group.add(lcd);

  return {
    group,
    beakerRig,
    glassRod,
    resinMass,
    tempDisplay,
    aceticBottle,
    formalinBottle,
    hclDropper,
    beakerDropPos,
    rodHomePos,
    updateState({ tempC, progress, volFrac, running, rodDragged, timeSec }) {
      const col = new THREE.Color('#f4ebe1').lerp(new THREE.Color('#e05d87'), Math.pow(progress, 0.75));
      beakerRig.setLiquidState(col, volFrac <= 0.01 ? 0 : 0.45 + progress * 0.45, volFrac);

      resinMass.visible = progress > 0.25 && volFrac > 0.05;
      const pScale = THREE.MathUtils.clamp((progress - 0.25) / 0.75, 0.05, 1.0);
      resinMass.scale.set(1.15 * pScale, 0.58 * pScale, 1.05 * pScale);

      if (running && !rodDragged) {
        glassRod.position.x = 0.08 * Math.cos(timeSec * 3.8);
        glassRod.position.z = 0.08 * Math.sin(timeSec * 3.8);
      }

      tempDisplay.update({
        key: `${tempC.toFixed(1)}_${Math.round(progress * 100)}_${volFrac.toFixed(2)}`,
        header: 'EXOTHERM PROBE · BAKELITE',
        primaryValue: tempC.toFixed(1),
        primaryUnit: '°C',
        secondaryLine: `POLYMERIZATION: ${Math.round(progress * 100)}%`,
        accentColor: tempC > 55 ? '#fb7185' : '#38bdf8',
      });
    },
    dispose() {
      tempDisplay.dispose();
    },
  };
}

/**
 * Exp 10: CdTe Quantum Dots Synthesis (Sliding Ultrasonic Horn + Centrifuge + UV Lamp + Precursor Vessels)
 */
export interface QuantumDotsRig {
  group: THREE.Group;
  beakerRig: ReturnType<typeof createBeaker>;
  hornGroup: THREE.Group;
  uvLampGroup: THREE.Group;
  centrifugeGroup: THREE.Group;
  rotor: THREE.Group;
  uvLight: THREE.PointLight;
  display: InstrumentDisplayCanvas;
  teBottle: THREE.Group;
  cdBottle: THREE.Group;
  beakerDropPos: THREE.Vector3;
  updateState: (opts: {
    step: string;
    uvOn: boolean;
    centrifugeRpm: number;
    emissionNm: number;
    diameterNm: number;
    volFrac: number;
    cdAdded: boolean;
    timeSec: number;
    delta: number;
  }) => void;
  dispose: () => void;
}

export function createQuantumDotsRig(opts: MaterialFactoryOptions): QuantumDotsRig {
  const group = new THREE.Group();
  group.name = 'QuantumDotsRig';

  const steelMat = new THREE.MeshPhysicalMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.22 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.38, metalness: 0.1 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48 });

  const standBase = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.95), darkMat);
  standBase.position.set(-1.1, 0.04, 0);
  standBase.receiveShadow = true;
  group.add(standBase);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.55, 16), steelMat);
  post.position.set(-1.52, 1.32, -0.24);
  group.add(post);

  // Sliding ultrasonic horn group (y = 0 immersed in beaker, y = 0.56 lifted out)
  const hornGroup = new THREE.Group();
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.12, 14), darkMat);
  collar.position.set(-1.52, 1.92, -0.24);
  hornGroup.add(collar);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.56, 12), steelMat);
  arm.rotation.z = Math.PI / 2;
  arm.rotation.y = -0.46;
  arm.position.set(-1.28, 1.92, -0.12);
  hornGroup.add(arm);

  const transducer = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.56, 20), darkMat);
  transducer.position.set(-1.05, 1.92, 0);
  hornGroup.add(transducer);

  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.032, 0.98, 16), steelMat);
  horn.position.set(-1.05, 1.18, 0);
  hornGroup.add(horn);
  group.add(hornGroup);

  const beakerRig = createBeaker(opts, 1.05, '50 mL');
  beakerRig.group.position.set(-1.05, 0.08, 0);
  beakerRig.stirBar.visible = false;
  group.add(beakerRig.group);

  const beakerDropPos = new THREE.Vector3(-1.05, 1.08, 0);

  // Precursor bottles
  const teBottle = createReagentTransferVessel(
    opts,
    'Te + NaOH',
    '5 M Precursor',
    '#0f766e',
    0xcbd5e1,
    'add_te_precursor',
    'Drag Te + 5 M NaOH flask over beaker to pour',
  );
  teBottle.position.set(-2.3, 0, 0.72);
  group.add(teBottle);

  const cdBottle = createReagentTransferVessel(
    opts,
    'CdSO₄+EDTA',
    '0.1 M Precursor',
    '#0284c7',
    0xdbeafe,
    'add_cd_precursor',
    'Drag CdSO₄–EDTA flask over beaker to pour',
  );
  cdBottle.position.set(-0.05, 0, 0.85);
  group.add(cdBottle);

  // Interactive 365 nm UV lamp bar
  const uvLampGroup = new THREE.Group();
  uvLampGroup.position.set(-1.05, 1.48, -0.45);
  const uvLamp = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.16), darkMat);
  uvLampGroup.add(uvLamp);
  const uvBulb = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.025, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x6d28d9, emissive: 0x6d28d9, emissiveIntensity: 0.2 }),
  );
  uvBulb.position.y = -0.04;
  uvLampGroup.add(uvBulb);
  registerInteractive(uvLampGroup, 'qd_uv_toggle', '365 nm UV Inspection Lamp', 'Click to toggle UV fluorescence lamp');
  group.add(uvLampGroup);

  const uvLight = new THREE.PointLight(0x8b5cf6, 0, 3.2, 2);
  uvLight.position.set(-1.05, 1.35, -0.28);
  group.add(uvLight);

  // Right: High-Speed Benchtop Centrifuge
  const centrifugeGroup = new THREE.Group();
  centrifugeGroup.position.set(1.45, 0, -0.05);
  const centBody = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.82, 0.72, 28), bodyMat);
  centBody.position.y = 0.36;
  centBody.castShadow = true;
  centBody.receiveShadow = true;
  centrifugeGroup.add(centBody);

  const rotor = new THREE.Group();
  rotor.position.y = 0.73;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 24), darkMat);
  rotor.add(hub);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.1, 12), steelMat);
    cap.position.set(Math.cos(a) * 0.36, 0.04, Math.sin(a) * 0.36);
    rotor.add(cap);
  }
  centrifugeGroup.add(rotor);

  const centPanel = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.44, 0.34), darkMat);
  centPanel.position.set(0, 0.26, 0.72);
  centPanel.castShadow = true;
  centrifugeGroup.add(centPanel);

  const display = new InstrumentDisplayCanvas(opts.maxAnisotropy);
  const lcd = new THREE.Mesh(
    new THREE.PlaneGeometry(0.88, 0.28),
    new THREE.MeshBasicMaterial({ map: display.texture }),
  );
  lcd.position.set(0, 0.28, 0.895);
  centrifugeGroup.add(lcd);
  registerInteractive(centrifugeGroup, 'qd_centrifuge_toggle', '5000 RPM Centrifuge', 'Click to start/stop 5000 RPM separation spin');
  group.add(centrifugeGroup);

  return {
    group,
    beakerRig,
    hornGroup,
    uvLampGroup,
    centrifugeGroup,
    rotor,
    uvLight,
    display,
    teBottle,
    cdBottle,
    beakerDropPos,
    updateState({ step, uvOn, centrifugeRpm, emissionNm, diameterNm, volFrac, cdAdded, delta }) {
      const t = THREE.MathUtils.clamp((diameterNm - 2.1) / 2.3, 0, 1);
      const qdCol = uvOn && cdAdded
        ? new THREE.Color(emissionNm < 560 ? '#22c55e' : emissionNm < 600 ? '#eab308' : '#ef4444')
        : new THREE.Color(cdAdded ? '#52525b' : '#cbd5e1').lerp(new THREE.Color('#7f1d1d'), cdAdded ? t : 0);

      beakerRig.setLiquidState(qdCol, volFrac <= 0.01 ? 0 : uvOn && cdAdded ? 0.9 : cdAdded ? 0.76 : 0.48, volFrac);
      if (uvOn && cdAdded) {
        beakerRig.liquidMaterial.emissive.copy(qdCol);
        beakerRig.liquidMaterial.emissiveIntensity = 0.82;
      } else {
        beakerRig.liquidMaterial.emissive.setHex(0x000000);
        beakerRig.liquidMaterial.emissiveIntensity = 0;
      }

      (uvBulb.material as THREE.MeshStandardMaterial).emissiveIntensity = uvOn ? 1.5 : 0.2;
      uvLight.intensity = uvOn ? 2.4 : 0;
      if (centrifugeRpm > 0) {
        rotor.rotation.y += delta * (centrifugeRpm / 220);
      }

      display.update({
        key: `${step}_${centrifugeRpm}_${Math.round(emissionNm)}_${uvOn}_${volFrac.toFixed(2)}`,
        header: `QD SYNTHESIS · ${step.toUpperCase()}`,
        primaryValue: `${Math.round(emissionNm)}`,
        primaryUnit: 'nm',
        secondaryLine: `D=${diameterNm.toFixed(2)} nm   SPIN=${centrifugeRpm} rpm`,
        accentColor: uvOn ? '#a78bfa' : '#38bdf8',
      });
    },
    dispose() {
      display.dispose();
    },
  };
}

/**
 * Exp 7: Tactile Rotating Turntable + Atom/Bond Inspection Rig
 */
export interface MoleculeRig {
  group: THREE.Group;
  turntableGroup: THREE.Group;
}

export function createMoleculeModelRig(
  spec: MoleculeSpec,
  representation: 'ball_stick' | 'space_fill',
): MoleculeRig {
  const group = new THREE.Group();
  group.name = 'MoleculeRig';

  const pedestalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.65 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.1, 32), pedestalMat);
  base.position.y = 0.05;
  base.receiveShadow = true;
  group.add(base);

  const turntableGroup = new THREE.Group();
  const dialRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.76, 0.78, 0.06, 32),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.32, metalness: 0.7 }),
  );
  dialRing.position.y = 0.12;
  registerInteractive(dialRing, 'mol_turntable', 'Molecular Turntable Base', 'Drag turntable horizontally to spin molecule');
  turntableGroup.add(dialRing);

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.05, 0.75, 16),
    new THREE.MeshPhysicalMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.2 }),
  );
  stem.position.y = 0.45;
  turntableGroup.add(stem);

  const molGroup = new THREE.Group();
  molGroup.position.set(0, 1.55, 0);
  turntableGroup.add(molGroup);
  group.add(turntableGroup);

  const cpkColors: Record<string, number> = {
    C: 0x27272a,
    H: 0xf1f5f9,
    O: 0xdc2626,
    N: 0x2563eb,
  };
  const elementNames: Record<string, string> = {
    C: 'Carbon (C)',
    H: 'Hydrogen (H)',
    O: 'Oxygen (O)',
    N: 'Nitrogen (N)',
  };
  const radii: Record<string, number> =
    representation === 'space_fill'
      ? { C: 0.44, H: 0.28, O: 0.4, N: 0.42 }
      : { C: 0.2, H: 0.12, O: 0.22, N: 0.22 };

  const mats: Record<string, THREE.MeshPhysicalMaterial> = {};
  (['C', 'H', 'O', 'N'] as const).forEach((el) => {
    mats[el] = new THREE.MeshPhysicalMaterial({
      color: cpkColors[el],
      roughness: 0.24,
      metalness: 0.08,
      clearcoat: 0.65,
    });
  });

  const sphereGeo = new THREE.SphereGeometry(1, 22, 18);
  spec.atoms.forEach((atom) => {
    const m = new THREE.Mesh(sphereGeo, mats[atom.element]);
    const r = radii[atom.element] ?? 0.2;
    m.scale.setScalar(r);
    m.position.set(atom.pos[0], atom.pos[1], atom.pos[2]);
    m.castShadow = true;
    const tag = atom.label ? ` · ${atom.label}` : '';
    registerInteractive(
      m,
      `atom_${atom.id}`,
      `${elementNames[atom.element] ?? atom.element}${tag}`,
      `Atom #${atom.id + 1} (${atom.pos.map((v) => v.toFixed(2)).join(', ')}) · Click or drag turntable`,
    );
    molGroup.add(m);
  });

  if (representation === 'ball_stick') {
    const bondMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.45 });
    const up = new THREE.Vector3(0, 1, 0);
    const dir = new THREE.Vector3();
    const perp = new THREE.Vector3();

    spec.bonds.forEach((b, bIdx) => {
      const pa = new THREE.Vector3(...spec.atoms[b.a].pos);
      const pb = new THREE.Vector3(...spec.atoms[b.b].pos);
      dir.subVectors(pb, pa);
      const len = dir.length();
      if (len < 0.001) return;
      const mid = pa.clone().add(pb).multiplyScalar(0.5);
      const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());

      const count = b.order >= 1.5 ? 2 : 1;
      perp.set(0, 0, 1).cross(dir).normalize();
      if (perp.lengthSq() < 0.01) perp.set(1, 0, 0);

      const bondName =
        b.order === 2 ? 'Double Covalent Bond (=)' : b.order === 1.5 ? 'Aromatic π Bond' : 'Single Covalent Bond (–)';
      const lenAngstrom = (len * 1.92).toFixed(2);
      const elA = spec.atoms[b.a].element;
      const elB = spec.atoms[b.b].element;

      for (let k = 0; k < count; k++) {
        const cyl = new THREE.Mesh(
          new THREE.CylinderGeometry(count === 2 ? 0.036 : 0.052, count === 2 ? 0.036 : 0.052, len, 10),
          bondMat,
        );
        const offset = count === 2 ? (k === 0 ? 0.055 : -0.055) : 0;
        cyl.position.copy(mid).addScaledVector(perp, offset);
        cyl.quaternion.copy(quat);
        cyl.castShadow = true;
        registerInteractive(
          cyl,
          `bond_${bIdx}`,
          `${elA}–${elB} ${bondName}`,
          `Estimated bond length ${lenAngstrom} Å · Order ${b.order}`,
        );
        molGroup.add(cyl);
      }
    });
  }

  return { group, turntableGroup };
}
