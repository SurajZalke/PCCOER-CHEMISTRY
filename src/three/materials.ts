import * as THREE from 'three';

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export interface MaterialFactoryOptions {
  isSoftwareGl: boolean;
  maxAnisotropy: number;
}

export interface LiquidShaderUniforms {
  uTime: { value: number };
  uSwirl: { value: number };
}

export function createPhenolicBenchTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  // Deep charcoal-slate phenolic resin lab worktop
  cCtx.fillStyle = '#20262e';
  cCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#606060'; // ~0.38 base roughness
  rCtx.fillRect(0, 0, size, size);

  // Subtle deterministic mineral micro-speckle & lab bench patina
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.6 + rand() * 1.4;
    const bright = rand() > 0.5;
    cCtx.fillStyle = bright ? 'rgba(65, 76, 90, 0.22)' : 'rgba(18, 22, 27, 0.28)';
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    const rv = Math.floor(82 + rand() * 42);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, y, 2, 2);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 2);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(4, 2);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

export function createLabWallTileTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c4ced9';
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural tile grid (4x2 subway tile proportions)
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.32)';
  ctx.lineWidth = 2;
  const rows = 4;
  const cols = 2;
  const rh = size / rows;
  const cw = size / cols;
  for (let r = 0; r <= rows; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * rh);
    ctx.lineTo(size, r * rh);
    ctx.stroke();
  }
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = 0; c <= cols; c++) {
      const x = (c * cw + offset) % size;
      ctx.beginPath();
      ctx.moveTo(x, r * rh);
      ctx.lineTo(x, (r + 1) * rh);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 3);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBuretteScaleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Schelbach translucent white backing strip on rear side of burette for crisp meniscus reading
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.fillRect(36, 48, 34, canvas.height - 96);
  ctx.fillStyle = 'rgba(14, 116, 144, 0.65)';
  ctx.fillRect(50, 48, 6, canvas.height - 96);

  // Crisp Class-A borosilicate dark-navy ceramic enamel graduations (0 mL top -> 50 mL bottom)
  ctx.strokeStyle = '#0f294a';
  ctx.fillStyle = '#0f294a';
  ctx.font = '700 19px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  const topPad = 64;
  const botPad = 64;
  const usable = canvas.height - topPad - botPad;

  const cx = 98;
  for (let i = 0; i <= 50; i++) {
    const y = topPad + (i / 50) * usable;
    const isMajor = i % 5 === 0;
    const isEven = i % 2 === 0;
    ctx.lineWidth = isMajor ? 2.8 : 1.6;
    const tickLen = isMajor ? 38 : isEven ? 24 : 14;

    ctx.beginPath();
    ctx.moveTo(cx, y);
    ctx.lineTo(cx + tickLen, y);
    ctx.stroke();

    if (isMajor) {
      ctx.fillText(String(i), cx + 44, y);
    }

    if (i < 50) {
      const yMid = y + usable / 100;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx, yMid);
      ctx.lineTo(cx + 11, yMid);
      ctx.stroke();
    }
  }

  ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('50 mL · CLASS A · ±0.05', 38, 28);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createVesselScaleTexture(labelText: string, maxMarks: number, step: number, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Dark enamel graduations legible over both colored liquids and bright ceramic bench plates
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';

  const cx = 228;
  const topY = 120;
  const botY = 430;
  const count = Math.floor(maxMarks / step);

  for (let i = 1; i <= count; i++) {
    const val = i * step;
    const frac = val / maxMarks;
    const y = botY - frac * (botY - topY);
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(cx, y);
    ctx.lineTo(cx + 40, y);
    ctx.stroke();
    ctx.fillText(String(val), cx + 50, y);
  }

  ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(labelText, cx - 10, 72);
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(30, 41, 59, 0.8)';
  ctx.fillText('BORO 3.3 · ±5%', cx - 10, 96);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBorosilicateGlassMaterial(opts: MaterialFactoryOptions): THREE.MeshPhysicalMaterial {
  if (opts.isSoftwareGl) {
    return new THREE.MeshPhysicalMaterial({
      color: 0xcbe3f0,
      metalness: 0.04,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.30,
      envMapIntensity: 1.75,
      depthWrite: false,
      side: THREE.FrontSide,
    });
  }
  return new THREE.MeshPhysicalMaterial({
    color: 0xdff1fa,
    metalness: 0.0,
    roughness: 0.04,
    transmission: 0.88,
    ior: 1.47,
    thickness: 0.18,
    attenuationColor: new THREE.Color(0xcde7f4),
    attenuationDistance: 3.5,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.35,
    transparent: true,
    opacity: 1.0,
    depthWrite: false,
  });
}

export function createLiquidMaterial(
  initialColor = 0xdff0f8,
  initialOpacity = 0.65,
  uniformsOut?: LiquidShaderUniforms,
): THREE.MeshPhysicalMaterial {
  const uniforms: LiquidShaderUniforms = uniformsOut ?? {
    uTime: { value: 0 },
    uSwirl: { value: 0 },
  };

  const mat = new THREE.MeshPhysicalMaterial({
    color: initialColor,
    roughness: 0.1,
    metalness: 0.0,
    ior: 1.333,
    clearcoat: 0.75,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: initialOpacity,
    envMapIntensity: 0.65,
    depthWrite: true,
    side: THREE.DoubleSide,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uSwirl = uniforms.uSwirl;
    shader.vertexShader =
      `uniform float uTime;\nuniform float uSwirl;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         // Gentle capillary meniscus wave on upper liquid vertices (uv.y > 0.72)
         float topWeight = smoothstep(0.70, 0.98, uv.y);
         float rDist = length(transformed.xz);
         float swirlWave = sin(rDist * 14.0 - uTime * 6.5) * 0.011 * uSwirl;
         float vortexDip = -0.045 * uSwirl * exp(-rDist * rDist * 8.0);
         transformed.y += topWeight * (swirlWave + vortexDip);
        `,
      );
  };

  return mat;
}

export class InstrumentDisplayCanvas {
  public readonly canvas: HTMLCanvasElement;
  public readonly texture: THREE.CanvasTexture;
  private ctx: CanvasRenderingContext2D;
  private lastKey = '';

  constructor(maxAnisotropy: number, width = 512, height = 256) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = maxAnisotropy;
  }

  public update(opts: {
    key: string;
    header: string;
    primaryValue: string;
    primaryUnit: string;
    secondaryLine: string;
    accentColor?: string;
    bgColor?: string;
  }) {
    if (opts.key === this.lastKey) return;
    this.lastKey = opts.key;

    const { width, height } = this.canvas;
    const ctx = this.ctx;

    // Realistic backlit monochrome/blue-slate laboratory LCD screen
    ctx.fillStyle = opts.bgColor ?? '#0d1b26';
    ctx.fillRect(0, 0, width, height);

    // Subtle LCD bezel inner frame
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, width - 16, height - 16);

    // Header bar
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(opts.header, 24, 22);

    // Primary tabular readout
    ctx.fillStyle = opts.accentColor ?? '#38bdf8';
    ctx.font = '600 84px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.primaryValue, 24, height * 0.54);

    // Primary unit
    const valW = ctx.measureText(opts.primaryValue).width;
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 30px "JetBrains Mono", monospace';
    ctx.fillText(opts.primaryUnit, Math.min(width - 90, 34 + valW), height * 0.58);

    // Secondary diagnostic line
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 22px "JetBrains Mono", monospace';
    ctx.textBaseline = 'bottom';
    ctx.fillText(opts.secondaryLine, 24, height - 20);

    this.texture.needsUpdate = true;
  }

  public dispose() {
    this.texture.dispose();
  }
}
