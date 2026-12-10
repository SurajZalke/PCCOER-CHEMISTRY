import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getExperimentMeta } from '../data/experiments';
import { MOLECULES } from '../data/molecules';
import {
  COLORIMETER_FILTERS_NM,
  computeColorimeterReadings,
  computeElectroplatingStats,
  computeExp3Ph,
  computeExp5Conductance,
  getVesselLiquidAppearance,
} from '../simulation/chemistryEngine';
import {
  ActiveDragInfo,
  ExperimentId,
  InteractiveHitInfo,
  LabAction,
  MoleculeKey,
  SimulationState,
} from '../types/lab';
import {
  BuretteRig,
  BurnerStationRig,
  CompactBalanceRig,
  createBeaker,
  createBuretteAssembly,
  createBurnerStationRig,
  createCompactBalanceRig,
  createConicalFlask,
  createDropperBottle,
  createDropZoneIndicator,
  createLabEnvironmentArchitecture,
  createMagneticStirrer,
  createPipetteStandRig,
  createReagentTransferVessel,
  createRetortStand,
  createVolumetricPipetteRig,
  DragDropZone,
  DraggableMeta,
  registerDraggable,
  VesselLiquidRig,
  VolumetricPipetteRig,
} from './apparatus/commonLab';
import {
  CoalAnalysisRig,
  ColorimeterRig,
  ConductometerRig,
  createCoalAnalysisRig,
  createColorimeterRig,
  createConductometerRig,
  createElectroplatingRig,
  createMoleculeModelRig,
  createPhenolResinRig,
  createPHMeterRig,
  createQuantumDotsRig,
  ElectroplatingRig,
  MoleculeRig,
  PhenolResinRig,
  PHMeterRig,
  QuantumDotsRig,
} from './apparatus/instruments';
import { detectSoftwareWebGL, MaterialFactoryOptions } from './materials';

const _pointer = new THREE.Vector2();
const _targetCamPos = new THREE.Vector3();
const _targetCtrl = new THREE.Vector3();
const _dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _dragHit = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _projVec = new THREE.Vector3();
const _containerBox = new THREE.Box3();
const _stationBox = new THREE.Box3();
const _containerSize = new THREE.Vector3();
const _stationSize = new THREE.Vector3();
const _stockLiquidColor = new THREE.Color('#cce7f8');

function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.geometry?.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (!m) return;
        const std = m as THREE.MeshStandardMaterial;
        std.map?.dispose();
        std.roughnessMap?.dispose();
        std.normalMap?.dispose();
        m.dispose();
      });
    }
  });
}

export interface SceneCallbacks {
  onLabAction: (action: LabAction) => void;
  onHoverChange: (info: InteractiveHitInfo | null) => void;
  onActiveDragChange?: (info: ActiveDragInfo | null) => void;
  onContextLost?: (lost: boolean) => void;
}

