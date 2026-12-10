import * as THREE from 'three';
import {
  createBorosilicateGlassMaterial,
  createBuretteScaleTexture,
  createLabWallTileTexture,
  createLiquidMaterial,
  createPhenolicBenchTextures,
  createVesselScaleTexture,
  InstrumentDisplayCanvas,
  LiquidShaderUniforms,
  MaterialFactoryOptions,
} from '../materials';

import { LabAction } from '../../types/lab';

export interface DragDropZone {
  id: string;
  label: string;
  position: THREE.Vector3; // world coords
  radius: number;
  colliderHalfExtents?: THREE.Vector3;
  action: LabAction;
}

export interface DraggableMeta {
  dragKind:
    | 'bottle_pour'
    | 'rotary_dial'
    | 'linear_slide'
    | 'pick_place'
    | 'stir_rod'
    | 'pipette_move'
    | 'pipette_bulb'
    | 'bench_prop';
  root: THREE.Object3D;
  targetId: string;
  label: string;
  hint: string;
  homePos: THREE.Vector3;
  homeRot: THREE.Euler;
  restY?: number;
  freeBenchPos?: THREE.Vector3 | null;
  linkedPosRef?: THREE.Vector3;
  linkedOffset?: THREE.Vector3;
  hoverY?: number;
  tiltRad?: number;
  pourColor?: number;
  colliderHalfExtents?: THREE.Vector3;
  dropZones?: DragDropZone[];
  // rotary_dial:
  axis?: 'x' | 'y' | 'z';
  sensitivity?: number;
  getNorm?: () => number;
  onDialChange?: (norm: number) => void;
  // linear_slide:
  slideMinY?: number;
  slideMaxY?: number;
  onSlideChange?: (y: number) => void;
  // stir_rod:
  stirCenter?: THREE.Vector3;
  stirRadius?: number;
  onStirDelta?: (radDelta: number) => void;
  // optional quick tap action
  onTapAction?: LabAction;
}

export function registerInteractive(
  obj: THREE.Object3D,
  targetId: string,
  label: string,
  hint: string,
) {
  obj.traverse((child) => {
    child.userData.interactiveId = targetId;
    child.userData.interactiveLabel = label;
    child.userData.interactiveHint = hint;
    child.layers.enable(1);
  });
}

export function registerDraggable(obj: THREE.Object3D, meta: DraggableMeta) {
  obj.userData.dragMeta = meta;
  obj.traverse((child) => {
    child.userData.dragMeta = meta;
    child.userData.interactiveId = meta.targetId;
    child.userData.interactiveLabel = meta.label;
    child.userData.interactiveHint = meta.hint;
    child.layers.enable(1);
  });
}

export function createDropZoneIndicator(radius = 0.28, colorHex = 0x0284c7): THREE.Mesh {
  const geo = new THREE.RingGeometry(radius * 0.78, radius, 32);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.75,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 5;
  mesh.visible = false;
  return mesh;
}

function createReagentLabelTexture(title: string, subtitle: string, stripeHex: string, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = stripeHex;
  ctx.fillRect(0, 0, 256, 18);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 252, 124);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 128, 64);

  ctx.fillStyle = '#475569';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillText(subtitle, 128, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Physical laboratory bay: phenolic resin benchtop at y = 0,
 * brushed stainless edge trim, rear reagent shelf, and tiled wall.
 */
export function createLabEnvironmentArchitecture(opts: MaterialFactoryOptions): THREE.Group {
  const group = new THREE.Group();
  group.name = 'LabArchitecture';

  const benchTex = createPhenolicBenchTextures(opts.maxAnisotropy);
  const benchMat = new THREE.MeshStandardMaterial({
    map: benchTex.map,
    roughnessMap: benchTex.roughnessMap,
    roughness: 0.42,
    metalness: 0.04,
  });

  // Main phenolic bench slab (top sits exactly at y = 0)
  const slabGeo = new THREE.BoxGeometry(22, 0.45, 9.5);
  const slab = new THREE.Mesh(slabGeo, benchMat);
  slab.position.set(0, -0.225, 0.2);
  slab.receiveShadow = true;
  group.add(slab);

  // Front beveled stainless steel/anodized edge trim
  const trimMat = new THREE.MeshPhysicalMaterial({
    color: 0x94a3b8,
    metalness: 0.85,
    roughness: 0.28,
    anisotropy: 0.65,
  });
  const trim = new THREE.Mesh(new THREE.BoxGeometry(22, 0.08, 0.08), trimMat);
  trim.position.set(0, -0.04, 4.96);
  group.add(trim);

  // Rear phenolic backsplash curb
  const curb = new THREE.Mesh(new THREE.BoxGeometry(22, 0.32, 0.16), benchMat);
  curb.position.set(0, 0.16, -3.7);
  curb.receiveShadow = true;
  curb.castShadow = true;
  group.add(curb);

  // Architectural ceramic tiled lab wall
  const wallTex = createLabWallTileTexture(opts.maxAnisotropy);
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    roughness: 0.78,
    metalness: 0.02,
  });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(24, 11), wallMat);
  wall.position.set(0, 4.8, -3.82);
  wall.receiveShadow = true;
  group.add(wall);

  // Rear reagent shelf positioned cleanly on upper-right lab wall bay (leaves top-left title clear)
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.12, 1.0), benchMat);
  shelf.position.set(4.0, 4.15, -3.35);
  shelf.castShadow = true;
  shelf.receiveShadow = true;
  group.add(shelf);

  const bracketMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.8, roughness: 0.3 });
  [1.8, 6.2].forEach((bx) => {
    const upright = new THREE.Mesh(new THREE.BoxGeometry(0.1, 4.0, 0.08), bracketMat);
    upright.position.set(bx, 2.15, -3.76);
    group.add(upright);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.9), bracketMat);
    arm.position.set(bx, 4.06, -3.36);
    group.add(arm);
  });

  // Background shelf stock reagent bottles arranged cleanly on upper-right lab shelf
  const shelfBottles = [
    { x: 2.05, title: 'EDTA', sub: '0.01 M', stripe: '#0284c7', amber: false, liq: 0xdbeafe },
    { x: 2.95, title: 'BUFFER', sub: 'pH 10.0', stripe: '#0d9488', amber: false, liq: 0xe2f1f8 },
    { x: 3.85, title: 'NaOH', sub: '0.30 N', stripe: '#2563eb', amber: false, liq: 0xeff6ff },
    { x: 4.75, title: 'CuSO₄', sub: '0.10 M', stripe: '#0369a1', amber: false, liq: 0x0284c7 },
    { x: 5.65, title: 'EBT', sub: 'IND', stripe: '#7c3aed', amber: true, liq: 0x4c1d95 },
  ];

  const glassMat = createBorosilicateGlassMaterial(opts);
  const amberGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x78350f,
    roughness: 0.12,
    metalness: 0.0,
    clearcoat: 0.9,
    transparent: true,
    opacity: opts.isSoftwareGl ? 0.78 : 0.88,
  });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45, metalness: 0.05 });

  shelfBottles.forEach((b) => {
    const bg = new THREE.Group();
    bg.position.set(b.x, 4.21, -3.32);

    const bodyMat = b.amber ? amberGlassMat : glassMat;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.68, 24), bodyMat);
    body.position.y = 0.34;
    body.castShadow = true;
    bg.add(body);

    const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.24, 0.16, 24), bodyMat);
    shoulder.position.y = 0.76;
    bg.add(shoulder);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.14, 20), capMat);
    cap.position.y = 0.9;
    bg.add(cap);

    if (!b.amber) {
      const liq = new THREE.Mesh(
        new THREE.CylinderGeometry(0.215, 0.215, 0.48, 20),
        new THREE.MeshPhysicalMaterial({
          color: b.liq,
          roughness: 0.1,
          transparent: true,
          opacity: 0.6,
        }),
      );
      liq.position.y = 0.26;
      bg.add(liq);
    }

    const labelTex = createReagentLabelTexture(b.title, b.sub, b.stripe, opts.maxAnisotropy);
    const labelGeo = new THREE.CylinderGeometry(0.243, 0.243, 0.36, 20, 1, true, -Math.PI * 0.36, Math.PI * 0.72);
    const labelMesh = new THREE.Mesh(
      labelGeo,
      new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -1 }),
    );
    labelMesh.position.y = 0.36;
    bg.add(labelMesh);

    group.add(bg);
  });

  return group;
}

/**
 * Heavy cast-iron laboratory retort stand with stainless rod and double-jaw burette clamp.
 */
export function createRetortStand(clampHeightY = 2.65): THREE.Group {
  const group = new THREE.Group();
  group.name = 'RetortStand';

  const castIronMat = new THREE.MeshStandardMaterial({
    color: 0x262d36,
    roughness: 0.68,
    metalness: 0.28,
  });
  const steelMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbd5e1,
    metalness: 0.92,
    roughness: 0.2,
    anisotropy: 0.7,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.85,
    metalness: 0.02,
  });

  // Rectangular base plate with beveled profile
  const baseShape = new THREE.Shape();
  const bw = 1.65;
  const bd = 1.15;
  baseShape.moveTo(-bw / 2, -bd / 2);
  baseShape.lineTo(bw / 2, -bd / 2);
  baseShape.lineTo(bw / 2, bd / 2);
  baseShape.lineTo(-bw / 2, bd / 2);
  baseShape.closePath();

  const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  baseGeo.rotateX(Math.PI / 2);
  const base = new THREE.Mesh(baseGeo, castIronMat);
  base.position.set(0, 0.1, 0);
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // White porcelain titration contrast tile seated on base
  const tile = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.025, 0.85),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.22, metalness: 0.02 }),
  );
  tile.position.set(0.2, 0.115, 0.05);
  tile.receiveShadow = true;
  group.add(tile);

  // Vertical stainless rod mounted at rear-left of base
  const rodX = -0.58;
  const rodZ = -0.22;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 0.12, 20), steelMat);
  collar.position.set(rodX, 0.16, rodZ);
  group.add(collar);

  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 3.85, 20), steelMat);
  rod.position.set(rodX, 2.02, rodZ);
  rod.castShadow = true;
  group.add(rod);

  // Bosshead block at clampHeightY
  const boss = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.16), castIronMat);
  boss.position.set(rodX, clampHeightY, rodZ);
  boss.castShadow = true;
  group.add(boss);

  // Thumbscrew on bosshead
  const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 14), steelMat);
  thumb.rotation.z = Math.PI / 2;
  thumb.position.set(rodX - 0.1, clampHeightY, rodZ);
  group.add(thumb);

  // Clamp arm extending from (rodX, clampHeightY, rodZ) toward burette center (0, clampHeightY, 0)
  const dx = -rodX;
  const dz = -rodZ;
  const len = Math.hypot(dx, dz);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, len - 0.08, 12), steelMat);
  arm.rotation.z = Math.PI / 2;
  arm.rotation.y = -Math.atan2(dz, dx);
  arm.position.set(rodX + dx * 0.45, clampHeightY, rodZ + dz * 0.45);
  arm.castShadow = true;
  group.add(arm);

  // Dual curved burette clamp jaws around (0, clampHeightY, 0)
  const jawGeo = new THREE.TorusGeometry(0.095, 0.018, 10, 20, Math.PI * 1.45);
  const jaw = new THREE.Mesh(jawGeo, rubberMat);
  jaw.rotation.x = Math.PI / 2;
  jaw.rotation.z = -Math.PI * 0.22;
  jaw.position.set(0, clampHeightY, 0);
  group.add(jaw);

  return group;
}

export interface BuretteRig {
  group: THREE.Group;
  stopcockHandle: THREE.Group;
  liquidMesh: THREE.Mesh;
  meniscusRing: THREE.Mesh;
  dropletMesh: THREE.Mesh;
  setLiquidVolume: (addedMl: number) => void;
  setStopcockOpen: (open: boolean, rateNorm?: number) => void;
}

/**
 * 50 mL Class-A Borosilicate Burette with LatheGeometry profile, graduated scale,
 * rotatable PTFE stopcock valve, concave meniscus liquid column, and falling droplet.
 */