export class LabSceneController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private matOpts: MaterialFactoryOptions;
  private startMs = performance.now();
  private lastFrameMs = performance.now();
  private raycaster = new THREE.Raycaster();
  private callbacks: SceneCallbacks;

  private experimentGroup = new THREE.Group();
  private currentExpId: ExperimentId | null = null;
  private currentExp1Part: 'standardization' | 'sample' | null = null;
  private currentMolKey: MoleculeKey | null = null;
  private currentMolRep: 'ball_stick' | 'space_fill' | null = null;

  // Active experiment sub-rigs
  private buretteRig: BuretteRig | null = null;
  private vesselRig: VesselLiquidRig | null = null;
  private sourceBeakerRig: VesselLiquidRig | null = null;
  private balanceRig: CompactBalanceRig | null = null;
  private burnerRig: BurnerStationRig | null = null;
  private pipetteRig: VolumetricPipetteRig | null = null;
  private pipetteMeta: DraggableMeta | null = null;
  private vesselMeta: DraggableMeta | null = null;
  private sourceBeakerMeta: DraggableMeta | null = null;
  private cuvetteMeta: DraggableMeta | null = null;
  private crucibleMeta: DraggableMeta | null = null;
  private crucibleLidMeta: DraggableMeta | null = null;
  private cathodeMeta: DraggableMeta | null = null;
  private stirrerRig: ReturnType<typeof createMagneticStirrer> | null = null;
  private phRig: PHMeterRig | null = null;
  private condRig: ConductometerRig | null = null;
  private colorimeterRig: ColorimeterRig | null = null;
  private coalRig: CoalAnalysisRig | null = null;
  // Ramp temperature shown on the furnace LCD so it counts up/down realistically.
  private furnaceDisplayTempC = 25;
  private electroRig: ElectroplatingRig | null = null;
  private resinRig: PhenolResinRig | null = null;
  private qdRig: QuantumDotsRig | null = null;
  private molRig: MoleculeRig | null = null;

  // Dynamic station coordinates & drop-zone position refs synced in updateFrame
  private cuvettePourZones: DragDropZone[] = [];
  private flaskPourZones: DragDropZone[] = [];
  private pipetteZones: DragDropZone[] = [];
  private stationZoneLinks: Array<{ zone: DragDropZone; anchor: THREE.Vector3; offset?: THREE.Vector3 }> = [];
  private stirrerPlatePos = new THREE.Vector3();
  private beakerPadPos = new THREE.Vector3();
  private burnerGauzePos = new THREE.Vector3();
  private balancePanPos = new THREE.Vector3();
  private pipetteStandPos = new THREE.Vector3();
  private coalPourZone: DragDropZone | null = null;
  private lidCrucibleZone: DragDropZone | null = null;
  private trackedDraggables: DraggableMeta[] = [];

  // Pooled 3D drop target rings & liquid pour stream droplets
  private dropRingPool: THREE.Mesh[] = [];
  private pourGroup = new THREE.Group();
  private pourDroplets: THREE.Mesh[] = [];
  private pourMat: THREE.MeshPhysicalMaterial;

  // Pointer & Drag-Drop Physics State
  private activeDrag: DraggableMeta | null = null;
  private dragMoved = false;
  private pointerDownClient = { x: 0, y: 0 };
  private dragStartNorm = 0;
  private dragStartY = 0;
  private lastStirAngle = 0;
  private activeZone: DragDropZone | null = null;
  private pourHoldTime = 0;
  private pourTriggered = false;
  private manualRodActive = false;
  private dragPlaneAnchor = new THREE.Vector3();
  private dragGrabOffset = new THREE.Vector3();
  private dragHoverTargetY = 0.24;
  private pipetteSubMode: 'move' | 'volume' | 'undecided' = 'move';
  private pipetteDragStartVol = 0;
  private pipetteLastEmittedVol = 0;
  private pipetteFlowDir: -1 | 0 | 1 = 0;

  // Simulation state mirror
  private stateRef: SimulationState;
  private dropletY = 1.44;
  private camTransitioning = false;
  private lastHoverCheck = 0;
  private lastHoverId: string | null = null;
  private frameId = 0;
  private disposed = false;

  constructor(container: HTMLElement, initialState: SimulationState, callbacks: SceneCallbacks) {
    this.container = container;
    this.stateRef = initialState;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.matOpts = {
      isSoftwareGl: this.isSoftwareGl,
      maxAnisotropy: Math.min(8, this.renderer.capabilities.getMaxAnisotropy()),
    };

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xc4ced9);
    this.scene.fog = new THREE.Fog(0xc4ced9, 13, 28);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    const meta = getExperimentMeta(initialState.experimentId);
    const p0 = meta.cameraPresets[0];
    this.camera.position.set(...p0.position);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...p0.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 1.3;
    this.controls.maxDistance = 11.5;
    this.controls.minPolarAngle = 0.12;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.addEventListener('start', () => {
      this.camTransitioning = false;
    });

    this.raycaster.layers.set(1);

    this.setupLighting();
    const arch = createLabEnvironmentArchitecture(this.matOpts);
    this.scene.add(arch);
    this.scene.add(this.experimentGroup);

    // Pre-allocate drop-zone indicator pool & pour droplet particle pool (zero runtime GC)
    for (let i = 0; i < 4; i++) {
      const ring = createDropZoneIndicator(0.32, 0x0284c7);
      this.dropRingPool.push(ring);
      this.scene.add(ring);
    }

    this.pourMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.06,
      transparent: true,
      opacity: 0.85,
    });
    const dropGeo = new THREE.SphereGeometry(0.022, 10, 10);
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(dropGeo, this.pourMat);
      m.visible = false;
      this.pourDroplets.push(m);
      this.pourGroup.add(m);
    }
    this.scene.add(this.pourGroup);

    this.rebuildExperiment(initialState);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  private setupLighting() {
    const hemi = new THREE.HemisphereLight(0xeef6ff, 0x334155, 0.85);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff7ed, 2.05);
    key.position.set(4.5, 8.2, 5.2);
    key.castShadow = !this.isSoftwareGl;
    key.shadow.mapSize.set(this.isSoftwareGl ? 1024 : 2048, this.isSoftwareGl ? 1024 : 2048);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 22;
    const d = 5.5;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0xe0f2fe, 0.72);
    rim.position.set(-4.5, 4.5, -3.5);
    this.scene.add(rim);
  }

  private clearActiveRigs() {
    this.activeDrag = null;
    this.activeZone = null;
    this.lastHoverId = null;
    this.hideDropRings();
    this.hidePourDroplets();
    this.callbacks.onHoverChange(null);
    this.callbacks.onActiveDragChange?.(null);

    this.balanceRig?.dispose();
    this.phRig?.dispose();
    this.condRig?.dispose();
    this.colorimeterRig?.dispose();
    this.coalRig?.dispose();
    this.electroRig?.dispose();
    this.resinRig?.dispose();
    this.qdRig?.dispose();

    this.buretteRig = null;
    this.vesselRig = null;
    this.sourceBeakerRig = null;
    this.balanceRig = null;
    this.burnerRig = null;
    this.pipetteRig = null;
    this.pipetteMeta = null;
    this.vesselMeta = null;
    this.sourceBeakerMeta = null;
    this.cuvetteMeta = null;
    this.crucibleMeta = null;
    this.crucibleLidMeta = null;
    this.cathodeMeta = null;
    this.stirrerRig = null;
    this.phRig = null;
    this.condRig = null;
    this.colorimeterRig = null;
    this.coalRig = null;
    this.electroRig = null;
    this.resinRig = null;
    this.qdRig = null;
    this.molRig = null;

    this.cuvettePourZones = [];
    this.flaskPourZones = [];
    this.pipetteZones = [];
    this.stationZoneLinks = [];
    this.coalPourZone = null;
    this.lidCrucibleZone = null;
    this.trackedDraggables = [];
    this.pipetteFlowDir = 0;

    while (this.experimentGroup.children.length > 0) {
      const child = this.experimentGroup.children[0];
      this.experimentGroup.remove(child);
      disposeObject3D(child);
    }
  }

  public setThemeMode(isDark: boolean) {
    const bgHex = isDark ? 0x0f172a : 0xc4ced9;
    this.scene.background = new THREE.Color(bgHex);
    if (this.scene.fog && this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.setHex(bgHex);
    }
    this.renderer.toneMappingExposure = isDark ? 1.12 : 1.06;
  }

  private registerPourBottle(
    obj: THREE.Group,
    targetId: string,
    label: string,
    hint: string,
    pourColor: number,
    dropZone: DragDropZone,
    hoverY = 1.65,
  ) {
    const meta: DraggableMeta = {
      dragKind: 'bottle_pour',
      root: obj,
      targetId,
      label,
      hint,
      homePos: obj.position.clone(),
      homeRot: obj.rotation.clone(),
      restY: obj.position.y,
      hoverY,
      tiltRad: 0.92,
      pourColor,
      dropZones: [dropZone],
      onTapAction: dropZone.action,
    };
    registerDraggable(obj, meta);
    this.trackedDraggables.push(meta);
  }

  public rebuildExperiment(state: SimulationState) {
    this.clearActiveRigs();
    this.currentExpId = state.experimentId;
    this.currentExp1Part = state.exp1Part;
    const id = state.experimentId;

    if (id === 'exp1_hardness' || id === 'exp2_alkalinity') {
      const stand = createRetortStand(2.65);
      this.experimentGroup.add(stand);

      const stirrer = createMagneticStirrer();
      stirrer.group.position.set(0.2, 0.125, 0.05);
      this.stirrerRig = stirrer;
      this.experimentGroup.add(stirrer.group);

      const burette = createBuretteAssembly(this.matOpts);
      burette.group.position.set(0.2, 0, 0.05);
      this.buretteRig = burette;
      this.experimentGroup.add(burette.group);

      this.stirrerPlatePos.set(0.2, 0.365, 0.0);
      this.beakerPadPos.set(-1.18, 0.02, 0.72);
      this.burnerGauzePos.set(-1.92, 0.5, 0.12);
      this.balancePanPos.set(1.68, 0.29, -0.44);
      this.pipetteStandPos.set(-0.88, 0.22, -0.55);

      // Station 2: Compact Top-Loading Digital Balance (Right Rear) — displaceable on bench
      const balance = createCompactBalanceRig(this.matOpts, 'TOP-LOAD BALANCE · 0.01 g');
      balance.group.position.set(1.68, 0, -0.38);
      this.balanceRig = balance;
      this.experimentGroup.add(balance.group);
      registerDraggable(balance.group, {
        dragKind: 'bench_prop',
        root: balance.group,
        targetId: 'bench_balance',
        label: 'Digital Top-Load Balance',
        hint: 'Drag across benchtop to reposition Balance station',
        homePos: balance.group.position.clone(),
        homeRot: new THREE.Euler(),
        restY: 0,
        linkedPosRef: this.balancePanPos,
        linkedOffset: new THREE.Vector3(0, 0.29, -0.06),
      });

      // Station 3: Bunsen Burner + Tripod Warming Station — displaceable on bench
      const burner = createBurnerStationRig();
      burner.group.position.set(-1.92, 0, 0.12);
      this.burnerRig = burner;
      this.experimentGroup.add(burner.group);
      registerDraggable(burner.group, {
        dragKind: 'bench_prop',
        root: burner.group,
        targetId: 'bench_burner',
        label: 'Bunsen Burner & Tripod',
        hint: 'Drag across benchtop to reposition Heating station',
        homePos: burner.group.position.clone(),
        homeRot: new THREE.Euler(),
        restY: 0,
        linkedPosRef: this.burnerGauzePos,
        linkedOffset: new THREE.Vector3(0, 0.5, 0),
      });

      // Station 4: Ceramic Sample Prep Pad + Pipette Cradle Stand — displaceable on bench
      const prepPad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.44, 0.02, 24),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }),
      );
      prepPad.position.set(-1.18, 0.01, 0.72);
      prepPad.receiveShadow = true;
      this.experimentGroup.add(prepPad);
      registerDraggable(prepPad, {
        dragKind: 'bench_prop',
        root: prepPad,
        targetId: 'bench_prep_pad',
        label: 'Sample Prep Pad',
        hint: 'Drag across benchtop to reposition prep pad',
        homePos: prepPad.position.clone(),
        homeRot: new THREE.Euler(),
        restY: 0.01,
        linkedPosRef: this.beakerPadPos,
        linkedOffset: new THREE.Vector3(0, 0.01, 0),
      });

      const pipStand = createPipetteStandRig();
      pipStand.group.position.set(-0.88, 0, -0.58);
      this.experimentGroup.add(pipStand.group);
      registerDraggable(pipStand.group, {
        dragKind: 'bench_prop',
        root: pipStand.group,
        targetId: 'bench_pipette_stand',
        label: 'Pipette Cradle Stand',
        hint: 'Drag across benchtop to reposition Pipette stand',
        homePos: pipStand.group.position.clone(),
        homeRot: new THREE.Euler(),
        restY: 0,
        linkedPosRef: this.pipetteStandPos,
        linkedOffset: new THREE.Vector3(0, 0.22, 0.03),
      });

      // Movable 250 mL Conical Flask
      const flask = createConicalFlask(this.matOpts);
      const startFlaskPos =
        state.flaskStation === 'burner'
          ? this.burnerGauzePos
          : state.flaskStation === 'balance'
          ? this.balancePanPos
          : this.stirrerPlatePos;
      flask.group.position.copy(startFlaskPos);
      this.vesselRig = flask;
      this.experimentGroup.add(flask.group);

      const zFlaskStir: DragDropZone = {
        id: 'flask_stirrer',
        label: 'Place Flask on Magnetic Stirrer Plate',
        position: this.stirrerPlatePos.clone(),
        radius: 0.54,
        colliderHalfExtents: new THREE.Vector3(0.52, 0.65, 0.52),
        action: { type: 'place_flask_station', station: 'stirrer' },
      };
      const zFlaskBurn: DragDropZone = {
        id: 'flask_burner',
        label: 'Place Flask on Bunsen Burner Tripod (Warm)',
        position: this.burnerGauzePos.clone(),
        radius: 0.54,
        colliderHalfExtents: new THREE.Vector3(0.5, 0.65, 0.5),
        action: { type: 'place_flask_station', station: 'burner' },
      };
      const zFlaskBal: DragDropZone = {
        id: 'flask_balance',
        label: 'Weigh Conical Flask on Digital Balance',
        position: this.balancePanPos.clone(),
        radius: 0.54,
        colliderHalfExtents: new THREE.Vector3(0.5, 0.65, 0.5),
        action: { type: 'place_flask_station', station: 'balance' },
      };
      this.stationZoneLinks.push(
        { zone: zFlaskBurn, anchor: this.burnerGauzePos },
        { zone: zFlaskBal, anchor: this.balancePanPos },
      );

      const flaskMeta: DraggableMeta = {
        dragKind: 'pick_place',
        root: flask.group,
        targetId: 'titration_flask',
        label: '250 mL Conical Flask',
        hint: 'Drag across benchtop anywhere, or drop onto Stirrer, Burner, or Balance',
        homePos: startFlaskPos.clone(),
        homeRot: new THREE.Euler(),
        restY: 0,
        freeBenchPos: null,
        hoverY: 1.45,
        colliderHalfExtents: new THREE.Vector3(0.4, 0.55, 0.4),
        dropZones: [zFlaskStir, zFlaskBurn, zFlaskBal],
      };
      this.vesselMeta = flaskMeta;
      registerDraggable(flask.group, flaskMeta);

      // Movable 100 mL Stock Sample Beaker (source for volumetric pipette OR pour-over transfer)
      const isStd = state.exp1Part === 'standardization';
      const stockLabel = id === 'exp1_hardness' ? (isStd ? '0.01 M ZnSO₄' : 'Hard H₂O') : 'Alk. H₂O';
      const stockBeaker = createBeaker(this.matOpts, 1.0, '100 mL');
      const startBeakerPos =
        state.sourceBeakerStation === 'burner'
          ? this.burnerGauzePos
          : state.sourceBeakerStation === 'balance'
          ? this.balancePanPos
          : this.beakerPadPos;
      stockBeaker.group.position.copy(startBeakerPos);
      stockBeaker.stirBar.visible = false;
      this.sourceBeakerRig = stockBeaker;
      this.experimentGroup.add(stockBeaker.group);

      const flaskPourZone: DragDropZone = {
        id: 'flask_pour',
        label: `Pour 10 mL ${stockLabel} into Conical Flask`,
        position: startFlaskPos.clone().add(new THREE.Vector3(0, 1.36, 0)),
        radius: 0.58,
        colliderHalfExtents: new THREE.Vector3(0.45, 0.55, 0.45),
        action: { type: 'trigger', targetId: 'add_sample' },
      };
      this.flaskPourZones.push(flaskPourZone);

      const zBeakerPad: DragDropZone = {
        id: 'beaker_pad',
        label: 'Return Stock Beaker to Prep Pad',
        position: this.beakerPadPos.clone(),
        radius: 0.52,
        colliderHalfExtents: new THREE.Vector3(0.48, 0.6, 0.48),
        action: { type: 'place_source_beaker_station', station: 'prep_pad' },
      };
      const zBeakerBal: DragDropZone = {
        id: 'beaker_balance',
        label: 'Weigh Stock Beaker on Digital Balance',
        position: this.balancePanPos.clone(),
        radius: 0.54,
        colliderHalfExtents: new THREE.Vector3(0.5, 0.65, 0.5),
        action: { type: 'place_source_beaker_station', station: 'balance' },
      };
      const zBeakerBurn: DragDropZone = {
        id: 'beaker_burner',
        label: 'Warm Stock Beaker on Bunsen Burner',
        position: this.burnerGauzePos.clone(),
        radius: 0.54,
        colliderHalfExtents: new THREE.Vector3(0.5, 0.65, 0.5),
        action: { type: 'place_source_beaker_station', station: 'burner' },
      };
      this.stationZoneLinks.push(
        { zone: zBeakerPad, anchor: this.beakerPadPos },
        { zone: zBeakerBal, anchor: this.balancePanPos },
        { zone: zBeakerBurn, anchor: this.burnerGauzePos },
      );

      const beakerMeta: DraggableMeta = {
        dragKind: 'pick_place',
        root: stockBeaker.group,
        targetId: 'add_sample',
        label: `Stock Sample Beaker (${stockLabel})`,
        hint: 'Drag anywhere on benchtop, Balance/Burner, or pour into Flask',
        homePos: startBeakerPos.clone(),
        homeRot: new THREE.Euler(),
        restY: 0,
        freeBenchPos: null,
        hoverY: 1.5,
        tiltRad: 0.9,
        pourColor: 0xdbeafe,
        colliderHalfExtents: new THREE.Vector3(0.36, 0.48, 0.36),
        dropZones: [zBeakerPad, zBeakerBal, zBeakerBurn, flaskPourZone],
        onTapAction: { type: 'dock_pipette', location: 'beaker' },
      };
      this.sourceBeakerMeta = beakerMeta;
      registerDraggable(stockBeaker.group, beakerMeta);
      this.trackedDraggables.push(beakerMeta);

      // 3D Volumetric Pipette (10 mL Class-A)
      const pipette = createVolumetricPipetteRig(this.matOpts, 10);
      const startPipPos =
        state.pipetteLocation === 'beaker'
          ? startBeakerPos.clone().add(new THREE.Vector3(0, 0.16, 0))
          : state.pipetteLocation === 'flask'
          ? startFlaskPos.clone().add(new THREE.Vector3(0, 0.62, 0))
          : this.pipetteStandPos.clone();
      pipette.group.position.copy(startPipPos);
      this.pipetteRig = pipette;
      this.experimentGroup.add(pipette.group);

      const pipStandZone: DragDropZone = {
        id: 'pip_stand',
        label: 'Rest Pipette in Cradle Stand',
        position: this.pipetteStandPos.clone(),
        radius: 0.48,
        colliderHalfExtents: new THREE.Vector3(0.42, 0.65, 0.42),
        action: { type: 'dock_pipette', location: 'stand' },
      };
      this.stationZoneLinks.push({ zone: pipStandZone, anchor: this.pipetteStandPos });
      const pipBeakerZone: DragDropZone = {
        id: 'pip_beaker',
        label: `Insert Pipette into ${stockLabel} Beaker to Draw`,
        position: startBeakerPos.clone().add(new THREE.Vector3(0, 0.92, 0)),
        radius: 0.55,
        colliderHalfExtents: new THREE.Vector3(0.45, 0.65, 0.45),
        action: { type: 'dock_pipette', location: 'beaker' },
      };
      const pipFlaskZone: DragDropZone = {
        id: 'pip_flask',
        label: 'Position Pipette over Conical Flask to Dispense',
        position: startFlaskPos.clone().add(new THREE.Vector3(0, 1.38, 0)),
        radius: 0.55,
        colliderHalfExtents: new THREE.Vector3(0.45, 0.65, 0.45),
        action: { type: 'dock_pipette', location: 'flask' },
      };
      this.pipetteZones = [pipStandZone, pipBeakerZone, pipFlaskZone];

      const pipMeta: DraggableMeta = {
        dragKind: 'pipette_move',
        root: pipette.group,
        targetId: 'pipette_body',
        label: '10 mL Volumetric Pipette',
        hint: 'Drag across benchtop, or dock into Stock Beaker / Conical Flask',
        homePos: startPipPos.clone(),
        homeRot: new THREE.Euler(),
        restY: 0.22,
        freeBenchPos: null,
        hoverY: 1.32,
        colliderHalfExtents: new THREE.Vector3(0.22, 0.72, 0.22),
        dropZones: this.pipetteZones,
      };
      this.pipetteMeta = pipMeta;
      registerDraggable(pipette.bodyGroup, pipMeta);

      // Register rubber bulb separately AFTER body so its children override to pipette_bulb
      registerDraggable(pipette.bulbGroup, {
        dragKind: 'pipette_bulb',
        root: pipette.group,
        targetId: 'pipette_bulb',
        label: 'Pipette Suction Bulb (10 mL)',
        hint: 'Drag vertically UP to draw liquid from Beaker, or DOWN to dispense into Flask',
        homePos: startPipPos.clone(),
        homeRot: new THREE.Euler(),
      });

      // Register rotary Burette Stopcock & Stirrer RPM dial
      registerDraggable(burette.stopcockHandle, {
        dragKind: 'rotary_dial',
        root: burette.stopcockHandle,
        targetId: 'burette_stopcock',
        label: 'Burette Stopcock Valve',
        hint: 'Drag horizontally to control drip aperture or click to toggle',
        homePos: burette.stopcockHandle.position.clone(),
        homeRot: burette.stopcockHandle.rotation.clone(),
        sensitivity: 0.008,
        getNorm: () => (this.stateRef.stopcockOpen ? this.stateRef.stopcockAngle : 0),
        onDialChange: (n) => {
          this.callbacks.onLabAction({
            type: 'set_stopcock_angle',
            angle: Number(THREE.MathUtils.clamp(n, 0, 1).toFixed(2)),
            open: n > 0.08,
          });
        },
        onTapAction: { type: 'trigger', targetId: 'burette_stopcock' },
      });

      registerDraggable(stirrer.rpmKnob, {
        dragKind: 'rotary_dial',
        root: stirrer.rpmKnob,
        targetId: 'stirrer_knob',
        label: 'Magnetic Stirrer RPM Dial',
        hint: 'Drag horizontally to set stir speed (0–800 RPM)',
        homePos: stirrer.rpmKnob.position.clone(),
        homeRot: stirrer.rpmKnob.rotation.clone(),
        sensitivity: 0.006,
        getNorm: () => this.stateRef.stirrerRpm / 800,
        onDialChange: (n) => {
          this.callbacks.onLabAction({
            type: 'set_stirrer_rpm',
            rpm: Math.round((THREE.MathUtils.clamp(n, 0, 1) * 800) / 40) * 40,
          });
        },
        onTapAction: { type: 'trigger', targetId: 'stirrer_knob' },
      });

      if (id === 'exp1_hardness') {
        const bufBottle = createDropperBottle(
          this.matOpts,
          'BUFFER',
          'pH 10',
          '#0d9488',
          0xe2f1f8,
          'add_buffer',
          'Drag over Conical Flask to pour 5 mL pH 10 Buffer',
        );
        bufBottle.position.set(-1.62, 0, 1.32);
        this.experimentGroup.add(bufBottle);
        const bufZone: DragDropZone = {
          id: 'flask_buffer',
          label: 'Pour 5 mL pH 10 Buffer into Flask',
          position: startFlaskPos.clone().add(new THREE.Vector3(0, 1.36, 0)),
          radius: 0.56,
          colliderHalfExtents: new THREE.Vector3(0.45, 0.55, 0.45),
          action: { type: 'trigger', targetId: 'add_buffer' },
        };
        this.flaskPourZones.push(bufZone);
        this.registerPourBottle(
          bufBottle,
          'add_buffer',
          'pH 10 Buffer Bottle',
          'Drag over Conical Flask mouth to add 5 mL NH₄Cl–NH₄OH buffer',
          0xe2f1f8,
          bufZone,
          1.78,
        );

        const ebtBottle = createDropperBottle(
          this.matOpts,
          'EBT',
          'Indicator',
          '#7c3aed',
          0x6b21a8,
          'add_indicator',
          'Drag over Conical Flask to dispense 3–4 drops EBT',
        );
        ebtBottle.position.set(1.08, 0, 1.08);
        this.experimentGroup.add(ebtBottle);
        const ebtZone: DragDropZone = {
          id: 'flask_ebt',
          label: 'Add 3–4 drops EBT Indicator',
          position: startFlaskPos.clone().add(new THREE.Vector3(0, 1.36, 0)),
          radius: 0.56,
          colliderHalfExtents: new THREE.Vector3(0.45, 0.55, 0.45),
          action: { type: 'trigger', targetId: 'add_indicator' },
        };
        this.flaskPourZones.push(ebtZone);
        this.registerPourBottle(
          ebtBottle,
          'add_indicator',
          'EBT Indicator Dropper',
          'Drag over Conical Flask mouth to add Eriochrome Black-T',
          0x9333ea,
          ebtZone,
          1.78,
        );
      } else {
        const phenBottle = createDropperBottle(
          this.matOpts,
          'PHEN.',
          'pH 8.3',
          '#db2777',
          0xfce7f3,
          'add_indicator',
          'Drag over Conical Flask to add Phenolphthalein',
        );
        phenBottle.position.set(-1.62, 0, 1.32);
        this.experimentGroup.add(phenBottle);
        const phenZone: DragDropZone = {
          id: 'flask_phen',
          label: 'Add Phenolphthalein Indicator',
          position: startFlaskPos.clone().add(new THREE.Vector3(0, 1.36, 0)),
          radius: 0.56,
          colliderHalfExtents: new THREE.Vector3(0.45, 0.55, 0.45),
          action: { type: 'trigger', targetId: 'add_indicator' },
        };
        this.flaskPourZones.push(phenZone);
        this.registerPourBottle(
          phenBottle,
          'add_indicator',
          'Phenolphthalein Dropper',
          'Drag over Conical Flask mouth to add Phenolphthalein',
          0xf472b6,
          phenZone,
          1.78,
        );

        const moBottle = createDropperBottle(
          this.matOpts,
          'M.O.',
          'pH 4.3',
          '#ea580c',
          0xf59e0b,
          'add_second_indicator',
          'Drag over Conical Flask to add Methyl Orange',
        );
        moBottle.position.set(1.08, 0, 1.08);
        this.experimentGroup.add(moBottle);
        const moZone: DragDropZone = {
          id: 'flask_mo',
          label: 'Add Methyl Orange Indicator',
          position: startFlaskPos.clone().add(new THREE.Vector3(0, 1.36, 0)),
          radius: 0.56,
          colliderHalfExtents: new THREE.Vector3(0.45, 0.55, 0.45),
          action: { type: 'trigger', targetId: 'add_second_indicator' },
        };
        this.flaskPourZones.push(moZone);
        this.registerPourBottle(
          moBottle,
          'add_second_indicator',
          'Methyl Orange Dropper',
          'Drag over Conical Flask mouth to add Methyl Orange',
          0xf59e0b,
          moZone,
          1.78,
        );
      }
    } else if (id === 'exp3_ph_titration' || id === 'exp5_conductometry') {
      const stand = createRetortStand(2.65);
      this.experimentGroup.add(stand);

      const stirrer = createMagneticStirrer();
      stirrer.group.position.set(0.0, 0.125, 0.02);
      this.stirrerRig = stirrer;
      this.experimentGroup.add(stirrer.group);

      const burette = createBuretteAssembly(this.matOpts);
      burette.group.position.set(0.0, 0, 0.02);
      this.buretteRig = burette;
      this.experimentGroup.add(burette.group);

      this.stirrerPlatePos.set(0.0, 0.365, -0.02);
      this.burnerGauzePos.set(-1.55, 0.02, 0.45); // Bench Prep Pad
      this.beakerPadPos.set(-1.42, 0.02, -0.45);
      this.pipetteStandPos.set(-0.88, 0.22, -0.62);

      const prepPad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.44, 0.02, 24),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }),
      );
      prepPad.position.set(-1.55, 0.01, 0.45);
      prepPad.receiveShadow = true;
      this.experimentGroup.add(prepPad);
      registerDraggable(prepPad, {
        dragKind: 'bench_prop',
        root: prepPad,
        targetId: 'bench_prep_pad_3',
        label: 'Bench Prep Pad',
        hint: 'Drag across benchtop to reposition pad',
        homePos: prepPad.position.clone(),
        homeRot: new THREE.Euler(),
        restY: 0.01,
        linkedPosRef: this.burnerGauzePos,
        linkedOffset: new THREE.Vector3(0, 0.01, 0),
      });

      const beaker = createBeaker(this.matOpts, 1.15, '100 mL');
      const startBeakerPos = state.flaskStation === 'burner' ? this.burnerGauzePos : this.stirrerPlatePos;
      beaker.group.position.copy(startBeakerPos);
      this.vesselRig = beaker;
      this.experimentGroup.add(beaker.group);

      const zBeakerPrep3: DragDropZone = {
        id: 'beaker_prep',
        label: 'Move Beaker to Bench Prep Pad',
        position: this.burnerGauzePos.clone(),
        radius: 0.54,
        colliderHalfExtents: new THREE.Vector3(0.5, 0.65, 0.5),
        action: { type: 'place_flask_station', station: 'burner' },
      };
      this.stationZoneLinks.push({ zone: zBeakerPrep3, anchor: this.burnerGauzePos });

      const beakerVesselMeta: DraggableMeta = {
        dragKind: 'pick_place',
        root: beaker.group,
        targetId: 'titration_flask',
        label: '100 mL Titration Beaker',
        hint: 'Drag across benchtop anywhere, or dock on Magnetic Stirrer / Prep Pad',
        homePos: startBeakerPos.clone(),
        homeRot: new THREE.Euler(),
        restY: 0,
        freeBenchPos: null,
        hoverY: 1.45,
        colliderHalfExtents: new THREE.Vector3(0.4, 0.55, 0.4),
        dropZones: [
          {
            id: 'beaker_stirrer',
            label: 'Place Beaker on Magnetic Stirrer Plate',
            position: this.stirrerPlatePos.clone(),
            radius: 0.54,
            colliderHalfExtents: new THREE.Vector3(0.5, 0.65, 0.5),
            action: { type: 'place_flask_station', station: 'stirrer' },
          },
          zBeakerPrep3,
        ],
      };
      this.vesselMeta = beakerVesselMeta;
      registerDraggable(beaker.group, beakerVesselMeta);

      // Acid Stock Beaker + 25 mL Pipette (displaceable across benchtop)
      const stockAcid = createBeaker(this.matOpts, 0.95, 'HCl Stock');
      stockAcid.group.position.copy(this.beakerPadPos);
      stockAcid.stirBar.visible = false;
      this.sourceBeakerRig = stockAcid;
      this.experimentGroup.add(stockAcid.group);
      const stockAcidMeta: DraggableMeta = {
        dragKind: 'pick_place',
        root: stockAcid.group,
        targetId: 'stock_acid_beaker',
        label: 'HCl Stock Beaker',
        hint: 'Drag across benchtop to move Stock Beaker',
        homePos: this.beakerPadPos.clone(),
        homeRot: new THREE.Euler(),
        restY: 0.02,
        freeBenchPos: null,
        colliderHalfExtents: new THREE.Vector3(0.36, 0.48, 0.36),
        dropZones: [],
        onTapAction: { type: 'dock_pipette', location: 'beaker' },
      };
      this.sourceBeakerMeta = stockAcidMeta;
      registerDraggable(stockAcid.group, stockAcidMeta);

      const pipStand = createPipetteStandRig();
      pipStand.group.position.set(-0.88, 0, -0.65);
      this.experimentGroup.add(pipStand.group);
      registerDraggable(pipStand.group, {
        dragKind: 'bench_prop',
        root: pipStand.group,
        targetId: 'bench_pipette_stand_3',
        label: 'Pipette Cradle Stand',
        hint: 'Drag across benchtop to reposition Pipette stand',
        homePos: pipStand.group.position.clone(),
        homeRot: new THREE.Euler(),
        restY: 0,
        linkedPosRef: this.pipetteStandPos,
        linkedOffset: new THREE.Vector3(0, 0.22, 0.03),
      });

      const pipette = createVolumetricPipetteRig(this.matOpts, 25);
      const startPipPos =
        state.pipetteLocation === 'beaker'
          ? this.beakerPadPos.clone().add(new THREE.Vector3(0, 0.16, 0))
          : state.pipetteLocation === 'flask'
          ? startBeakerPos.clone().add(new THREE.Vector3(0, 0.35, 0))
          : this.pipetteStandPos.clone();
      pipette.group.position.copy(startPipPos);
      this.pipetteRig = pipette;
      this.experimentGroup.add(pipette.group);

      const pipStandZone: DragDropZone = {
        id: 'pip_stand',
        label: 'Rest Pipette in Cradle Stand',
        position: this.pipetteStandPos.clone(),
        radius: 0.48,
        colliderHalfExtents: new THREE.Vector3(0.42, 0.65, 0.42),
        action: { type: 'dock_pipette', location: 'stand' },
      };
      this.stationZoneLinks.push({ zone: pipStandZone, anchor: this.pipetteStandPos });
      const pipBeakerZone: DragDropZone = {
        id: 'pip_beaker',
        label: 'Insert Pipette into Acid Stock Beaker to Draw',
        position: this.beakerPadPos.clone().add(new THREE.Vector3(0, 0.88, 0)),
        radius: 0.55,
        colliderHalfExtents: new THREE.Vector3(0.45, 0.65, 0.45),
        action: { type: 'dock_pipette', location: 'beaker' },
      };
      const pipFlaskZone: DragDropZone = {
        id: 'pip_flask',
        label: 'Position Pipette over Titration Beaker to Dispense',
        position: startBeakerPos.clone().add(new THREE.Vector3(0, 1.05, 0)),
        radius: 0.55,
        colliderHalfExtents: new THREE.Vector3(0.45, 0.65, 0.45),
        action: { type: 'dock_pipette', location: 'flask' },
      };
      this.pipetteZones = [pipStandZone, pipBeakerZone, pipFlaskZone];

      const pipMeta: DraggableMeta = {
        dragKind: 'pipette_move',
        root: pipette.group,
        targetId: 'pipette_body',
        label: '25 mL Volumetric Pipette',
        hint: 'Drag across benchtop, or dock into Stock Beaker / Titration Beaker',
        homePos: startPipPos.clone(),
        homeRot: new THREE.Euler(),
        restY: 0.22,
        freeBenchPos: null,
        hoverY: 1.32,
        colliderHalfExtents: new THREE.Vector3(0.22, 0.72, 0.22),
        dropZones: this.pipetteZones,
      };
      this.pipetteMeta = pipMeta;
      registerDraggable(pipette.bodyGroup, pipMeta);
      registerDraggable(pipette.bulbGroup, {
        dragKind: 'pipette_bulb',
        root: pipette.group,
        targetId: 'pipette_bulb',
        label: 'Pipette Suction Bulb (25 mL)',
        hint: 'Drag vertically UP to draw acid, or DOWN to dispense into beaker',
        homePos: startPipPos.clone(),
        homeRot: new THREE.Euler(),
      });

      registerDraggable(burette.stopcockHandle, {
        dragKind: 'rotary_dial',
        root: burette.stopcockHandle,
        targetId: 'burette_stopcock',
        label: 'Burette Stopcock Valve',
        hint: 'Drag horizontally to adjust NaOH drip rate or click to toggle',
        homePos: burette.stopcockHandle.position.clone(),
        homeRot: burette.stopcockHandle.rotation.clone(),
        sensitivity: 0.008,
        getNorm: () => (this.stateRef.stopcockOpen ? this.stateRef.stopcockAngle : 0),
        onDialChange: (n) => {
          this.callbacks.onLabAction({
            type: 'set_stopcock_angle',
            angle: Number(THREE.MathUtils.clamp(n, 0, 1).toFixed(2)),
            open: n > 0.08,
          });
        },
        onTapAction: { type: 'trigger', targetId: 'burette_stopcock' },
      });

      registerDraggable(stirrer.rpmKnob, {
        dragKind: 'rotary_dial',
        root: stirrer.rpmKnob,
        targetId: 'stirrer_knob',
        label: 'Magnetic Stirrer RPM Dial',
        hint: 'Drag horizontally to adjust stir speed (0–800 RPM)',
        homePos: stirrer.rpmKnob.position.clone(),
        homeRot: stirrer.rpmKnob.rotation.clone(),
        sensitivity: 0.006,
        getNorm: () => this.stateRef.stirrerRpm / 800,
        onDialChange: (n) => {
          this.callbacks.onLabAction({
            type: 'set_stirrer_rpm',
            rpm: Math.round((THREE.MathUtils.clamp(n, 0, 1) * 800) / 40) * 40,
          });
        },
        onTapAction: { type: 'trigger', targetId: 'stirrer_knob' },
      });

      if (id === 'exp3_ph_titration') {
        const phRig = createPHMeterRig(this.matOpts);
        phRig.electrodeGroup.position.y = state.electrodeImmersed ? 0 : 0.68;
        this.phRig = phRig;
        this.experimentGroup.add(phRig.group);

        registerDraggable(phRig.electrodeGroup, {
          dragKind: 'linear_slide',
          root: phRig.electrodeGroup,
          targetId: 'ph_electrode',
          label: 'pH Glass Combination Electrode',
          hint: 'Drag vertically up/down to dip probe into beaker or lift out',
          homePos: new THREE.Vector3(0, 0, 0),
          homeRot: new THREE.Euler(),
          slideMinY: 0,
          slideMaxY: 0.68,
          onSlideChange: (y) => {
            this.callbacks.onLabAction({ type: 'set_electrode_immersed', immersed: y < 0.28 });
          },
          onTapAction: { type: 'set_electrode_immersed', immersed: !this.stateRef.electrodeImmersed },
        });
      } else {
        const condRig = createConductometerRig(this.matOpts);
        condRig.electrodeGroup.position.y = state.electrodeImmersed ? 0 : 0.68;
        this.condRig = condRig;
        this.experimentGroup.add(condRig.group);

        registerDraggable(condRig.electrodeGroup, {
          dragKind: 'linear_slide',
          root: condRig.electrodeGroup,
          targetId: 'cond_cell',
          label: 'Platinum Conductivity Dip Cell',
          hint: 'Drag vertically up/down to dip conductivity cell into acid mixture',
          homePos: new THREE.Vector3(0, 0, 0),
          homeRot: new THREE.Euler(),
          slideMinY: 0,
          slideMaxY: 0.68,
          onSlideChange: (y) => {
            this.callbacks.onLabAction({ type: 'set_electrode_immersed', immersed: y < 0.28 });
          },
          onTapAction: { type: 'set_electrode_immersed', immersed: !this.stateRef.electrodeImmersed },
        });
      }
    } else if (id === 'exp4_colorimetry') {
      const colRig = createColorimeterRig(this.matOpts);
      colRig.cuvetteGroup.position.copy(state.cuvetteInserted ? colRig.cuvetteWellPos : colRig.cuvetteRestPos);
      this.colorimeterRig = colRig;
      this.experimentGroup.add(colRig.group);

      // Draggable Cuvette (pick & place between optical well and front stand)
      const cuvetteZones: DragDropZone[] = [
        {
          id: 'well',
          label: 'Place Cuvette in Optical Sample Well',
          position: colRig.cuvetteWellPos.clone(),
          radius: 0.45,
          action: { type: 'set_cuvette_inserted', inserted: true },
        },
        {
          id: 'stand',
          label: 'Rest Cuvette on Bench Stand for Filling',
          position: colRig.cuvetteRestPos.clone(),
          radius: 0.45,
          action: { type: 'set_cuvette_inserted', inserted: false },
        },
      ];
      const cuvMeta: DraggableMeta = {
        dragKind: 'pick_place',
        root: colRig.cuvetteGroup,
        targetId: 'colorimeter_cuvette',
        label: '1 cm Optical Cuvette',
        hint: 'Drag across benchtop, or drop onto Bench Stand / Optical Well',
        homePos: colRig.cuvetteGroup.position.clone(),
        homeRot: new THREE.Euler(),
        restY: 0.14,
        freeBenchPos: null,
        hoverY: 0.95,
        dropZones: cuvetteZones,
        onTapAction: { type: 'set_cuvette_inserted', inserted: !state.cuvetteInserted },
      };
      this.cuvetteMeta = cuvMeta;
      registerDraggable(colRig.cuvetteGroup, cuvMeta);
      this.trackedDraggables.push(cuvMeta);

      // 8 Pick-and-Pour Test Tubes targeting active Cuvette position
      colRig.tubeRigs.forEach((tube) => {
        const zone: DragDropZone = {
          id: `cuvette_pour_${tube.index}`,
          label: `Fill Cuvette with ${tube.label}`,
          position: colRig.cuvetteGroup.position.clone().add(new THREE.Vector3(0, 0.38, 0)),
          radius: 0.52,
          action: { type: 'trigger', targetId: `colorimeter_flask_${tube.index}` },
        };
        this.cuvettePourZones.push(zone);
        this.registerPourBottle(
          tube.group,
          `colorimeter_flask_${tube.index}`,
          tube.label,
          `Drag ${tube.label} over Cuvette to pour & measure absorbance`,
          tube.liquidHex,
          zone,
          1.25,
        );
      });

      // Rotary Wavelength Filter Wheel
      registerDraggable(colRig.filterWheel, {
        dragKind: 'rotary_dial',
        root: colRig.filterWheel,
        targetId: 'colorimeter_filter',
        label: 'Optical Filter Wheel (400–680 nm)',
        hint: 'Drag horizontally to select wavelength filter or click to step',
        homePos: colRig.filterWheel.position.clone(),
        homeRot: colRig.filterWheel.rotation.clone(),
        sensitivity: 0.006,
        getNorm: () => {
          const idx = COLORIMETER_FILTERS_NM.indexOf(this.stateRef.selectedFilterNm);
          return Math.max(0, idx) / (COLORIMETER_FILTERS_NM.length - 1);
        },
        onDialChange: (n) => {
          const idx = Math.min(
            COLORIMETER_FILTERS_NM.length - 1,
            Math.max(0, Math.round(n * (COLORIMETER_FILTERS_NM.length - 1))),
          );
          this.callbacks.onLabAction({ type: 'set_filter_nm', nm: COLORIMETER_FILTERS_NM[idx] });
        },
        onTapAction: { type: 'trigger', targetId: 'colorimeter_filter' },
      });
    } else if (id === 'exp6_phenol_resin') {
      const rRig = createPhenolResinRig(this.matOpts);
      this.resinRig = rRig;
      this.experimentGroup.add(rRig.group);

      this.stirrerPlatePos.set(0, 0.08, 0);
      this.burnerGauzePos.set(-1.68, 0.5, -0.35);
      this.balancePanPos.set(1.72, 0.29, 0.49);

      const burner = createBurnerStationRig();
      burner.group.position.set(-1.68, 0, -0.35);
      this.burnerRig = burner;
      this.experimentGroup.add(burner.group);
      registerDraggable(burner.group, {
        dragKind: 'bench_prop',
        root: burner.group,
        targetId: 'bench_burner_6',
        label: 'Bunsen Burner & Tripod',
        hint: 'Drag across benchtop to reposition Burner station',
        homePos: burner.group.position.clone(),
        homeRot: new THREE.Euler(),
        restY: 0,
        linkedPosRef: this.burnerGauzePos,
        linkedOffset: new THREE.Vector3(0, 0.5, 0),
      });

      const balance = createCompactBalanceRig(this.matOpts, 'RESIN YIELD BALANCE · 0.01 g');
      balance.group.position.set(1.72, 0, 0.55);
      this.balanceRig = balance;
      this.experimentGroup.add(balance.group);
      registerDraggable(balance.group, {
        dragKind: 'bench_prop',
        root: balance.group,
        targetId: 'bench_balance_6',
        label: 'Resin Yield Balance',
        hint: 'Drag across benchtop to reposition Balance station',
        homePos: balance.group.position.clone(),
        homeRot: new THREE.Euler(),
        restY: 0,
        linkedPosRef: this.balancePanPos,
        linkedOffset: new THREE.Vector3(0, 0.29, -0.06),
      });

      const startBeakerPos =
        state.flaskStation === 'burner'
          ? this.burnerGauzePos
          : state.flaskStation === 'balance'
          ? this.balancePanPos
          : this.stirrerPlatePos;
      rRig.beakerRig.group.position.copy(startBeakerPos);

      const zResinBurn: DragDropZone = {
        id: 'resin_burner',
        label: 'Heat Beaker on Bunsen Burner Tripod',
        position: this.burnerGauzePos.clone(),
        radius: 0.56,
        colliderHalfExtents: new THREE.Vector3(0.5, 0.65, 0.5),
        action: { type: 'place_flask_station', station: 'burner' },
      };
      const zResinBal: DragDropZone = {
        id: 'resin_balance',
        label: 'Weigh Bakelite Beaker Yield on Digital Balance',
        position: this.balancePanPos.clone(),
        radius: 0.56,
        colliderHalfExtents: new THREE.Vector3(0.5, 0.65, 0.5),
        action: { type: 'place_flask_station', station: 'balance' },
      };
      this.stationZoneLinks.push(
        { zone: zResinBurn, anchor: this.burnerGauzePos },
        { zone: zResinBal, anchor: this.balancePanPos },
      );

      const resinMeta: DraggableMeta = {
        dragKind: 'pick_place',
        root: rRig.beakerRig.group,
        targetId: 'resin_beaker',
        label: '100 mL Reaction Beaker',
        hint: 'Drag anywhere on benchtop, or drop onto Mixing Tray, Burner, or Balance',
        homePos: startBeakerPos.clone(),
        homeRot: new THREE.Euler(),
        restY: 0,
        freeBenchPos: null,
        hoverY: 1.4,
        colliderHalfExtents: new THREE.Vector3(0.4, 0.55, 0.4),
        dropZones: [
          {
            id: 'resin_stirrer',
            label: 'Place Beaker on Reaction Mixing Tray',
            position: this.stirrerPlatePos.clone(),
            radius: 0.56,
            colliderHalfExtents: new THREE.Vector3(0.5, 0.65, 0.5),
            action: { type: 'place_flask_station', station: 'stirrer' },
          },
          zResinBurn,
          zResinBal,
        ],
      };
      this.vesselMeta = resinMeta;
      registerDraggable(rRig.beakerRig.group, resinMeta);

      const zAcetic: DragDropZone = {
        id: 'resin_acetic',
        label: 'Pour 5 mL Glacial Acetic Acid into Beaker',
        position: startBeakerPos.clone().add(new THREE.Vector3(0, 1.07, 0)),
        radius: 0.56,
        colliderHalfExtents: new THREE.Vector3(0.45, 0.55, 0.45),
        action: { type: 'trigger', targetId: 'add_acetic' },
      };
      this.flaskPourZones.push(zAcetic);
      this.registerPourBottle(
        rRig.aceticBottle,
        'add_acetic',
        'Glacial Acetic Acid (5 mL)',
        'Drag over 100 mL Beaker to pour solvent',
        0xe0f2fe,
        zAcetic,
        1.45,
      );

      const zForm: DragDropZone = {
        id: 'resin_formalin',
        label: 'Pour 2.5 mL 40% Formalin into Beaker',
        position: startBeakerPos.clone().add(new THREE.Vector3(0, 1.07, 0)),
        radius: 0.56,
        colliderHalfExtents: new THREE.Vector3(0.45, 0.55, 0.45),
        action: { type: 'trigger', targetId: 'add_formalin' },
      };
      this.flaskPourZones.push(zForm);
      this.registerPourBottle(
        rRig.formalinBottle,
        'add_formalin',
        '40% Formalin Solution (2.5 mL)',
        'Drag over 100 mL Beaker to pour Formaldehyde',
        0xe2f1f8,
        zForm,
        1.45,
      );

      const zHcl: DragDropZone = {
        id: 'resin_hcl',
        label: 'Add Conc. HCl Catalyst into Beaker',
        position: startBeakerPos.clone().add(new THREE.Vector3(0, 1.07, 0)),
        radius: 0.56,
        colliderHalfExtents: new THREE.Vector3(0.45, 0.55, 0.45),
        action: { type: 'trigger', targetId: 'add_hcl' },
      };
      this.flaskPourZones.push(zHcl);
      this.registerPourBottle(
        rRig.hclDropper,
        'add_hcl',
        'Conc. HCl Catalyst',
        'Drag over 100 mL Beaker to add Conc. HCl catalyst',
        0xfca5a5,
        zHcl,
        1.45,
      );

      registerDraggable(rRig.glassRod, {
        dragKind: 'stir_rod',
        root: rRig.glassRod,
        targetId: 'stir_glass_rod',
        label: 'Glass Stirring Rod',
        hint: 'Drag in circular motions inside beaker to stir Bakelite condensation',
        homePos: rRig.rodHomePos.clone(),
        homeRot: rRig.glassRod.rotation.clone(),
        stirCenter: new THREE.Vector3(0, rRig.rodHomePos.y, 0),
        stirRadius: 0.14,
        onStirDelta: (radDelta) => {
          this.callbacks.onLabAction({ type: 'stir_stroke', amount: radDelta });
        },
      });
    } else if (id === 'exp7_chemsketch') {
      this.currentMolKey = state.selectedMolecule;
      this.currentMolRep = state.molecularRepresentation;
      const molRig = createMoleculeModelRig(MOLECULES[state.selectedMolecule], state.molecularRepresentation);
      this.molRig = molRig;
      this.experimentGroup.add(molRig.group);

      registerDraggable(molRig.turntableGroup.children[0], {
        dragKind: 'rotary_dial',
        root: molRig.turntableGroup,
        targetId: 'mol_turntable',
        label: 'Molecular Turntable',
        hint: 'Drag horizontally to rotate 3D molecule; click any atom or bond to inspect',
        homePos: molRig.turntableGroup.position.clone(),
        homeRot: molRig.turntableGroup.rotation.clone(),
        sensitivity: 0.008,
        getNorm: () => (molRig.turntableGroup.rotation.y % (Math.PI * 2)) / (Math.PI * 2),
        onDialChange: (n) => {
          molRig.turntableGroup.rotation.y = n * Math.PI * 2;
        },
      });
    } else if (id === 'exp8_coal_proximate') {
      const cRig = createCoalAnalysisRig(this.matOpts);
      this.coalRig = cRig;
      this.experimentGroup.add(cRig.group);

      // Sync initial positions
      const startCrucPos =
        state.crucibleLocation === 'balance'
          ? cRig.balancePos
          : state.crucibleLocation === 'desiccator'
          ? cRig.desiccatorPos
          : state.crucibleLocation === 'oven'
          ? cRig.ovenPos
          : cRig.furnacePos;
      cRig.crucibleGroup.position.copy(startCrucPos);
      this.furnaceDisplayTempC = state.chamberTempC;
      cRig.crucibleLid.position.copy(
        state.crucibleLidOn ? startCrucPos.clone().add(new THREE.Vector3(0, 0.27, 0)) : cRig.lidRestPos,
      );

      // 1) Coal Sample Jar -> Crucible
      const coalZone: DragDropZone = {
        id: 'crucible_coal',
        label: 'Pour 1.0000 g Coal into Silica Crucible',
        position: cRig.crucibleGroup.position.clone().add(new THREE.Vector3(0, 0.32, 0)),
        radius: 0.55,
        action: { type: 'trigger', targetId: 'add_coal_sample' },
      };
      this.coalPourZone = coalZone;
      this.registerPourBottle(
        cRig.coalJarGroup,
        'add_coal_sample',
        'Powdered Coal Sample Jar',
        'Drag over Silica Crucible to pour 1.0000 g sample',
        0x18181b,
        coalZone,
        1.45,
      );

      // 2) Silica Crucible -> Analytical Balance / Desiccator / Furnace / Free Benchtop
      const crucMeta: DraggableMeta = {
        dragKind: 'pick_place',
        root: cRig.crucibleGroup,
        targetId: 'coal_crucible',
        label: 'Silica Crucible',
        hint: 'Drag crucible across benchtop, or drop onto Balance, Desiccator, and Muffle Furnace',
        homePos: startCrucPos.clone(),
        homeRot: new THREE.Euler(),
        restY: 0,
        freeBenchPos: null,
        hoverY: 1.35,
        dropZones: [
          {
            id: 'balance',
            label: 'Place Crucible on Analytical Balance (0.0001 g)',
            position: cRig.balancePos.clone(),
            radius: 0.62,
            action: { type: 'place_crucible', location: 'balance' },
          },
          {
            id: 'desiccator',
            label: 'Cool Crucible inside Glass Desiccator',
            position: cRig.desiccatorPos.clone(),
            radius: 0.58,
            action: { type: 'place_crucible', location: 'desiccator' },
          },
          {
            id: 'furnace',
            label: 'Insert Crucible into Thermal Chamber / Furnace',
            position: cRig.furnacePos.clone(),
            radius: 0.65,
            action: { type: 'place_crucible', location: 'furnace' },
          },
        ],
      };
      this.crucibleMeta = crucMeta;
      registerDraggable(cRig.crucibleGroup, crucMeta);
      this.trackedDraggables.push(crucMeta);

      // 3) Crucible Lid -> On Crucible / Bench Rest / Free Benchtop
      const lidOnZone: DragDropZone = {
        id: 'lid_on',
        label: 'Place Lid onto Silica Crucible (920 °C VM)',
        position: cRig.crucibleGroup.position.clone().add(new THREE.Vector3(0, 0.27, 0)),
        radius: 0.48,
        action: { type: 'set_crucible_lid', on: true },
      };
      this.lidCrucibleZone = lidOnZone;
      const lidMeta: DraggableMeta = {
        dragKind: 'pick_place',
        root: cRig.crucibleLid,
        targetId: 'coal_crucible_lid',
        label: 'Porcelain Crucible Lid',
        hint: 'Drag lid across benchtop, onto Silica Crucible, or onto rest coaster',
        homePos: cRig.crucibleLid.position.clone(),
        homeRot: new THREE.Euler(),
        restY: cRig.lidRestPos.y,
        freeBenchPos: null,
        hoverY: 1.35,
        dropZones: [
          lidOnZone,
          {
            id: 'lid_off',
            label: 'Set Lid on Bench Rest Coaster',
            position: cRig.lidRestPos.clone(),
            radius: 0.48,
            action: { type: 'set_crucible_lid', on: false },
          },
        ],
        onTapAction: { type: 'set_crucible_lid', on: !state.crucibleLidOn },
      };
      this.crucibleLidMeta = lidMeta;
      registerDraggable(cRig.crucibleLid, lidMeta);
      this.trackedDraggables.push(lidMeta);
    } else if (id === 'exp9_electroplating') {
      const eRig = createElectroplatingRig(this.matOpts);
      eRig.cathodeGroup.position.copy(state.cathodeOnScale ? eRig.cathodeScalePos : eRig.cathodeBathPos);
      eRig.cathodeGroup.rotation.z = state.cathodeOnScale ? Math.PI / 2 : 0;
      this.electroRig = eRig;
      this.experimentGroup.add(eRig.group);

      // Voltage rotary dial
      registerDraggable(eRig.voltageKnob, {
        dragKind: 'rotary_dial',
        root: eRig.voltageKnob,
        targetId: 'plating_voltage_dial',
        label: 'DC Supply Voltage Knob',
        hint: 'Drag horizontally to adjust 1.5–12.0 V',
        homePos: eRig.voltageKnob.position.clone(),
        homeRot: eRig.voltageKnob.rotation.clone(),
        sensitivity: 0.007,
        getNorm: () => (this.stateRef.platingVoltageV - 1.5) / 10.5,
        onDialChange: (n) => {
          const v = Number((1.5 + THREE.MathUtils.clamp(n, 0, 1) * 10.5).toFixed(1));
          this.callbacks.onLabAction({ type: 'set_voltage', voltage: v });
        },
      });

      // Cathode Pick & Place between Electrolyte Bath, Balance Scale, Lift-Inspect, and Benchtop
      const cathodeMeta: DraggableMeta = {
        dragKind: 'pick_place',
        root: eRig.cathodeGroup,
        targetId: 'plating_cathode',
        label: 'Iron Cathode Plate',
        hint: 'Drag cathode across benchtop, into the bath, or onto the 0.1 mg scale pan',
        homePos: eRig.cathodeGroup.position.clone(),
        homeRot: eRig.cathodeGroup.rotation.clone(),
        restY: 0.12,
        freeBenchPos: null,
        hoverY: 1.55,
        dropZones: [
          {
            id: 'bath',
            label: 'Suspend Iron Cathode in Plating Bath',
            position: eRig.cathodeBathPos.clone(),
            radius: 0.52,
            action: { type: 'place_cathode', onScale: false },
          },
          {
            id: 'scale',
            label: 'Place Iron Cathode on Digital Scale Pan',
            position: eRig.cathodeScalePos.clone(),
            radius: 0.55,
            action: { type: 'place_cathode', onScale: true },
          },
          {
            id: 'inspect',
            label: 'Hold Cathode Up to Inspect Deposited Layer',
            position: eRig.cathodeInspectPos.clone(),
            radius: 0.62,
            action: { type: 'set_cathode_lifted', lifted: true },
          },
        ],
        onTapAction: { type: 'set_cathode_lifted', lifted: !state.cathodeLifted },
      };
      this.cathodeMeta = cathodeMeta;
      registerDraggable(eRig.cathodeGroup, cathodeMeta);
      this.trackedDraggables.push(cathodeMeta);

      this.registerPourBottle(
        eRig.cuBottle,
        'select_copper_bath',
        'CuSO₄·5H₂O Bath Bottle',
        'Drag over beaker to fill Copper electroplating bath',
        0x0284c7,
        {
          id: 'cu_bath',
          label: 'Fill Electrolytic Beaker with CuSO₄ Bath',
          position: eRig.bathDropPos.clone(),
          radius: 0.62,
          action: { type: 'trigger', targetId: 'select_copper_bath' },
        },
        1.55,
      );

      this.registerPourBottle(
        eRig.znBottle,
        'select_zinc_bath',
        'ZnSO₄ Bath Bottle',
        'Drag over beaker to fill Zinc electroplating bath',
        0xdbeafe,
        {
          id: 'zn_bath',
          label: 'Fill Electrolytic Beaker with ZnSO₄ Bath',
          position: eRig.bathDropPos.clone(),
          radius: 0.62,
          action: { type: 'trigger', targetId: 'select_zinc_bath' },
        },
        1.55,
      );
    } else if (id === 'exp10_quantum_dots') {
      const qRig = createQuantumDotsRig(this.matOpts);
      qRig.hornGroup.position.y = state.hornImmersed ? 0 : 0.56;
      this.qdRig = qRig;
      this.experimentGroup.add(qRig.group);

      this.registerPourBottle(
        qRig.teBottle,
        'add_te_precursor',
        'Te + 5 M NaOH Flask',
        'Drag over synthesis beaker to add Tellurium precursor',
        0xcbd5e1,
        {
          id: 'qd_te',
          label: 'Pour Te + 5 M NaOH Precursor into Beaker',
          position: qRig.beakerDropPos.clone(),
          radius: 0.58,
          action: { type: 'trigger', targetId: 'add_te_precursor' },
        },
        1.45,
      );

      this.registerPourBottle(
        qRig.cdBottle,
        'add_cd_precursor',
        'CdSO₄ + EDTA Flask',
        'Drag over synthesis beaker to inject Cd precursor',
        0xdbeafe,
        {
          id: 'qd_cd',
          label: 'Pour CdSO₄–EDTA Precursor into Beaker',
          position: qRig.beakerDropPos.clone(),
          radius: 0.58,
          action: { type: 'trigger', targetId: 'add_cd_precursor' },
        },
        1.45,
      );

      registerDraggable(qRig.hornGroup, {
        dragKind: 'linear_slide',
        root: qRig.hornGroup,
        targetId: 'qd_horn',
        label: '20 kHz Ultrasonic Titanium Horn',
        hint: 'Drag vertically down to immerse horn into CdTe beaker (or click)',
        homePos: new THREE.Vector3(0, 0, 0),
        homeRot: new THREE.Euler(),
        slideMinY: 0,
        slideMaxY: 0.56,
        onSlideChange: (y) => {
          this.callbacks.onLabAction({ type: 'set_horn_immersed', immersed: y < 0.25 });
        },
        onTapAction: { type: 'set_horn_immersed', immersed: !state.hornImmersed },
      });
    }

    this.setCameraPreset(0, true);
  }

  public setCameraPreset(presetIdx: number, immediate = false) {
    const meta = getExperimentMeta(this.stateRef.experimentId);
    const preset = meta.cameraPresets[presetIdx] ?? meta.cameraPresets[0];
    _targetCamPos.set(...preset.position);
    _targetCtrl.set(...preset.target);
    if (immediate) {
      this.camera.position.copy(_targetCamPos);
      this.controls.target.copy(_targetCtrl);
      this.controls.update();
      this.camTransitioning = false;
    } else {
      this.camTransitioning = true;
    }
  }

  public syncState(nextState: SimulationState) {
    const prev = this.stateRef;
    const expChanged = nextState.experimentId !== this.currentExpId;
    const partChanged =
      nextState.experimentId === 'exp1_hardness' && nextState.exp1Part !== this.currentExp1Part;
    const molChanged =
      nextState.experimentId === 'exp7_chemsketch' &&
      (nextState.selectedMolecule !== this.currentMolKey ||
        nextState.molecularRepresentation !== this.currentMolRep);

    if (!expChanged && !partChanged) {
      if (nextState.flaskStation !== 'bench' && nextState.flaskStation !== prev.flaskStation && this.vesselMeta) {
        this.vesselMeta.freeBenchPos = null;
      }
      if (
        nextState.sourceBeakerStation !== 'bench' &&
        nextState.sourceBeakerStation !== prev.sourceBeakerStation &&
        this.sourceBeakerMeta
      ) {
        this.sourceBeakerMeta.freeBenchPos = null;
      }
      if (nextState.pipetteLocation !== 'bench' && nextState.pipetteLocation !== prev.pipetteLocation && this.pipetteMeta) {
        this.pipetteMeta.freeBenchPos = null;
      }
      if (nextState.cuvetteInserted !== prev.cuvetteInserted && this.cuvetteMeta) {
        this.cuvetteMeta.freeBenchPos = null;
      }
      if (nextState.crucibleLocation !== prev.crucibleLocation && this.crucibleMeta) {
        this.crucibleMeta.freeBenchPos = null;
      }
      if (nextState.crucibleLidOn !== prev.crucibleLidOn && this.crucibleLidMeta) {
        this.crucibleLidMeta.freeBenchPos = null;
      }
      if (
        (nextState.cathodeOnScale !== prev.cathodeOnScale || nextState.cathodeLifted !== prev.cathodeLifted) &&
        this.cathodeMeta
      ) {
        this.cathodeMeta.freeBenchPos = null;
      }
    }

    this.stateRef = nextState;
    if (expChanged || partChanged || molChanged) {
      this.rebuildExperiment(nextState);
    }
  }

  private hideDropRings() {
    for (let i = 0; i < this.dropRingPool.length; i++) {
      this.dropRingPool[i].visible = false;
    }
  }

  private updateDropRings(zones: DragDropZone[] | undefined, activeZone: DragDropZone | null) {
    this.hideDropRings();
    if (!zones) return;
    for (let i = 0; i < zones.length && i < this.dropRingPool.length; i++) {
      const z = zones[i];
      const ring = this.dropRingPool[i];
      ring.visible = true;
      ring.position.set(z.position.x, Math.max(0.02, z.position.y - 0.08), z.position.z);
      const isHot = activeZone === z;
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.color.setHex(isHot ? 0x10b981 : 0x0284c7);
      mat.opacity = isHot ? 0.95 : 0.55;
      ring.scale.setScalar(isHot ? 1.15 : 1.0);
    }
  }

  private hidePourDroplets() {
    for (let i = 0; i < this.pourDroplets.length; i++) {
      this.pourDroplets[i].visible = false;
    }
  }

  private updatePourDroplets(elapsed: number, meta: DraggableMeta, zone: DragDropZone) {
    this.pourMat.color.setHex(meta.pourColor ?? 0xdbeafe);
    const sx = meta.root.position.x + 0.34;
    const sy = meta.root.position.y + 0.36;
    const sz = meta.root.position.z;
    const tx = zone.position.x;
    const ty = Math.max(0.15, zone.position.y - 0.18);
    const tz = zone.position.z;

    for (let i = 0; i < this.pourDroplets.length; i++) {
      const m = this.pourDroplets[i];
      const t = (elapsed * 2.6 + i / this.pourDroplets.length) % 1.0;
      m.visible = true;
      m.position.set(
        THREE.MathUtils.lerp(sx, tx, t),
        THREE.MathUtils.lerp(sy, ty, t * t),
        THREE.MathUtils.lerp(sz, tz, t),
      );
    }
  }

  private updateFrame(delta: number, elapsed: number) {
    const s = this.stateRef;

    if (this.camTransitioning) {
      const k = 7.5;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetCamPos.x, k, delta);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetCamPos.y, k, delta);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetCamPos.z, k, delta);
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _targetCtrl.x, k, delta);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _targetCtrl.y, k, delta);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _targetCtrl.z, k, delta);
      if (this.camera.position.distanceTo(_targetCamPos) < 0.02) {
        this.camTransitioning = false;
      }
    }

    this.controls.update();

    // Sync movable station drop zones with displaced bench props (Burner, Balance, Prep Pad, Pipette Stand)
    for (let i = 0; i < this.stationZoneLinks.length; i++) {
      const link = this.stationZoneLinks[i];
      link.zone.position.copy(link.anchor);
      if (link.offset) link.zone.position.add(link.offset);
    }

    // Update target positions for dynamic pick-and-place items when not dragged
    if (this.colorimeterRig) {
      const targetCuv =
        this.cuvetteMeta?.freeBenchPos ??
        (s.cuvetteInserted ? this.colorimeterRig.cuvetteWellPos : this.colorimeterRig.cuvetteRestPos);
      if (this.activeDrag?.root !== this.colorimeterRig.cuvetteGroup) {
        this.colorimeterRig.cuvetteGroup.position.x = THREE.MathUtils.damp(
          this.colorimeterRig.cuvetteGroup.position.x,
          targetCuv.x,
          12,
          delta,
        );
        this.colorimeterRig.cuvetteGroup.position.y = THREE.MathUtils.damp(
          this.colorimeterRig.cuvetteGroup.position.y,
          targetCuv.y,
          12,
          delta,
        );
        this.colorimeterRig.cuvetteGroup.position.z = THREE.MathUtils.damp(
          this.colorimeterRig.cuvetteGroup.position.z,
          targetCuv.z,
          12,
          delta,
        );
      }
      // Keep tube pour target aligned above current cuvette pos
      for (let i = 0; i < this.cuvettePourZones.length; i++) {
        this.cuvettePourZones[i].position.set(
          this.colorimeterRig.cuvetteGroup.position.x,
          this.colorimeterRig.cuvetteGroup.position.y + 0.38,
          this.colorimeterRig.cuvetteGroup.position.z,
        );
      }
    }

    if (this.coalRig) {
      const targetCruc =
        this.crucibleMeta?.freeBenchPos ??
        (s.crucibleLocation === 'balance'
          ? this.coalRig.balancePos
          : s.crucibleLocation === 'desiccator'
          ? this.coalRig.desiccatorPos
          : s.crucibleLocation === 'oven'
          ? this.coalRig.ovenPos
          : this.coalRig.furnacePos);
      if (this.activeDrag?.root !== this.coalRig.crucibleGroup) {
        this.coalRig.crucibleGroup.position.x = THREE.MathUtils.damp(
          this.coalRig.crucibleGroup.position.x,
          targetCruc.x,
          11,
          delta,
        );
        this.coalRig.crucibleGroup.position.y = THREE.MathUtils.damp(
          this.coalRig.crucibleGroup.position.y,
          targetCruc.y,
          11,
          delta,
        );
        this.coalRig.crucibleGroup.position.z = THREE.MathUtils.damp(
          this.coalRig.crucibleGroup.position.z,
          targetCruc.z,
          11,
          delta,
        );
      }
      // Smoothly open/close the refractory door instead of snapping.
      const targetDoorRot = s.furnaceDoorOpen ? -Math.PI * 0.62 : 0;
      this.coalRig.furnaceDoorPivot.rotation.y = THREE.MathUtils.damp(
        this.coalRig.furnaceDoorPivot.rotation.y,
        targetDoorRot,
        8,
        delta,
      );
      // Ramp the displayed chamber temperature toward the setpoint.
      this.furnaceDisplayTempC = THREE.MathUtils.damp(
        this.furnaceDisplayTempC,
        s.chamberTempC,
        0.6,
        delta,
      );
      if (this.activeDrag?.root !== this.coalRig.crucibleLid) {
        const freeLid = this.crucibleLidMeta?.freeBenchPos;
        const lidTx = freeLid
          ? freeLid.x
          : s.crucibleLidOn
          ? this.coalRig.crucibleGroup.position.x
          : this.coalRig.lidRestPos.x;
        const lidTy = freeLid
          ? freeLid.y
          : s.crucibleLidOn
          ? this.coalRig.crucibleGroup.position.y + 0.27
          : this.coalRig.lidRestPos.y;
        const lidTz = freeLid
          ? freeLid.z
          : s.crucibleLidOn
          ? this.coalRig.crucibleGroup.position.z
          : this.coalRig.lidRestPos.z;
        this.coalRig.crucibleLid.position.x = THREE.MathUtils.damp(
          this.coalRig.crucibleLid.position.x,
          lidTx,
          12,
          delta,
        );
        this.coalRig.crucibleLid.position.y = THREE.MathUtils.damp(
          this.coalRig.crucibleLid.position.y,
          lidTy,
          12,
          delta,
        );
        this.coalRig.crucibleLid.position.z = THREE.MathUtils.damp(
          this.coalRig.crucibleLid.position.z,
          lidTz,
          12,
          delta,
        );
      }
      if (this.coalPourZone) {
        this.coalPourZone.position.set(
          this.coalRig.crucibleGroup.position.x,
          this.coalRig.crucibleGroup.position.y + 0.34,
          this.coalRig.crucibleGroup.position.z,
        );
      }
      if (this.lidCrucibleZone) {
        this.lidCrucibleZone.position.set(
          this.coalRig.crucibleGroup.position.x,
          this.coalRig.crucibleGroup.position.y + 0.27,
          this.coalRig.crucibleGroup.position.z,
        );
      }
    }

    if (this.electroRig && this.activeDrag?.root !== this.electroRig.cathodeGroup) {
      const freeCat = this.cathodeMeta?.freeBenchPos;
      const targetCat =
        freeCat ??
        (s.cathodeOnScale
          ? this.electroRig.cathodeScalePos
          : s.cathodeLifted
          ? this.electroRig.cathodeInspectPos
          : this.electroRig.cathodeBathPos);
      const targetRotZ = freeCat || s.cathodeOnScale ? Math.PI / 2 : 0;
      this.electroRig.cathodeGroup.position.x = THREE.MathUtils.damp(
        this.electroRig.cathodeGroup.position.x,
        targetCat.x,
        11,
        delta,
      );
      this.electroRig.cathodeGroup.position.y = THREE.MathUtils.damp(
        this.electroRig.cathodeGroup.position.y,
        targetCat.y,
        11,
        delta,
      );
      this.electroRig.cathodeGroup.position.z = THREE.MathUtils.damp(
        this.electroRig.cathodeGroup.position.z,
        targetCat.z,
        11,
        delta,
      );
      this.electroRig.cathodeGroup.rotation.z = THREE.MathUtils.damp(
        this.electroRig.cathodeGroup.rotation.z,
        targetRotZ,
        11,
        delta,
      );
      // While held up for inspection, slowly turn the plate so the electroplated
      // layer is visible from every side; otherwise settle back to face front.
      if (s.cathodeLifted && !freeCat) {
        this.electroRig.cathodeGroup.rotation.y += delta * 0.9;
      } else {
        this.electroRig.cathodeGroup.rotation.y = THREE.MathUtils.damp(
          this.electroRig.cathodeGroup.rotation.y,
          0,
          10,
          delta,
        );
      }
    }

    if (this.phRig && this.activeDrag?.root !== this.phRig.electrodeGroup) {
      const ty = s.electrodeImmersed ? 0 : 0.68;
      this.phRig.electrodeGroup.position.y = THREE.MathUtils.damp(
        this.phRig.electrodeGroup.position.y,
        ty,
        12,
        delta,
      );
    }

    if (this.condRig && this.activeDrag?.root !== this.condRig.electrodeGroup) {
      const ty = s.electrodeImmersed ? 0 : 0.68;
      this.condRig.electrodeGroup.position.y = THREE.MathUtils.damp(
        this.condRig.electrodeGroup.position.y,
        ty,
        12,
        delta,
      );
    }

    if (this.qdRig && this.activeDrag?.root !== this.qdRig.hornGroup) {
      const ty = s.hornImmersed ? 0 : 0.56;
      this.qdRig.hornGroup.position.y = THREE.MathUtils.damp(
        this.qdRig.hornGroup.position.y,
        ty,
        12,
        delta,
      );
    }

    // Damp idle pourable bottles back to bench rest positions + tilt back upright
    for (let i = 0; i < this.trackedDraggables.length; i++) {
      const m = this.trackedDraggables[i];
      if (m.dragKind === 'bottle_pour' && this.activeDrag !== m) {
        m.root.position.x = THREE.MathUtils.damp(m.root.position.x, m.homePos.x, 12, delta);
        m.root.position.y = THREE.MathUtils.damp(m.root.position.y, m.homePos.y, 12, delta);
        m.root.position.z = THREE.MathUtils.damp(m.root.position.z, m.homePos.z, 12, delta);
        m.root.rotation.z = THREE.MathUtils.damp(m.root.rotation.z, m.homeRot.z, 14, delta);
      }
    }

    // Smooth station placement damping for movable Flask / Acid Beaker / Stock Beaker / Pipette / Resin Beaker
    if (this.vesselRig && (s.experimentId === 'exp1_hardness' || s.experimentId === 'exp2_alkalinity' || s.experimentId === 'exp3_ph_titration' || s.experimentId === 'exp5_conductometry')) {
      const targetVessel =
        this.vesselMeta?.freeBenchPos ??
        (s.flaskStation === 'burner'
          ? this.burnerGauzePos
          : s.flaskStation === 'balance'
          ? this.balancePanPos
          : this.stirrerPlatePos);
      if (this.activeDrag?.root !== this.vesselRig.group) {
        this.vesselRig.group.position.x = THREE.MathUtils.damp(this.vesselRig.group.position.x, targetVessel.x, 18, delta);
        this.vesselRig.group.position.y = THREE.MathUtils.damp(this.vesselRig.group.position.y, targetVessel.y, 18, delta);
        this.vesselRig.group.position.z = THREE.MathUtils.damp(this.vesselRig.group.position.z, targetVessel.z, 18, delta);
      }
      for (let i = 0; i < this.flaskPourZones.length; i++) {
        this.flaskPourZones[i].position.set(
          this.vesselRig.group.position.x,
          this.vesselRig.group.position.y + 1.36,
          this.vesselRig.group.position.z,
        );
      }
    }

    if (this.sourceBeakerRig) {
      const targetStock =
        this.sourceBeakerMeta?.freeBenchPos ??
        (s.sourceBeakerStation === 'burner'
          ? this.burnerGauzePos
          : s.sourceBeakerStation === 'balance'
          ? this.balancePanPos
          : this.beakerPadPos);
      if (this.activeDrag?.root !== this.sourceBeakerRig.group) {
        this.sourceBeakerRig.group.position.x = THREE.MathUtils.damp(this.sourceBeakerRig.group.position.x, targetStock.x, 18, delta);
        this.sourceBeakerRig.group.position.y = THREE.MathUtils.damp(this.sourceBeakerRig.group.position.y, targetStock.y, 18, delta);
        this.sourceBeakerRig.group.position.z = THREE.MathUtils.damp(this.sourceBeakerRig.group.position.z, targetStock.z, 18, delta);
        this.sourceBeakerRig.group.rotation.z = THREE.MathUtils.damp(this.sourceBeakerRig.group.rotation.z, 0, 18, delta);
      }
      const stockFrac = THREE.MathUtils.clamp(s.sourceBeakerVolumeMl / 50.0, 0.08, 0.85);
      this.sourceBeakerRig.setLiquidState(_stockLiquidColor, 0.56, stockFrac);
      this.sourceBeakerRig.liquidUniforms.uTime.value = elapsed;
    }

    if (this.pipetteRig && this.vesselRig) {
      const sbPos = this.sourceBeakerRig ? this.sourceBeakerRig.group.position : this.beakerPadPos;
      const flPos = this.vesselRig.group.position;
      if (this.pipetteZones.length >= 3) {
        this.pipetteZones[1].position.set(sbPos.x, sbPos.y + 0.9, sbPos.z);
        const isBeaker = s.experimentId === 'exp3_ph_titration' || s.experimentId === 'exp5_conductometry';
        this.pipetteZones[2].position.set(flPos.x, flPos.y + (isBeaker ? 0.95 : 1.36), flPos.z);
      }
      if (this.activeDrag?.root !== this.pipetteRig.group) {
        const isBeaker = s.experimentId === 'exp3_ph_titration' || s.experimentId === 'exp5_conductometry';
        const freePip = this.pipetteMeta?.freeBenchPos;
        const tx = freePip
          ? freePip.x
          : s.pipetteLocation === 'beaker'
          ? sbPos.x
          : s.pipetteLocation === 'flask'
          ? flPos.x
          : this.pipetteStandPos.x;
        const ty = freePip
          ? freePip.y
          : s.pipetteLocation === 'beaker'
          ? sbPos.y + 0.16
          : s.pipetteLocation === 'flask'
          ? flPos.y + (isBeaker ? 0.35 : 0.62)
          : this.pipetteStandPos.y;
        const tz = freePip
          ? freePip.z
          : s.pipetteLocation === 'beaker'
          ? sbPos.z
          : s.pipetteLocation === 'flask'
          ? flPos.z
          : this.pipetteStandPos.z;
        this.pipetteRig.group.position.x = THREE.MathUtils.damp(this.pipetteRig.group.position.x, tx, 12, delta);
        this.pipetteRig.group.position.y = THREE.MathUtils.damp(this.pipetteRig.group.position.y, ty, 12, delta);
        this.pipetteRig.group.position.z = THREE.MathUtils.damp(this.pipetteRig.group.position.z, tz, 12, delta);
      }
      this.pipetteRig.setVolumeState(s.pipetteVolumeMl, 0x7dd3fc, this.pipetteFlowDir, elapsed);
    }

    if (this.burnerRig) {
      const burnerOccupied =
        s.flaskStation === 'burner' ||
        ((s.experimentId === 'exp1_hardness' || s.experimentId === 'exp2_alkalinity') && s.sourceBeakerStation === 'burner');
      this.burnerRig.updateFlame(burnerOccupied, elapsed);
    }

    if (this.balanceRig) {
      let occLabel: string | null = null;
      let massG = 0;
      if (s.experimentId === 'exp6_phenol_resin') {
        if (s.flaskStation === 'balance') {
          occLabel = 'Reaction Beaker';
          massG =
            68.5 +
            (s.aceticAdded ? 5.25 : 0) +
            (s.formalinAdded ? 2.72 : 0) +
            (s.hclCatalystAdded ? 1.18 : 0) +
            s.resinYieldGrams;
        }
      } else if (s.flaskStation === 'balance') {
        occLabel = 'Conical Flask';
        massG =
          112.4 +
          (s.flaskSampleVolumeMl > 0.05 ? s.flaskSampleVolumeMl : s.sampleAdded ? 10.0 : 0) +
          (s.bufferAdded ? 5.05 : 0) +
          s.buretteVolumeAdded;
      } else if (s.sourceBeakerStation === 'balance') {
        occLabel = 'Stock Beaker';
        massG = 58.2 + s.sourceBeakerVolumeMl;
      }
      this.balanceRig.updateReadout(occLabel, massG);
    }

    // Active drag tilt & real-time pour stream animation (for dropper bottles AND Stock Beaker pouring over flask)
    const isPouringDrag =
      this.activeDrag &&
      (this.activeDrag.dragKind === 'bottle_pour' ||
        (this.activeDrag.dragKind === 'pick_place' && this.activeZone?.id === 'flask_pour'));
    if (isPouringDrag && this.activeDrag) {
      const targetTilt = this.activeZone ? -(this.activeDrag.tiltRad ?? 0.9) : 0;
      this.activeDrag.root.rotation.z = THREE.MathUtils.damp(
        this.activeDrag.root.rotation.z,
        targetTilt,
        15,
        delta,
      );
      if (this.activeZone) {
        this.updatePourDroplets(elapsed, this.activeDrag, this.activeZone);
        this.pourHoldTime += delta;
        if (this.pourHoldTime >= 0.22 && !this.pourTriggered) {
          this.pourTriggered = true;
          this.callbacks.onLabAction(this.activeZone.action);
        }
      } else {
        this.pourHoldTime = 0;
        this.hidePourDroplets();
      }
    } else {
      this.hidePourDroplets();
    }

    // Update Burette + Vessel + Stirrer
    if (this.buretteRig) {
      this.buretteRig.setLiquidVolume(s.buretteVolumeAdded);
      this.buretteRig.setStopcockOpen(s.stopcockOpen, s.stopcockAngle);

      if (s.stopcockOpen && s.buretteVolumeAdded < 50 && s.flaskStation === 'stirrer') {
        this.buretteRig.dropletMesh.visible = true;
        const speed = 2.4 + s.stopcockAngle * 3.0;
        this.dropletY -= delta * speed;
        if (this.dropletY < 0.65) {
          this.dropletY = 1.36;
        }
        this.buretteRig.dropletMesh.position.y = this.dropletY;
      } else {
        this.buretteRig.dropletMesh.visible = false;
        this.dropletY = 1.36;
      }
    }

    if (this.stirrerRig) {
      this.stirrerRig.setRpmVisual(s.stirrerRpm);
    }

    if (this.vesselRig) {
      const app = getVesselLiquidAppearance(s);
      this.vesselRig.setLiquidState(app.color, app.opacity, app.fillFraction);
      this.vesselRig.liquidUniforms.uTime.value = elapsed;
      const onStirrer = s.flaskStation === 'stirrer';
      const swirlNorm = onStirrer ? THREE.MathUtils.clamp(s.stirrerRpm / 600, 0, 1) : 0;
      this.vesselRig.liquidUniforms.uSwirl.value = swirlNorm;
      if (onStirrer) {
        this.vesselRig.stirBar.rotation.y += delta * (s.stirrerRpm / 60) * Math.PI * 0.45;
      }
    }

    if (this.phRig) {
      const ph = computeExp3Ph(s.buretteVolumeAdded, s.samplePresetIndex);
      this.phRig.updateReadout(ph, s.phCalibrated, s.electrodeImmersed && s.flaskStation === 'stirrer');
    }

    if (this.condRig) {
      const cond = computeExp5Conductance(s.buretteVolumeAdded, s.samplePresetIndex);
      this.condRig.updateReadout(cond, s.electrodeImmersed && s.flaskStation === 'stirrer');
    }

    if (this.colorimeterRig) {
      const { absorbance, transmittance } = computeColorimeterReadings(s);
      this.colorimeterRig.updateState({
        nm: s.selectedFilterNm,
        abs: absorbance,
        pctT: transmittance,
        lidOpen: s.cuvetteLidOpen,
        cuvetteInserted: s.cuvetteInserted,
        selectedFlask: s.selectedFlaskIndex,
      });
    }

    if (this.coalRig) {
      this.coalRig.updateState({
        massG: s.crucibleCurrentMassG,
        tempC: this.furnaceDisplayTempC,
        doorOpen: s.furnaceDoorOpen,
        crucibleLocation: s.crucibleLocation,
        lidOn: s.crucibleLidOn,
        coalSampleAdded: s.coalSampleAdded,
        stage: s.coalStage,
      });
    }

    if (this.electroRig) {
      const stats = computeElectroplatingStats(s);
      const prog = THREE.MathUtils.clamp(s.platingTimeMin / 60, 0, 1);
      this.electroRig.updateState({
        metal: s.platingMetal,
        voltageV: s.platingVoltageV,
        currentA: stats.currentA,
        powerOn: s.platingPowerOn,
        cathodeOnScale: s.cathodeOnScale,
        cathodeLifted: s.cathodeLifted,
        cathodeMassG: s.initialCathodeMassG + stats.depositedMassG,
        progress: prog,
        timeSec: elapsed,
      });
    }

    if (this.resinRig) {
      const targetBeakerPos =
        this.vesselMeta?.freeBenchPos ??
        (s.flaskStation === 'burner'
          ? this.burnerGauzePos
          : s.flaskStation === 'balance'
          ? this.balancePanPos
          : this.stirrerPlatePos);
      if (this.activeDrag?.root !== this.resinRig.beakerRig.group) {
        this.resinRig.beakerRig.group.position.x = THREE.MathUtils.damp(this.resinRig.beakerRig.group.position.x, targetBeakerPos.x, 18, delta);
        this.resinRig.beakerRig.group.position.y = THREE.MathUtils.damp(this.resinRig.beakerRig.group.position.y, targetBeakerPos.y, 18, delta);
        this.resinRig.beakerRig.group.position.z = THREE.MathUtils.damp(this.resinRig.beakerRig.group.position.z, targetBeakerPos.z, 18, delta);
      }
      const bx = this.resinRig.beakerRig.group.position.x;
      const by = this.resinRig.beakerRig.group.position.y;
      const bz = this.resinRig.beakerRig.group.position.z;
      for (let i = 0; i < this.flaskPourZones.length; i++) {
        this.flaskPourZones[i].position.set(bx, by + 1.07, bz);
      }
      if (this.resinRig.glassRod.userData.dragMeta) {
        const rodMeta = this.resinRig.glassRod.userData.dragMeta as DraggableMeta;
        rodMeta.stirCenter?.set(bx, by + 0.77, bz);
      }
      if (!this.manualRodActive) {
        this.resinRig.glassRod.position.x = THREE.MathUtils.damp(this.resinRig.glassRod.position.x, bx + (s.reactionRunning ? 0.08 * Math.cos(elapsed * 3.8) : 0.08), 12, delta);
        this.resinRig.glassRod.position.y = THREE.MathUtils.damp(this.resinRig.glassRod.position.y, by + 0.77, 12, delta);
        this.resinRig.glassRod.position.z = THREE.MathUtils.damp(this.resinRig.glassRod.position.z, bz + (s.reactionRunning ? 0.08 * Math.sin(elapsed * 3.8) : 0), 12, delta);
      }

      const prog = THREE.MathUtils.clamp(s.reactionTimeSec / 300, 0, 1);
      const volFrac =
        (s.aceticAdded ? 0.24 : 0) + (s.formalinAdded ? 0.16 : 0) + (s.hclCatalystAdded ? 0.08 : 0);
      this.resinRig.updateState({
        tempC: s.reactionTempC,
        progress: prog,
        volFrac,
        running: s.reactionRunning,
        rodDragged: true, // rod positioning managed above for movable beaker
        timeSec: elapsed,
      });
    }

    if (this.qdRig) {
      const volFrac = (s.tePrecursorAdded ? 0.28 : 0) + (s.cdPrecursorAdded ? 0.26 : 0);
      this.qdRig.updateState({
        step: s.qdStep,
        uvOn: s.qdUvLampOn,
        centrifugeRpm: s.qdCentrifugeRpm,
        emissionNm: s.qdEmissionNm,
        diameterNm: s.qdParticleDiameterNm,
        volFrac,
        cdAdded: s.cdPrecursorAdded,
        timeSec: elapsed,
        delta,
      });
    }
  }

  private onResize = () => {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 240);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private updatePointer(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private findClosestDropZone(zones: DragDropZone[] | undefined, activeMeta?: DraggableMeta): DragDropZone | null {
    if (!zones) return null;
    let best: DragDropZone | null = null;
    let bestScore = Infinity;
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const aspect = this.camera.aspect;

    // Container AABB centered at active object world position
    if (activeMeta) {
      const ext = activeMeta.colliderHalfExtents;
      _containerSize.set(
        (ext ? ext.x : 0.32) * 2,
        (ext ? ext.y : 0.45) * 2,
        (ext ? ext.z : 0.32) * 2,
      );
      _containerBox.setFromCenterAndSize(activeMeta.root.position, _containerSize);
    }

    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];

      // 1) Physical 3D AABB station collision check
      if (activeMeta && z.colliderHalfExtents) {
        _stationSize.set(
          z.colliderHalfExtents.x * 2,
          z.colliderHalfExtents.y * 2,
          z.colliderHalfExtents.z * 2,
        );
        _stationBox.setFromCenterAndSize(z.position, _stationSize);
        if (_containerBox.intersectsBox(_stationBox)) {
          const dist3D = _containerBox.getCenter(_dragHit).distanceTo(z.position);
          const colScore = dist3D * 0.14;
          if (colScore < bestScore) {
            best = z;
            bestScore = colScore;
          }
        }
      }

      // 2) Apparent screen-space circular overlap (camera-pitch independent)
      _projVec.copy(z.position).project(this.camera);
      if (_projVec.z >= -1 && _projVec.z <= 1) {
        const camDist = Math.max(0.5, z.position.distanceTo(this.camera.position));
        const maxScreenR = Math.max(0.18, (z.radius * 1.08) / (camDist * tanHalfFov));
        const sDist = Math.hypot((_projVec.x - _pointer.x) * aspect, _projVec.y - _pointer.y);
        if (sDist <= maxScreenR && sDist < bestScore) {
          best = z;
          bestScore = sDist;
        }
      }

      // 3) Top-down horizontal plane fallback
      _dragPlane.set(_upVec, -z.position.y);
      if (this.raycaster.ray.intersectPlane(_dragPlane, _dragHit)) {
        const d3 = Math.hypot(_dragHit.x - z.position.x, _dragHit.z - z.position.z);
        if (d3 <= z.radius) {
          const norm3 = (d3 / z.radius) * 0.16;
          if (norm3 < bestScore) {
            best = z;
            bestScore = norm3;
          }
        }
      }
    }
    return best;
  }

  private handlePipetteVolumeDrag(dy: number) {
    if (!this.pipetteRig) return;
    const cap = this.pipetteRig.capacityMl;
    const loc = this.stateRef.pipetteLocation;
    const maxAvailFromBeaker = Math.min(cap, this.pipetteDragStartVol + this.stateRef.sourceBeakerVolumeMl);

    if (loc === 'beaker') {
      // Dragging UP (-dy) draws liquid into pipette in real time
      const deltaMl = (-dy / 130) * cap;
      const nextVol = THREE.MathUtils.clamp(
        Number((this.pipetteDragStartVol + deltaMl).toFixed(2)),
        0,
        Number(maxAvailFromBeaker.toFixed(2)),
      );
      this.pipetteFlowDir = nextVol > this.pipetteLastEmittedVol + 0.02 ? 1 : nextVol < this.pipetteLastEmittedVol - 0.02 ? -1 : 0;
      if (Math.abs(nextVol - this.pipetteLastEmittedVol) >= 0.05) {
        this.pipetteLastEmittedVol = nextVol;
        this.callbacks.onLabAction({ type: 'pipette_draw', volumeMl: nextVol });
      }
      this.callbacks.onActiveDragChange?.({
        label: `Pipette Aspirating from Beaker`,
        instruction: `Drag UP to draw · Drag sideways to transfer to Flask`,
        volumeBadge: `${nextVol.toFixed(2)} / ${cap.toFixed(0)} mL`,
      });
    } else if (loc === 'flask') {
      // Dragging DOWN (+dy) dispenses precise volume into conical flask in real time
      const deltaDispense = Math.max(0, (dy / 120) * cap);
      const nextVol = THREE.MathUtils.clamp(Number((this.pipetteDragStartVol - deltaDispense).toFixed(2)), 0, cap);
      const stepDispensed = Math.max(0, Number((this.pipetteLastEmittedVol - nextVol).toFixed(2)));
      this.pipetteFlowDir = stepDispensed > 0.01 && nextVol > 0.01 ? -1 : 0;
      if (stepDispensed >= 0.05 || (nextVol === 0 && this.pipetteLastEmittedVol > 0)) {
        this.pipetteLastEmittedVol = nextVol;
        this.callbacks.onLabAction({
          type: 'pipette_dispense',
          volumeMl: nextVol,
          deltaDispensedMl: stepDispensed,
        });
      }
      this.callbacks.onActiveDragChange?.({
        label: `Pipette Dispensing into Flask`,
        instruction: nextVol > 0.05 ? `Drag DOWN to deliver solution into flask` : `Delivery Complete (0.00 mL left)`,
        volumeBadge: `${nextVol.toFixed(2)} / ${cap.toFixed(0)} mL`,
      });
    } else {
      this.callbacks.onActiveDragChange?.({
        label: `Pipette on Stand`,
        instruction: `Drag Glass Pipette into Stock Beaker first to draw liquid`,
        volumeBadge: `${this.stateRef.pipetteVolumeMl.toFixed(2)} / ${cap.toFixed(0)} mL`,
      });
    }
  }

  private handleDragMove(e: PointerEvent) {
    if (!this.activeDrag) return;
    const m = this.activeDrag;

    const dx = e.clientX - this.pointerDownClient.x;
    const dy = e.clientY - this.pointerDownClient.y;
    if (Math.hypot(dx, dy) > 5) {
      this.dragMoved = true;
    }

    if (m.dragKind === 'pipette_bulb') {
      this.handlePipetteVolumeDrag(dy);
      return;
    }

    if (m.dragKind === 'pipette_move' && this.pipetteSubMode !== 'move') {
      if (this.pipetteSubMode === 'undecided' && Math.hypot(dx, dy) > 7) {
        if (Math.abs(dy) > Math.abs(dx) * 1.25) {
          this.pipetteSubMode = 'volume';
          this.handlePipetteVolumeDrag(dy);
          return;
        }
        this.pipetteSubMode = 'move';
        this.pipetteFlowDir = 0;
      } else if (this.pipetteSubMode === 'volume') {
        this.handlePipetteVolumeDrag(dy);
        return;
      }
    }

    if (m.dragKind === 'rotary_dial') {
      const deltaNorm = dx * (m.sensitivity ?? 0.006);
      const nextNorm =
        m.targetId === 'mol_turntable'
          ? this.dragStartNorm + deltaNorm
          : THREE.MathUtils.clamp(this.dragStartNorm + deltaNorm, 0, 1);
      m.onDialChange?.(nextNorm);
      this.callbacks.onActiveDragChange?.({
        label: m.label,
        instruction: m.hint,
      });
      return;
    }

    if (m.dragKind === 'linear_slide') {
      const minY = m.slideMinY ?? 0;
      const maxY = m.slideMaxY ?? 0.68;
      // Moving mouse up (-dy) increases Y; moving mouse down (+dy) dips electrode
      const nextY = THREE.MathUtils.clamp(this.dragStartY - dy * 0.0055, minY, maxY);
      m.root.position.y = nextY;
      m.onSlideChange?.(nextY);
      this.callbacks.onActiveDragChange?.({
        label: m.label,
        instruction: nextY < (minY + maxY) * 0.45 ? 'Probe Immersed in Solution' : 'Lifted in Air — Drag down to dip',
      });
      return;
    }

    if (m.dragKind === 'stir_rod') {
      this.updatePointer(e);
      this.raycaster.setFromCamera(_pointer, this.camera);
      _dragPlane.setFromNormalAndCoplanarPoint(_upVec, m.stirCenter!);
      if (this.raycaster.ray.intersectPlane(_dragPlane, _dragHit)) {
        const cx = m.stirCenter!.x;
        const cz = m.stirCenter!.z;
        const vx = _dragHit.x - cx;
        const vz = _dragHit.z - cz;
        const r = Math.min(m.stirRadius ?? 0.14, Math.hypot(vx, vz));
        const ang = Math.atan2(vz, vx);
        m.root.position.set(cx + Math.cos(ang) * r, m.stirCenter!.y, cz + Math.sin(ang) * r);
        let dAng = ang - this.lastStirAngle;
        while (dAng > Math.PI) dAng -= Math.PI * 2;
        while (dAng < -Math.PI) dAng += Math.PI * 2;
        if (Math.abs(dAng) > 0.03) {
          m.onStirDelta?.(Math.abs(dAng));
          this.lastStirAngle = ang;
        }
      }
      return;
    }

    // Horizontal benchtop displacement ('bottle_pour', 'pick_place', 'pipette_move', 'bench_prop') + collision snap
    this.updatePointer(e);
    this.raycaster.setFromCamera(_pointer, this.camera);
    _dragPlane.setFromNormalAndCoplanarPoint(_upVec, this.dragPlaneAnchor);
    let nextX = m.root.position.x;
    let nextZ = m.root.position.z;
    if (Math.abs(this.raycaster.ray.direction.y) > 0.04 && this.raycaster.ray.intersectPlane(_dragPlane, _dragHit)) {
      nextX = THREE.MathUtils.clamp(_dragHit.x + this.dragGrabOffset.x, -3.3, 3.3);
      nextZ = THREE.MathUtils.clamp(_dragHit.z + this.dragGrabOffset.z, -2.05, 2.05);
    }

    const glideY = this.dragMoved ? this.dragHoverTargetY : m.root.position.y;
    m.root.position.set(nextX, glideY, nextZ);

    if (m.dragKind === 'bench_prop') {
      if (m.linkedPosRef) {
        m.linkedPosRef.set(nextX, m.restY ?? 0, nextZ);
        if (m.linkedOffset) m.linkedPosRef.add(m.linkedOffset);
      }
      this.callbacks.onActiveDragChange?.({
        label: `Moving: ${m.label}`,
        instruction: 'Slide across benchtop — Release to place station',
      });
      return;
    }

    const zone = this.findClosestDropZone(m.dropZones, m);
    this.activeZone = zone;
    this.updateDropRings(m.dropZones, zone);

    if (zone) {
      const isPourTarget = m.dragKind === 'bottle_pour' || zone.id === 'flask_pour';
      const pourOffsetX = isPourTarget ? -0.32 : 0;
      const targetY = isPourTarget
        ? Math.max(m.hoverY ?? 1.45, zone.position.y + 0.08)
        : m.dragKind === 'pipette_move'
        ? Math.max(0.4, zone.position.y - 0.55)
        : zone.position.y + 0.06;
      m.root.position.set(zone.position.x + pourOffsetX, targetY, zone.position.z);
    }

    if (m.dragKind === 'pick_place' && m.targetId === 'plating_cathode') {
      m.root.rotation.z = THREE.MathUtils.clamp(
        (m.root.position.x - 0.5) * 0.45,
        0,
        Math.PI / 2,
      );
    }

    const volBadge =
      m.dragKind === 'pipette_move' && this.pipetteRig
        ? `${this.stateRef.pipetteVolumeMl.toFixed(2)} / ${this.pipetteRig.capacityMl.toFixed(0)} mL`
        : undefined;

    this.callbacks.onActiveDragChange?.({
      label: `Moving: ${m.label}`,
      instruction: zone
        ? m.dragKind === 'bottle_pour' || zone.id === 'flask_pour'
          ? 'Pouring into vessel...'
          : 'Station detected — Release to dock'
        : 'Drag across benchtop — Release anywhere to place',
      readyDropLabel: zone?.label,
      volumeBadge: volBadge,
    });
  }

  private onPointerMove = (e: PointerEvent) => {
    if (this.activeDrag) {
      this.handleDragMove(e);
      return;
    }

    if (e.target !== this.renderer.domElement) {
      if (this.lastHoverId !== null) {
        this.lastHoverId = null;
        this.callbacks.onHoverChange(null);
      }
      return;
    }

    const now = performance.now();
    if (now - this.lastHoverCheck < 50) return;
    this.lastHoverCheck = now;

    this.updatePointer(e);
    this.raycaster.setFromCamera(_pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.experimentGroup.children, true);

    if (hits.length > 0 && hits[0].object.userData.interactiveId) {
      const ud = hits[0].object.userData;
      const meta = ud.dragMeta as DraggableMeta | undefined;
      this.renderer.domElement.style.cursor = meta ? 'grab' : 'pointer';
      if (this.lastHoverId !== ud.interactiveId) {
        this.lastHoverId = ud.interactiveId;
        const dragMode: InteractiveHitInfo['dragMode'] = meta
          ? meta.dragKind === 'bottle_pour'
            ? 'pour'
            : meta.dragKind === 'pick_place' || meta.dragKind === 'bench_prop'
            ? 'place'
            : meta.dragKind === 'rotary_dial'
            ? 'rotate'
            : meta.dragKind === 'linear_slide'
            ? 'slide'
            : meta.dragKind === 'pipette_move' || meta.dragKind === 'pipette_bulb'
            ? 'pipette'
            : 'stir'
          : ud.interactiveId.startsWith('atom_') || ud.interactiveId.startsWith('bond_')
          ? 'inspect'
          : 'toggle';

        this.callbacks.onHoverChange({
          targetId: ud.interactiveId,
          label: ud.interactiveLabel,
          hint: ud.interactiveHint,
          dragMode,
        });
      }
    } else {
      this.renderer.domElement.style.cursor = 'grab';
      if (this.lastHoverId !== null) {
        this.lastHoverId = null;
        this.callbacks.onHoverChange(null);
      }
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    this.pointerDownClient.x = e.clientX;
    this.pointerDownClient.y = e.clientY;
    this.dragMoved = false;
    this.pourHoldTime = 0;
    this.pourTriggered = false;

    this.updatePointer(e);
    this.raycaster.setFromCamera(_pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.experimentGroup.children, true);

    if (hits.length > 0 && hits[0].object.userData.dragMeta) {
      const meta = hits[0].object.userData.dragMeta as DraggableMeta;
      this.activeDrag = meta;
      this.controls.enabled = false;
      this.renderer.domElement.style.cursor = 'grabbing';

      if (meta.dragKind === 'pipette_bulb' || meta.dragKind === 'pipette_move') {
        this.pipetteDragStartVol = this.stateRef.pipetteVolumeMl;
        this.pipetteLastEmittedVol = this.stateRef.pipetteVolumeMl;
        this.pipetteFlowDir = 0;
        const dockedInVessel = this.stateRef.pipetteLocation === 'beaker' || this.stateRef.pipetteLocation === 'flask';
        this.pipetteSubMode =
          meta.dragKind === 'pipette_bulb'
            ? 'volume'
            : dockedInVessel
            ? 'undecided'
            : 'move';
      }

      if (meta.dragKind === 'rotary_dial') {
        this.dragStartNorm = meta.getNorm ? meta.getNorm() : 0;
      } else if (meta.dragKind === 'linear_slide') {
        this.dragStartY = meta.root.position.y;
      } else if (meta.dragKind === 'stir_rod') {
        this.manualRodActive = true;
        this.lastStirAngle = Math.atan2(
          meta.root.position.z - meta.stirCenter!.z,
          meta.root.position.x - meta.stirCenter!.x,
        );
      } else if (meta.dragKind !== 'pipette_bulb') {
        const hitPt = hits[0].point;
        this.dragPlaneAnchor.copy(hitPt);
        this.dragGrabOffset.set(meta.root.position.x - hitPt.x, 0, meta.root.position.z - hitPt.z);
        const baseRestY = meta.restY ?? meta.homePos.y;
        this.dragHoverTargetY =
          meta.dragKind === 'bench_prop'
            ? baseRestY + 0.12
            : meta.dragKind === 'bottle_pour'
            ? Math.max(baseRestY + 0.24, Math.min(0.65, meta.hoverY ?? 0.45))
            : Math.max(baseRestY, meta.root.position.y) + 0.22;
        const zone = this.findClosestDropZone(meta.dropZones, meta);
        this.activeZone = zone;
        if (meta.dragKind !== 'bench_prop') {
          this.updateDropRings(meta.dropZones, zone);
        }
      }

      this.callbacks.onActiveDragChange?.({
        label: `Holding: ${meta.label}`,
        instruction: meta.hint,
        readyDropLabel: this.activeZone?.label,
        volumeBadge:
          (meta.dragKind === 'pipette_move' || meta.dragKind === 'pipette_bulb') && this.pipetteRig
            ? `${this.stateRef.pipetteVolumeMl.toFixed(2)} / ${this.pipetteRig.capacityMl.toFixed(0)} mL`
            : undefined,
      });
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.activeDrag) {
      const m = this.activeDrag;
      const zone = this.activeZone;
      const wasDrag = this.dragMoved;

      if (wasDrag) {
        if (m.dragKind === 'bench_prop') {
          const rx = m.root.position.x;
          const rz = m.root.position.z;
          const ry = m.restY ?? m.homePos.y;
          m.root.position.set(rx, ry, rz);
          m.homePos.set(rx, ry, rz);
          if (m.linkedPosRef) {
            m.linkedPosRef.set(rx, ry, rz);
            if (m.linkedOffset) m.linkedPosRef.add(m.linkedOffset);
          }
        } else if (m.dragKind === 'bottle_pour') {
          if (zone && !this.pourTriggered) {
            this.callbacks.onLabAction(zone.action);
          } else if (!zone) {
            m.homePos.set(m.root.position.x, m.restY ?? m.homePos.y, m.root.position.z);
          }
        } else if (
          m.dragKind === 'pick_place' ||
          (m.dragKind === 'pipette_move' && this.pipetteSubMode === 'move')
        ) {
          if (zone) {
            m.freeBenchPos = null;
            if (!this.pourTriggered) {
              this.callbacks.onLabAction(zone.action);
            }
          } else {
            const dropY = m.restY ?? m.homePos.y;
            m.freeBenchPos = new THREE.Vector3(m.root.position.x, dropY, m.root.position.z);
            if (m === this.vesselMeta) {
              this.callbacks.onLabAction({ type: 'place_flask_station', station: 'bench' });
            } else if (m === this.sourceBeakerMeta) {
              this.callbacks.onLabAction({ type: 'place_source_beaker_station', station: 'bench' });
            } else if (m === this.pipetteMeta) {
              this.callbacks.onLabAction({ type: 'dock_pipette', location: 'bench' });
            }
          }
        }
      } else if (m.dragKind === 'pipette_bulb' && this.pipetteRig) {
        const cap = this.pipetteRig.capacityMl;
        if (this.stateRef.pipetteLocation === 'beaker') {
          const fill = Math.min(cap, this.stateRef.pipetteVolumeMl + this.stateRef.sourceBeakerVolumeMl);
          this.callbacks.onLabAction({ type: 'pipette_draw', volumeMl: Number(fill.toFixed(2)) });
        } else if (this.stateRef.pipetteLocation === 'flask' && this.stateRef.pipetteVolumeMl > 0) {
          this.callbacks.onLabAction({
            type: 'pipette_dispense',
            volumeMl: 0,
            deltaDispensedMl: this.stateRef.pipetteVolumeMl,
          });
        }
      } else if (m.onTapAction) {
        this.callbacks.onLabAction(m.onTapAction);
      }

      this.activeDrag = null;
      this.activeZone = null;
      this.manualRodActive = false;
      this.pipetteFlowDir = 0;
      this.pipetteSubMode = 'move';
      this.controls.enabled = true;
      this.renderer.domElement.style.cursor = 'grab';
      this.hideDropRings();
      this.hidePourDroplets();
      this.callbacks.onActiveDragChange?.(null);
      return;
    }

    const dist = Math.hypot(e.clientX - this.pointerDownClient.x, e.clientY - this.pointerDownClient.y);
    if (dist > 6) return;

    this.updatePointer(e);
    this.raycaster.setFromCamera(_pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.experimentGroup.children, true);
    if (hits.length > 0 && hits[0].object.userData.interactiveId) {
      this.callbacks.onLabAction({ type: 'trigger', targetId: hits[0].object.userData.interactiveId });
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost?.(true);
  };

  private onContextRestored = () => {
    this.callbacks.onContextLost?.(false);
  };

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.onPointerDown, { capture: true });
    el.addEventListener('webglcontextlost', this.onContextLost);
    el.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const delta = Math.min((now - this.lastFrameMs) / 1000, 0.12);
      this.lastFrameMs = now;
      const elapsed = (now - this.startMs) / 1000;
      this.updateFrame(delta, elapsed);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    tick();
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onPointerDown, { capture: true });
    el.removeEventListener('webglcontextlost', this.onContextLost);
    el.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.clearActiveRigs();
    this.controls.dispose();
    this.renderer.dispose();
    if (el.parentElement) {
      el.parentElement.removeChild(el);
    }
  }
}