export function createBuretteAssembly(opts: MaterialFactoryOptions): BuretteRig {
  const group = new THREE.Group();
  group.name = 'BuretteAssembly';

  const glassMat = createBorosilicateGlassMaterial(opts);
  const barrelBottomY = 1.72;
  const barrelTopY = 3.74;
  const barrelHeight = barrelTopY - barrelBottomY;
  const rOuter = 0.072;
  const rInner = 0.056;

  // Lathe profile for hollow burette tube + tapered tip + flared top rim
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.014, 1.38), // tip outer bottom
    new THREE.Vector2(0.022, 1.49), // tapered jet
    new THREE.Vector2(0.048, 1.62), // stopcock seat lower
    new THREE.Vector2(0.052, 1.70),
    new THREE.Vector2(rOuter, barrelBottomY),
    new THREE.Vector2(rOuter, barrelTopY - 0.04),
    new THREE.Vector2(rOuter + 0.022, barrelTopY), // flared funnel lip
    new THREE.Vector2(rOuter + 0.012, barrelTopY + 0.015),
    new THREE.Vector2(rInner, barrelTopY - 0.01),
    new THREE.Vector2(rInner, barrelBottomY),
    new THREE.Vector2(0.01, 1.38),
  ];

  const glassGeo = new THREE.LatheGeometry(pts, 32);
  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.renderOrder = 3;
  glassMesh.castShadow = true;
  group.add(glassMesh);

  // Volumetric graduation decal cylinder (0 to 50 mL along usable barrel)
  const scaleTex = createBuretteScaleTexture(opts.maxAnisotropy);
  const scaleGeo = new THREE.CylinderGeometry(rOuter + 0.002, rOuter + 0.002, barrelHeight * 0.92, 24, 1, true);
  const scaleMat = new THREE.MeshBasicMaterial({
    map: scaleTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const scaleMesh = new THREE.Mesh(scaleGeo, scaleMat);
  scaleMesh.position.y = barrelBottomY + barrelHeight * 0.5;
  scaleMesh.rotation.y = -Math.PI * 0.5; // face front +Z
  scaleMesh.renderOrder = 4;
  group.add(scaleMesh);

  // PTFE white stopcock housing & rotatable blue valve handle
  const ptfeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.02 });
  const plugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.24, 18), ptfeMat);
  plugBody.rotation.z = Math.PI / 2;
  plugBody.position.set(0, 1.64, 0);
  plugBody.castShadow = true;
  group.add(plugBody);

  const stopcockHandle = new THREE.Group();
  stopcockHandle.position.set(0.14, 1.64, 0);
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.32, metalness: 0.08 });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.08, 14), handleMat);
  stem.rotation.z = Math.PI / 2;
  stopcockHandle.add(stem);

  // Wing lever (horizontal = closed, vertical = open)
  const wing = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.048, 0.24), handleMat);
  wing.position.x = 0.035;
  wing.castShadow = true;
  stopcockHandle.add(wing);

  registerInteractive(
    stopcockHandle,
    'burette_stopcock',
    'Burette Stopcock Valve',
    'Click to open/close titrant flow',
  );
  group.add(stopcockHandle);

  // Internal liquid column inside burette (0 to 50 mL scale)
  const liqMaxH = barrelHeight * 0.88;
  const liqBaseY = barrelBottomY + 0.04;
  const liqGeo = new THREE.CylinderGeometry(rInner - 0.004, rInner - 0.004, 1.0, 20);
  liqGeo.translate(0, 0.5, 0); // pivot at bottom
  const liqMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    roughness: 0.08,
    transparent: true,
    opacity: 0.58,
    ior: 1.333,
    depthWrite: true,
  });
  const liquidMesh = new THREE.Mesh(liqGeo, liqMat);
  liquidMesh.position.y = liqBaseY;
  liquidMesh.scale.y = liqMaxH;
  liquidMesh.renderOrder = 2;
  group.add(liquidMesh);

  // Concave capillary meniscus ring at top of burette liquid
  const meniscusRing = new THREE.Mesh(
    new THREE.TorusGeometry(rInner - 0.012, 0.007, 8, 20),
    new THREE.MeshPhysicalMaterial({ color: 0x93c5fd, roughness: 0.05, transparent: true, opacity: 0.85 }),
  );
  meniscusRing.rotation.x = Math.PI / 2;
  meniscusRing.position.y = liqBaseY + liqMaxH;
  meniscusRing.renderOrder = 2;
  group.add(meniscusRing);

  // Falling droplet sphere
  const dropletMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 12, 12),
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.04,
      transparent: true,
      opacity: 0.88,
      ior: 1.333,
    }),
  );
  dropletMesh.visible = false;
  dropletMesh.position.set(0, 1.44, 0);
  group.add(dropletMesh);

  return {
    group,
    stopcockHandle,
    liquidMesh,
    meniscusRing,
    dropletMesh,
    setLiquidVolume(addedMl: number) {
      const remainingFrac = THREE.MathUtils.clamp((50 - addedMl) / 50, 0.02, 1.0);
      const h = liqMaxH * remainingFrac;
      liquidMesh.scale.y = h;
      meniscusRing.position.y = liqBaseY + h;
    },
    setStopcockOpen(open: boolean, rateNorm = 0.5) {
      const targetAngle = open ? (Math.PI / 2) * THREE.MathUtils.clamp(rateNorm, 0.25, 1) : 0;
      stopcockHandle.rotation.x = targetAngle;
    },
  };
}

export interface VesselLiquidRig {
  group: THREE.Group;
  liquidMesh: THREE.Mesh;
  liquidMaterial: THREE.MeshPhysicalMaterial;
  stirBar: THREE.Mesh;
  liquidUniforms: LiquidShaderUniforms;
  setLiquidState: (color: THREE.Color, opacity: number, fillFraction: number) => void;
}

/**
 * 250 mL Borosilicate Erlenmeyer Conical Flask with true double-walled LatheGeometry,
 * concave meniscus liquid, graduation markings, and PTFE magnetic stir bar.
 */
export function createConicalFlask(opts: MaterialFactoryOptions): VesselLiquidRig {
  const group = new THREE.Group();
  group.name = 'ConicalFlask';

  const glassMat = createBorosilicateGlassMaterial(opts);

  // Outer + inner Erlenmeyer profile (height ~ 1.38 units, base radius 0.44, neck radius 0.14)
  const flaskPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.36, 0.0),
    new THREE.Vector2(0.43, 0.05),
    new THREE.Vector2(0.435, 0.12),
    new THREE.Vector2(0.16, 0.94),
    new THREE.Vector2(0.145, 1.06),
    new THREE.Vector2(0.145, 1.31),
    new THREE.Vector2(0.175, 1.35), // beaded rim
    new THREE.Vector2(0.155, 1.365),
    new THREE.Vector2(0.125, 1.32),
    new THREE.Vector2(0.125, 1.04),
    new THREE.Vector2(0.41, 0.12),
    new THREE.Vector2(0.38, 0.03),
    new THREE.Vector2(0.0, 0.025),
  ];

  const glassGeo = new THREE.LatheGeometry(flaskPts, 40);
  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.renderOrder = 3;
  glassMesh.castShadow = true;
  group.add(glassMesh);

  // Conical printed scale decal
  const decalTex = createVesselScaleTexture('250 mL', 200, 50, opts.maxAnisotropy);
  const decalGeo = new THREE.CylinderGeometry(0.24, 0.415, 0.56, 28, 1, true, -Math.PI * 0.35, Math.PI * 0.7);
  const decalMesh = new THREE.Mesh(
    decalGeo,
    new THREE.MeshBasicMaterial({
      map: decalTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  decalMesh.position.y = 0.44;
  decalMesh.rotation.y = -Math.PI * 0.5;
  decalMesh.renderOrder = 4;
  group.add(decalMesh);

  // Conical liquid geometry with concave capillary meniscus at top
  const liqPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.03),
    new THREE.Vector2(0.39, 0.032),
    new THREE.Vector2(0.41, 0.11),
    new THREE.Vector2(0.27, 0.54),
    new THREE.Vector2(0.265, 0.57), // meniscus wall climb
    new THREE.Vector2(0.21, 0.552),
    new THREE.Vector2(0.0, 0.548),
  ];
  const liqGeo = new THREE.LatheGeometry(liqPts, 36);
  const liquidUniforms: LiquidShaderUniforms = { uTime: { value: 0 }, uSwirl: { value: 0 } };
  const liquidMaterial = createLiquidMaterial(0xdff0f8, 0.65, liquidUniforms);
  const liquidMesh = new THREE.Mesh(liqGeo, liquidMaterial);
  liquidMesh.renderOrder = 2;
  group.add(liquidMesh);

  // PTFE magnetic stir bar
  const stirBar = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.025, 0.18, 6, 12),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.02 }),
  );
  stirBar.rotation.z = Math.PI / 2;
  stirBar.position.y = 0.06;
  stirBar.renderOrder = 1;
  group.add(stirBar);

  return {
    group,
    liquidMesh,
    liquidMaterial,
    stirBar,
    liquidUniforms,
    setLiquidState(color: THREE.Color, opacity: number, fillFraction: number) {
      if (fillFraction <= 0.01 || opacity <= 0.01) {
        liquidMesh.visible = false;
        return;
      }
      liquidMesh.visible = true;
      liquidMaterial.color.copy(color);
      liquidMaterial.opacity = opacity;
      const scaleY = THREE.MathUtils.clamp(0.45 + fillFraction * 0.95, 0.35, 1.35);
      liquidMesh.scale.y = scaleY;
      // Taper XZ slightly as conical liquid rises inside cone wall
      const taper = 1.0 - (scaleY - 0.7) * 0.22;
      liquidMesh.scale.x = taper;
      liquidMesh.scale.z = taper;
    },
  };
}

/**
 * 100 mL / 250 mL Borosilicate Griffin Beaker with LatheGeometry wall thickness,
 * concave liquid meniscus, graduation decal, and magnetic stir bar.
 */
export function createBeaker(opts: MaterialFactoryOptions, scale = 1.0, label = '100 mL'): VesselLiquidRig {
  const group = new THREE.Group();
  group.name = 'BorosilicateBeaker';

  const glassMat = createBorosilicateGlassMaterial(opts);
  const rOut = 0.34 * scale;
  const rIn = 0.318 * scale;
  const h = 0.92 * scale;

  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(rOut - 0.04 * scale, 0),
    new THREE.Vector2(rOut, 0.05 * scale),
    new THREE.Vector2(rOut, h - 0.04 * scale),
    new THREE.Vector2(rOut + 0.025 * scale, h), // rolled rim
    new THREE.Vector2(rIn + 0.005 * scale, h + 0.01 * scale),
    new THREE.Vector2(rIn, h - 0.03 * scale),
    new THREE.Vector2(rIn, 0.05 * scale),
    new THREE.Vector2(0, 0.03 * scale),
  ];

  const glassMesh = new THREE.Mesh(new THREE.LatheGeometry(pts, 36), glassMat);
  glassMesh.renderOrder = 3;
  glassMesh.castShadow = true;
  group.add(glassMesh);

  const decalTex = createVesselScaleTexture(label, 100, 25, opts.maxAnisotropy);
  const decalMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(rOut + 0.002, rOut + 0.002, h * 0.78, 28, 1, true, -Math.PI * 0.35, Math.PI * 0.7),
    new THREE.MeshBasicMaterial({
      map: decalTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  decalMesh.position.y = h * 0.48;
  decalMesh.rotation.y = -Math.PI * 0.5;
  decalMesh.renderOrder = 4;
  group.add(decalMesh);

  // Liquid cylinder with concave meniscus
  const lr = rIn - 0.006 * scale;
  const liqPts: THREE.Vector2[] = [
    new THREE.Vector2(0, 0.035 * scale),
    new THREE.Vector2(lr, 0.038 * scale),
    new THREE.Vector2(lr, h * 0.78),
    new THREE.Vector2(lr - 0.012 * scale, h * 0.795),
    new THREE.Vector2(lr * 0.75, h * 0.768),
    new THREE.Vector2(0, h * 0.764),
  ];
  const liquidUniforms: LiquidShaderUniforms = { uTime: { value: 0 }, uSwirl: { value: 0 } };
  const liquidMaterial = createLiquidMaterial(0xe4f3fa, 0.55, liquidUniforms);
  const liquidMesh = new THREE.Mesh(new THREE.LatheGeometry(liqPts, 32), liquidMaterial);
  liquidMesh.renderOrder = 2;
  group.add(liquidMesh);

  const stirBar = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.022 * scale, 0.16 * scale, 6, 12),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 }),
  );
  stirBar.rotation.z = Math.PI / 2;
  stirBar.position.y = 0.06 * scale;
  stirBar.renderOrder = 1;
  group.add(stirBar);

  return {
    group,
    liquidMesh,
    liquidMaterial,
    stirBar,
    liquidUniforms,
    setLiquidState(color: THREE.Color, opacity: number, fillFraction: number) {
      if (fillFraction <= 0.01 || opacity <= 0.01) {
        liquidMesh.visible = false;
        return;
      }
      liquidMesh.visible = true;
      liquidMaterial.color.copy(color);
      liquidMaterial.opacity = opacity;
      liquidMesh.scale.y = THREE.MathUtils.clamp(0.2 + fillFraction * 0.95, 0.15, 1.05);
    },
  };
}

/**
 * Benchtop Magnetic Stirrer with beveled die-cast chassis, white ceramic top plate,
 * and interactive rotary RPM dial. Top ceramic surface sits at y = 0.24.
 */
export function createMagneticStirrer(): {
  group: THREE.Group;
  rpmKnob: THREE.Group;
  setRpmVisual: (rpm: number) => void;
} {
  const group = new THREE.Group();
  group.name = 'MagneticStirrer';

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.35 });
  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xe9eef4, roughness: 0.46, metalness: 0.02 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.2 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.2, 1.25), bodyMat);
  base.position.y = 0.1;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Sloped front control fascia
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.12, 0.24), accentMat);
  fascia.position.set(0, 0.08, 0.62);
  fascia.rotation.x = -0.35;
  group.add(fascia);

  // White ceramic plate at y = 0.20..0.24
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.5, 0.04, 32), ceramicMat);
  plate.position.set(0, 0.22, -0.05);
  plate.receiveShadow = true;
  group.add(plate);

  // Interactive rotary RPM knob
  const rpmKnob = new THREE.Group();
  rpmKnob.position.set(0.26, 0.11, 0.72);
  rpmKnob.rotation.x = Math.PI / 2 - 0.35;
  const knobCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.072, 0.06, 20),
    new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.28 }),
  );
  rpmKnob.add(knobCyl);
  const pointer = new THREE.Mesh(
    new THREE.BoxGeometry(0.014, 0.07, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3 }),
  );
  pointer.position.set(0, 0.01, 0.035);
  rpmKnob.add(pointer);

  registerInteractive(
    rpmKnob,
    'stirrer_knob',
    'Magnetic Stirrer RPM Dial',
    'Click to cycle stir speed (Off / Slow / Fast)',
  );
  group.add(rpmKnob);

  return {
    group,
    rpmKnob,
    setRpmVisual(rpm: number) {
      const frac = THREE.MathUtils.clamp(rpm / 800, 0, 1);
      rpmKnob.rotation.y = -Math.PI * 0.7 + frac * Math.PI * 1.4;
    },
  };
}

/**
 * Interactive 60 mL Glass Dropper Bottle for Indicators / Buffers.
 */
export function createDropperBottle(
  opts: MaterialFactoryOptions,
  labelTitle: string,
  labelSub: string,
  stripeHex: string,
  liquidHex: number,
  targetId: string,
  hint: string,
): THREE.Group {
  const group = new THREE.Group();
  const glassMat = createBorosilicateGlassMaterial(opts);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.44, 24), glassMat);
  body.position.y = 0.22;
  body.castShadow = true;
  body.renderOrder = 3;
  group.add(body);

  const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.17, 0.1, 24), glassMat);
  shoulder.position.y = 0.49;
  shoulder.renderOrder = 3;
  group.add(shoulder);

  const liq = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.15, 0.32, 20),
    new THREE.MeshPhysicalMaterial({ color: liquidHex, roughness: 0.1, transparent: true, opacity: 0.78 }),
  );
  liq.position.y = 0.18;
  liq.renderOrder = 2;
  group.add(liq);

  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.09, 18),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 }),
  );
  cap.position.y = 0.58;
  group.add(cap);

  const bulb = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.05, 0.11, 8, 12),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.65 }),
  );
  bulb.position.y = 0.7;
  group.add(bulb);

  const tex = createReagentLabelTexture(labelTitle, labelSub, stripeHex, opts.maxAnisotropy);
  const labelMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.172, 0.172, 0.26, 20, 1, true, -Math.PI * 0.4, Math.PI * 0.8),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -1 }),
  );
  labelMesh.position.y = 0.23;
  labelMesh.rotation.y = -Math.PI * 0.5;
  group.add(labelMesh);

  registerInteractive(group, targetId, labelTitle, hint);
  return group;
}

/**
 * Graduated 50 mL Borosilicate Reagent / Sample Measuring Vessel for pickup & pour transfer.
 */
export function createReagentTransferVessel(
  opts: MaterialFactoryOptions,
  labelTitle: string,
  labelSub: string,
  stripeHex: string,
  liquidHex: number,
  targetId: string,
  hint: string,
  amber = false,
): THREE.Group {
  const group = new THREE.Group();
  const glassMat = amber
    ? new THREE.MeshPhysicalMaterial({
        color: 0x78350f,
        roughness: 0.12,
        metalness: 0.0,
        clearcoat: 0.85,
        transparent: true,
        opacity: opts.isSoftwareGl ? 0.78 : 0.88,
      })
    : createBorosilicateGlassMaterial(opts);

  const foot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.23, 0.04, 20),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 }),
  );
  foot.position.y = 0.02;
  foot.castShadow = true;
  group.add(foot);

  const cylPts: THREE.Vector2[] = [
    new THREE.Vector2(0, 0.04),
    new THREE.Vector2(0.16, 0.04),
    new THREE.Vector2(0.16, 0.72),
    new THREE.Vector2(0.185, 0.76),
    new THREE.Vector2(0.15, 0.765),
    new THREE.Vector2(0.14, 0.72),
    new THREE.Vector2(0.14, 0.07),
    new THREE.Vector2(0, 0.065),
  ];
  const glass = new THREE.Mesh(new THREE.LatheGeometry(cylPts, 24), glassMat);
  glass.renderOrder = 3;
  glass.castShadow = true;
  group.add(glass);

  const liq = new THREE.Mesh(
    new THREE.CylinderGeometry(0.132, 0.132, 0.5, 18),
    new THREE.MeshPhysicalMaterial({
      color: liquidHex,
      roughness: 0.08,
      envMapIntensity: 0.55,
      transparent: true,
      opacity: amber ? 0.72 : 0.68,
    }),
  );
  liq.position.y = 0.32;
  liq.renderOrder = 2;
  group.add(liq);

  const tex = createReagentLabelTexture(labelTitle, labelSub, stripeHex, opts.maxAnisotropy);
  const labelMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.163, 0.163, 0.26, 20, 1, true, -Math.PI * 0.4, Math.PI * 0.8),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -1 }),
  );
  labelMesh.position.y = 0.36;
  labelMesh.rotation.y = -Math.PI * 0.5;
  group.add(labelMesh);

  registerInteractive(group, targetId, labelTitle, hint);
  return group;
}

/**
 * Benchtop Precision Top-Loading Balance Station (pan sits at y = 0.29).
 * Updates live OLED weight when a conical flask or beaker collides/docks onto the weighing pan.
 */
export interface CompactBalanceRig {
  group: THREE.Group;
  display: InstrumentDisplayCanvas;
  panSurfaceOffsetY: number;
  updateReadout: (occupiedLabel: string | null, massG: number) => void;
  dispose: () => void;
}

export function createCompactBalanceRig(
  opts: MaterialFactoryOptions,
  headerLabel = 'TOP-LOAD BALANCE · 0.01 g',
): CompactBalanceRig {
  const group = new THREE.Group();
  group.name = 'CompactBalanceStation';

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.36, metalness: 0.08 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.16 });
  const steelMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbe3ec,
    metalness: 0.88,
    roughness: 0.22,
    anisotropy: 0.65,
  });

  // Main die-cast housing
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.22, 1.18), bodyMat);
  chassis.position.y = 0.11;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // Sloped front display fascia (angled toward bench camera for clear OLED legibility)
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.24, 0.14), darkMat);
  fascia.position.set(0, 0.145, 0.59);
  fascia.rotation.x = -0.58;
  group.add(fascia);

  const display = new InstrumentDisplayCanvas(opts.maxAnisotropy);
  const lcd = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.21),
    new THREE.MeshBasicMaterial({ map: display.texture }),
  );
  // 0.074 along local +Z normal of fascia at rotation.x = -0.58 -> (+0.0405 Y, +0.062 Z)
  lcd.position.set(0, 0.185, 0.652);
  lcd.rotation.x = -0.58;
  group.add(lcd);

  // Recessed pan rim & brushed stainless pan (top surface at y = 0.29)
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.43, 0.04, 28), darkMat);
  collar.position.set(0, 0.24, -0.06);
  group.add(collar);

  const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.035, 28), steelMat);
  pan.position.set(0, 0.272, -0.06);
  pan.receiveShadow = true;
  group.add(pan);

  return {
    group,
    display,
    panSurfaceOffsetY: 0.29,
    updateReadout(occupiedLabel: string | null, massG: number) {
      display.update({
        key: `${occupiedLabel ?? 'empty'}_${massG.toFixed(2)}`,
        header: headerLabel,
        primaryValue: occupiedLabel ? massG.toFixed(2) : '0.00',
        primaryUnit: 'g',
        secondaryLine: occupiedLabel ? `VESSEL: ${occupiedLabel.toUpperCase()}` : 'PLACE FLASK OR BEAKER TO WEIGH',
        accentColor: occupiedLabel ? '#34d399' : '#94a3b8',
      });
    },
    dispose() {
      display.dispose();
    },
  };
}

/**
 * Bunsen Burner + Stainless Tripod + Nichrome Wire Gauze Station (gauze top sits at y = 0.44).
 * Ignites laminar dual-cone blue gas flame when a vessel docks onto the wire gauze.
 */
export interface BurnerStationRig {
  group: THREE.Group;
  outerFlame: THREE.Mesh;
  innerFlame: THREE.Mesh;
  gauzeGlowMat: THREE.MeshStandardMaterial;
  gauzeHeightY: number;
  updateFlame: (active: boolean, elapsedSec: number) => void;
}

export function createBurnerStationRig(): BurnerStationRig {
  const group = new THREE.Group();
  group.name = 'BunsenBurnerStation';

  const ironMat = new THREE.MeshStandardMaterial({ color: 0x262d36, roughness: 0.65, metalness: 0.35 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a34a, metalness: 0.84, roughness: 0.28 });
  const steelMat = new THREE.MeshPhysicalMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.24 });

  // Heavy circular cast-iron burner base
  const burnerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.23, 0.045, 24), ironMat);
  burnerBase.position.y = 0.0225;
  burnerBase.castShadow = true;
  burnerBase.receiveShadow = true;
  group.add(burnerBase);

  // Brass needle valve collar & gas inlet nozzle
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.06, 16), brassMat);
  collar.position.y = 0.075;
  group.add(collar);

  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.14, 12), brassMat);
  nozzle.rotation.z = Math.PI / 2;
  nozzle.position.set(0.11, 0.055, 0);
  group.add(nozzle);

  // Barrel chimney
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.19, 18), steelMat);
  tube.position.y = 0.19;
  tube.castShadow = true;
  group.add(tube);

  // Tripod outer ring (y = 0.48) + 3 angled stainless legs (tall combustion air gap)
  const gauzeHeightY = 0.5;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.022, 10, 28), ironMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.48;
  ring.castShadow = true;
  group.add(ring);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.35;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 10), ironMat);
    leg.position.set(Math.cos(a) * 0.43, 0.24, Math.sin(a) * 0.43);
    leg.rotation.z = Math.cos(a) * 0.16;
    leg.rotation.x = -Math.sin(a) * 0.16;
    leg.castShadow = true;
    group.add(leg);
  }

  // Nichrome Wire Gauze + Ceramic Heat Center
  const gauze = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.014, 24),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.55, metalness: 0.65 }),
  );
  gauze.position.y = 0.492;
  gauze.receiveShadow = true;
  group.add(gauze);

  const gauzeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0xea580c,
    emissiveIntensity: 0.0,
    roughness: 0.72,
  });
  const heatPad = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.018, 22), gauzeGlowMat);
  heatPad.position.y = 0.495;
  group.add(heatPad);

  // Dual-cone animated Bunsen Flame clearly visible between chimney (y=0.285) and gauze (y=0.49)
  const outerFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.095, 0.22, 20),
    new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
    }),
  );
  outerFlame.position.y = 0.385;
  outerFlame.visible = false;
  group.add(outerFlame);

  const innerFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.05, 0.135, 16),
    new THREE.MeshBasicMaterial({
      color: 0xa5f3fc,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    }),
  );
  innerFlame.position.y = 0.35;
  innerFlame.visible = false;
  group.add(innerFlame);

  return {
    group,
    outerFlame,
    innerFlame,
    gauzeGlowMat,
    gauzeHeightY,
    updateFlame(active: boolean, elapsedSec: number) {
      outerFlame.visible = active;
      innerFlame.visible = active;
      if (active) {
        const flicker = 1.0 + Math.sin(elapsedSec * 22) * 0.06 + Math.cos(elapsedSec * 37) * 0.04;
        outerFlame.scale.set(1.0 + Math.sin(elapsedSec * 15) * 0.04, flicker, 1.0 + Math.cos(elapsedSec * 15) * 0.04);
        innerFlame.scale.set(1.0, 0.98 + Math.sin(elapsedSec * 29) * 0.05, 1.0);
        gauzeGlowMat.emissiveIntensity = 0.72 + Math.sin(elapsedSec * 5) * 0.12;
      } else {
        gauzeGlowMat.emissiveIntensity = 0;
      }
    },
  };
}

/**
 * Stainless Pipette Cradle Stand holding a Volumetric Pipette vertically beside the stock beaker.
 */
export function createPipetteStandRig(): { group: THREE.Group; restTipPos: THREE.Vector3 } {
  const group = new THREE.Group();
  group.name = 'PipetteStand';

  const baseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.52, metalness: 0.25 });
  const steelMat = new THREE.MeshPhysicalMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.22 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.05, 24), baseMat);
  base.position.y = 0.025;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.55, 16), steelMat);
  post.position.set(0, 0.8, -0.14);
  post.castShadow = true;
  group.add(post);

  [0.52, 1.48].forEach((cy) => {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.16), steelMat);
    bracket.position.set(0, cy, -0.07);
    group.add(bracket);

    const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 10, 18, Math.PI * 1.45), baseMat);
    yoke.rotation.x = Math.PI / 2;
    yoke.rotation.z = -Math.PI * 0.22;
    yoke.position.set(0, cy, 0.03);
    group.add(yoke);
  });

  return { group, restTipPos: new THREE.Vector3(0, 0.22, 0.03) };
}

/**
 * Class-A Calibrated 3D Volumetric Transfer Pipette with:
 * - Borosilicate glass barrel + delivery tip + central bulb (`LatheGeometry`)
 * - Printed capacity collar & calibration mark (`10 mL` / `25 mL`)
 * - Real-time clipped internal liquid column (`onBeforeCompile` vertical meniscus clipping)
 * - Dynamic internal concave meniscus disc matching the exact inner radius at current liquid height
 * - Squeezable top rubber filler bulb (`bulbGroup`) for mouse-drag volume drawing/dispensing
 */
export interface VolumetricPipetteRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  bulbGroup: THREE.Group;
  liquidMaterial: THREE.MeshPhysicalMaterial;
  meniscusMesh: THREE.Mesh;
  streamMesh: THREE.Mesh;
  capacityMl: number;
  setVolumeState: (volumeMl: number, colorHex: number, activeFlowDir: -1 | 0 | 1, elapsedSec: number) => void;
}

function pipetteOuterRadiusAt(y: number): number {
  if (y < 0.24) return THREE.MathUtils.lerp(0.012, 0.025, y / 0.24);
  if (y < 0.56) return 0.025;
  if (y < 0.96) {
    const t = (y - 0.56) / 0.4;
    const bell = Math.sin(t * Math.PI);
    return 0.025 + bell * 0.048;
  }
  return 0.024;
}

function pipetteInnerRadiusAt(y: number): number {
  return Math.max(0.007, pipetteOuterRadiusAt(y) - 0.0055);
}

/** Monotonic calibration curve mapping volume fraction (0..1) -> meniscus height Y (0.04..1.24) */
function pipetteHeightForFraction(frac: number): number {
  const f = THREE.MathUtils.clamp(frac, 0, 1);
  if (f <= 0.001) return 0.03;
  if (f < 0.18) {
    // Narrow lower stem fills quickly
    return THREE.MathUtils.lerp(0.04, 0.56, f / 0.18);
  }
  if (f < 0.82) {
    // Wide center volumetric bulb fills progressively across cross-sectional volume
    return THREE.MathUtils.lerp(0.56, 0.96, (f - 0.18) / 0.64);
  }
  // Upper stem rises crisply to calibrated TD ring at y = 1.24
  return THREE.MathUtils.lerp(0.96, 1.24, (f - 0.82) / 0.18);
}

export function createVolumetricPipetteRig(
  opts: MaterialFactoryOptions,
  capacityMl = 10,
): VolumetricPipetteRig {
  const group = new THREE.Group();
  group.name = 'VolumetricPipetteRig';

  const bodyGroup = new THREE.Group();
  const glassMat = createBorosilicateGlassMaterial(opts);

  // Build glass wall Lathe profile (outer top->bottom->inner)
  const glassPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 28; i++) {
    const y = (i / 28) * 1.44;
    glassPts.push(new THREE.Vector2(pipetteOuterRadiusAt(y), y));
  }
  glassPts.push(new THREE.Vector2(0.029, 1.45)); // flared top rim
  for (let i = 28; i >= 0; i--) {
    const y = (i / 28) * 1.44;
    glassPts.push(new THREE.Vector2(pipetteInnerRadiusAt(y), y));
  }
  const glassMesh = new THREE.Mesh(new THREE.LatheGeometry(glassPts, 28), glassMat);
  glassMesh.renderOrder = 3;
  glassMesh.castShadow = true;
  bodyGroup.add(glassMesh);

  // Calibration fiducial white ring at exact 1.0x volume mark (y = 1.24)
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x0284c7 });
  const calRing = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.004, 8, 22), ringMat);
  calRing.rotation.x = Math.PI / 2;
  calRing.position.y = 1.24;
  calRing.renderOrder = 4;
  bodyGroup.add(calRing);

  // Printed glass pipette badge collar ("10 mL TD")
  const labelTex = createReagentLabelTexture(`${capacityMl} mL`, 'TD 20°C ±0.02', '#0284c7', opts.maxAnisotropy);
  const badgeMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.027, 0.027, 0.14, 20, 1, true),
    new THREE.MeshBasicMaterial({ map: labelTex, polygonOffset: true, polygonOffsetFactor: -1 }),
  );
  badgeMesh.position.y = 1.34;
  badgeMesh.rotation.y = -Math.PI * 0.5;
  badgeMesh.renderOrder = 4;
  bodyGroup.add(badgeMesh);

  // Internal liquid volume column clipped smoothly in GLSL via uMeniscusY
  const liqPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 26; i++) {
    const y = 0.025 + (i / 26) * 1.255;
    liqPts.push(new THREE.Vector2(pipetteInnerRadiusAt(y) - 0.0015, y));
  }
  const liqGeo = new THREE.LatheGeometry(liqPts, 24);
  const uMeniscusY = { value: 0.03 };

  const liquidMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    metalness: 0.0,
    transparent: true,
    opacity: 0.84,
    side: THREE.DoubleSide,
    depthWrite: true,
  });
  liquidMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uMeniscusY = uMeniscusY;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vPipetteLocalY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPipetteLocalY = position.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uMeniscusY;\nvarying float vPipetteLocalY;')
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        if (vPipetteLocalY > uMeniscusY) discard;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float band = smoothstep(0.018, 0.0, abs(uMeniscusY - vPipetteLocalY));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.97, 1.0), band * 0.45);`,
      );
  };
  liquidMaterial.customProgramCacheKey = () => 'volumetric-pipette-liquid-v1';

  const liquidMesh = new THREE.Mesh(liqGeo, liquidMaterial);
  liquidMesh.renderOrder = 2;
  liquidMesh.visible = false;
  bodyGroup.add(liquidMesh);

  // Horizontal meniscus surface cap dynamically scaled to inner bore radius at uMeniscusY
  const meniscusMesh = new THREE.Mesh(
    new THREE.CircleGeometry(1.0, 22),
    new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      roughness: 0.05,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    }),
  );
  meniscusMesh.rotation.x = -Math.PI / 2;
  meniscusMesh.renderOrder = 2;
  meniscusMesh.visible = false;
  bodyGroup.add(meniscusMesh);

  // Animated tip dispensing droplet stream
  const streamMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.004, 0.24, 10),
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.05,
      transparent: true,
      opacity: 0.85,
    }),
  );
  streamMesh.position.y = -0.12;
  streamMesh.visible = false;
  bodyGroup.add(streamMesh);

  group.add(bodyGroup);

  // Top Rubber Pipette Suction Bulb (separately interactable for drag up/down aspirate/dispense)
  const bulbGroup = new THREE.Group();
  bulbGroup.position.set(0, 1.46, 0);

  const collarMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.62, metalness: 0.02 });

  const valveCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.034, 0.09, 18), collarMat);
  valveCollar.position.y = 0.035;
  bulbGroup.add(valveCollar);

  const fillerBulb = new THREE.Mesh(new THREE.SphereGeometry(0.088, 22, 18), rubberMat);
  fillerBulb.position.y = 0.16;
  fillerBulb.scale.set(0.86, 1.24, 0.86);
  fillerBulb.castShadow = true;
  bulbGroup.add(fillerBulb);

  const pinchStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.08, 14), rubberMat);
  pinchStem.position.y = 0.08;
  bulbGroup.add(pinchStem);

  group.add(bulbGroup);

  return {
    group,
    bodyGroup,
    bulbGroup,
    liquidMaterial,
    meniscusMesh,
    streamMesh,
    capacityMl,
    setVolumeState(volumeMl: number, colorHex: number, activeFlowDir: -1 | 0 | 1, elapsedSec: number) {
      const frac = THREE.MathUtils.clamp(volumeMl / capacityMl, 0, 1);
      if (frac <= 0.004) {
        liquidMesh.visible = false;
        meniscusMesh.visible = false;
      } else {
        liquidMesh.visible = true;
        meniscusMesh.visible = true;
        const yMen = pipetteHeightForFraction(frac);
        uMeniscusY.value = yMen;
        liquidMaterial.color.setHex(colorHex);

        const rAtY = pipetteInnerRadiusAt(yMen) - 0.001;
        meniscusMesh.position.y = yMen;
        meniscusMesh.scale.set(rAtY, rAtY, 1);
        (meniscusMesh.material as THREE.MeshPhysicalMaterial).color.setHex(colorHex).offsetHSL(0, 0, 0.14);
      }

      // Bulb squeezes visibly during active draw/dispense
      if (activeFlowDir !== 0) {
        const pulse = 0.78 + Math.sin(elapsedSec * 9) * 0.05;
        fillerBulb.scale.set(0.86 * pulse, 1.24 * (1.08 - (pulse - 0.78)), 0.86 * pulse);
      } else {
        fillerBulb.scale.set(0.86, 1.24, 0.86);
      }

      // Falling droplet stream when actively dispensing
      if (activeFlowDir < 0 && frac > 0.005) {
        streamMesh.visible = true;
        const stretch = 0.7 + ((elapsedSec * 5.0) % 0.6);
        streamMesh.scale.set(1, stretch, 1);
        streamMesh.position.y = -0.09 * stretch;
        (streamMesh.material as THREE.MeshPhysicalMaterial).color.setHex(colorHex);
      } else {
        streamMesh.visible = false;
      }
    },
  };
}
