import { MoleculeKey } from '../types/lab';

export type ElementSymbol = 'C' | 'H' | 'O' | 'N';

export interface AtomNode {
  id: number;
  element: ElementSymbol;
  pos: [number, number, number];
  label?: string;
}

export interface BondEdge {
  a: number;
  b: number;
  order: 1 | 2 | 1.5; // 1 = single, 2 = double, 1.5 = aromatic
}

export interface MoleculeSpec {
  key: MoleculeKey;
  name: string;
  formula: string;
  molarMass: string;
  description: string;
  atoms: AtomNode[];
  bonds: BondEdge[];
}

function addBenzeneRing(
  atoms: AtomNode[],
  bonds: BondEdge[],
  cx: number,
  cy: number,
  cz: number,
  tiltX: number,
  tiltY: number,
  r = 0.72,
): number[] {
  const indices: number[] = [];
  const cosX = Math.cos(tiltX);
  const sinX = Math.sin(tiltX);
  const cosY = Math.cos(tiltY);
  const sinY = Math.sin(tiltY);

  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const lx = Math.cos(a) * r;
    const ly = Math.sin(a) * r;
    const lz = 0;
    // Rotate X then Y
    const y1 = ly * cosX - lz * sinX;
    const z1 = ly * sinX + lz * cosX;
    const x2 = lx * cosY + z1 * sinY;
    const z2 = -lx * sinY + z1 * cosY;

    const id = atoms.length;
    atoms.push({ id, element: 'C', pos: [cx + x2, cy + y1, cz + z2] });
    indices.push(id);
  }
  for (let i = 0; i < 6; i++) {
    bonds.push({ a: indices[i], b: indices[(i + 1) % 6], order: 1.5 });
  }
  return indices;
}

function buildBisphenolA(): MoleculeSpec {
  const atoms: AtomNode[] = [];
  const bonds: BondEdge[] = [];

  // Central quaternary carbon sp3 at origin
  const cCenter = atoms.length;
  atoms.push({ id: cCenter, element: 'C', pos: [0, 0, 0], label: 'C(sp³)' });

  // Two methyl carbons at tetrahedral ~109.5 deg in YZ plane
  const cMe1 = atoms.length;
  atoms.push({ id: cMe1, element: 'C', pos: [0, 0.78, 0.56], label: 'CH₃' });
  const cMe2 = atoms.length;
  atoms.push({ id: cMe2, element: 'C', pos: [0, -0.78, 0.56], label: 'CH₃' });
  bonds.push({ a: cCenter, b: cMe1, order: 1 }, { a: cCenter, b: cMe2, order: 1 });

  // Methyl hydrogens
  const addMeH = (cid: number, signY: number) => {
    const [cx, cy, cz] = atoms[cid].pos;
    const offsets: [number, number, number][] = [
      [0.38, 0.25 * signY, 0.25],
      [-0.38, 0.25 * signY, 0.25],
      [0, -0.1 * signY, 0.52],
    ];
    offsets.forEach(([dx, dy, dz]) => {
      const hid = atoms.length;
      atoms.push({ id: hid, element: 'H', pos: [cx + dx, cy + dy, cz + dz] });
      bonds.push({ a: cid, b: hid, order: 1 });
    });
  };
  addMeH(cMe1, 1);
  addMeH(cMe2, -1);

  // Left phenolic ring
  const ringL = addBenzeneRing(atoms, bonds, -1.62, 0, -0.35, 0.28, -0.25);
  bonds.push({ a: cCenter, b: ringL[0], order: 1 }); // ringL[0] is +x of left ring
  // Para OH on ringL[3]
  const p3L = atoms[ringL[3]].pos;
  const oL = atoms.length;
  atoms.push({ id: oL, element: 'O', pos: [p3L[0] - 0.68, p3L[1], p3L[2] - 0.15], label: 'OH' });
  const hOL = atoms.length;
  atoms.push({ id: hOL, element: 'H', pos: [p3L[0] - 1.05, p3L[1] + 0.32, p3L[2] - 0.2] });
  bonds.push({ a: ringL[3], b: oL, order: 1 }, { a: oL, b: hOL, order: 1 });

  // Right phenolic ring
  const ringR = addBenzeneRing(atoms, bonds, 1.62, 0, -0.35, -0.28, 0.25);
  bonds.push({ a: cCenter, b: ringR[3], order: 1 }); // ringR[3] is -x of right ring
  const p0R = atoms[ringR[0]].pos;
  const oR = atoms.length;
  atoms.push({ id: oR, element: 'O', pos: [p0R[0] + 0.68, p0R[1], p0R[2] - 0.15], label: 'OH' });
  const hOR = atoms.length;
  atoms.push({ id: hOR, element: 'H', pos: [p0R[0] + 1.05, p0R[1] - 0.32, p0R[2] - 0.2] });
  bonds.push({ a: ringR[0], b: oR, order: 1 }, { a: oR, b: hOR, order: 1 });

  // Aromatic ring hydrogens (indices 1,2,4,5 on left; 1,2,4,5 on right)
  [ringL, ringR].forEach((ring, rIdx) => {
    const cx = rIdx === 0 ? -1.62 : 1.62;
    [1, 2, 4, 5].forEach((idx) => {
      const p = atoms[ring[idx]].pos;
      const dx = p[0] - cx;
      const dy = p[1];
      const dz = p[2] + 0.35;
      const len = Math.hypot(dx, dy, dz) || 1;
      const hid = atoms.length;
      atoms.push({
        id: hid,
        element: 'H',
        pos: [p[0] + (dx / len) * 0.5, p[1] + (dy / len) * 0.5, p[2] + (dz / len) * 0.5],
      });
      bonds.push({ a: ring[idx], b: hid, order: 1 });
    });
  });

  return {
    key: 'bisphenol_a',
    name: 'Bisphenol-A (BPA)',
    formula: 'C₁₅H₁₆O₂',
    molarMass: '228.29 g/mol',
    description:
      'Diphenylmethane monomer featuring two para-hydroxyphenyl groups bridged by a tetrahedral isopropylidene carbon.',
    atoms,
    bonds,
  };
}

function buildPolycarbonate(): MoleculeSpec {
  const bpa = buildBisphenolA();
  const atoms = bpa.atoms.map((a) => ({ ...a, pos: [...a.pos] as [number, number, number] }));
  const bonds = bpa.bonds.map((b) => ({ ...b }));

  // Replace terminal H on right phenolic O with carbonate ester group -C(=O)-O-
  const oRIdx = atoms.findIndex((a) => a.element === 'O' && a.pos[0] > 0);
  const oRP = atoms[oRIdx].pos;
  atoms[oRIdx].label = '–O–';

  const cCarb = atoms.length;
  atoms.push({ id: cCarb, element: 'C', pos: [oRP[0] + 0.68, oRP[1], oRP[2]], label: 'C=O' });
  const oKetone = atoms.length;
  atoms.push({ id: oKetone, element: 'O', pos: [oRP[0] + 0.68, oRP[1] + 0.72, oRP[2] + 0.18], label: '=O' });
  const oNext = atoms.length;
  atoms.push({ id: oNext, element: 'O', pos: [oRP[0] + 1.36, oRP[1] - 0.15, oRP[2] - 0.1], label: '–O–' });

  bonds.push(
    { a: oRIdx, b: cCarb, order: 1 },
    { a: cCarb, b: oKetone, order: 2 },
    { a: cCarb, b: oNext, order: 1 },
  );

  // Shift whole molecule left slightly to center
  atoms.forEach((a) => {
    a.pos[0] -= 0.45;
  });

  return {
    key: 'polycarbonate',
    name: 'Polycarbonate Repeat Unit',
    formula: '[–O–C₆H₄–C(CH₃)₂–C₆H₄–O–CO–]ₙ',
    molarMass: '254.28 g/mol (repeat unit)',
    description:
      'Thermoplastic engineering polymer formed by linking Bisphenol-A units through rigid carbonate (–O–CO–O–) linkages.',
    atoms,
    bonds,
  };
}

function buildEDTA(): MoleculeSpec {
  const atoms: AtomNode[] = [];
  const bonds: BondEdge[] = [];

  // Central ethylene bridge C-C
  const c1 = atoms.length;
  atoms.push({ id: c1, element: 'C', pos: [-0.42, 0, 0] });
  const c2 = atoms.length;
  atoms.push({ id: c2, element: 'C', pos: [0.42, 0, 0] });
  bonds.push({ a: c1, b: c2, order: 1 });

  // Two amine nitrogens
  const n1 = atoms.length;
  atoms.push({ id: n1, element: 'N', pos: [-1.15, 0.35, 0.25], label: 'N' });
  const n2 = atoms.length;
  atoms.push({ id: n2, element: 'N', pos: [1.15, -0.35, -0.25], label: 'N' });
  bonds.push({ a: c1, b: n1, order: 1 }, { a: c2, b: n2, order: 1 });

  // Four carboxymethyl arms (-CH2-COOH)
  const addArm = (nid: number, dirX: number, dirY: number, dirZ: number) => {
    const np = atoms[nid].pos;
    const ch2 = atoms.length;
    atoms.push({ id: ch2, element: 'C', pos: [np[0] + dirX * 0.72, np[1] + dirY * 0.65, np[2] + dirZ * 0.5] });
    const cAcid = atoms.length;
    atoms.push({ id: cAcid, element: 'C', pos: [np[0] + dirX * 1.38, np[1] + dirY * 1.1, np[2] + dirZ * 0.9] });
    const oDouble = atoms.length;
    atoms.push({ id: oDouble, element: 'O', pos: [np[0] + dirX * 1.45, np[1] + dirY * 1.72, np[2] + dirZ * 0.65] });
    const oOh = atoms.length;
    atoms.push({ id: oOh, element: 'O', pos: [np[0] + dirX * 1.92, np[1] + dirY * 0.85, np[2] + dirZ * 1.35] });
    const hOh = atoms.length;
    atoms.push({ id: hOh, element: 'H', pos: [np[0] + dirX * 2.25, np[1] + dirY * 1.15, np[2] + dirZ * 1.55] });

    bonds.push(
      { a: nid, b: ch2, order: 1 },
      { a: ch2, b: cAcid, order: 1 },
      { a: cAcid, b: oDouble, order: 2 },
      { a: cAcid, b: oOh, order: 1 },
      { a: oOh, b: hOh, order: 1 },
    );
  };

  addArm(n1, -0.9, 0.8, 0.5);
  addArm(n1, -0.7, -0.8, -0.6);
  addArm(n2, 0.9, -0.8, -0.5);
  addArm(n2, 0.7, 0.8, 0.6);

  return {
    key: 'edta',
    name: 'EDTA (Ethylenediaminetetraacetic Acid)',
    formula: 'C₁₀H₁₆N₂O₈',
    molarMass: '292.24 g/mol',
    description:
      'Hexadentate chelating ligand with two amine nitrogens and four carboxylate oxygens that wrap around Ca²⁺ / Mg²⁺ in 1:1 octahedral complexes.',
    atoms,
    bonds,
  };
}

function buildPHBV(): MoleculeSpec {
  const atoms: AtomNode[] = [];
  const bonds: BondEdge[] = [];

  // Repeat backbone: -O - CH(CH3) - CH2 - C(=O) - O - CH(C2H5) - CH2 - C(=O) -
  const coords: Array<{ el: ElementSymbol; pos: [number, number, number]; label?: string }> = [
    { el: 'O', pos: [-2.8, 0.2, 0], label: '–O–' },
    { el: 'C', pos: [-2.1, -0.2, 0] },
    { el: 'C', pos: [-2.1, -1.0, 0.45], label: 'CH₃' },
    { el: 'C', pos: [-1.3, 0.2, -0.1] },
    { el: 'C', pos: [-0.55, -0.2, 0.05] },
    { el: 'O', pos: [-0.55, -0.92, 0.35], label: '=O' },
    { el: 'O', pos: [0.22, 0.2, -0.1], label: '–O–' },
    { el: 'C', pos: [0.98, -0.2, 0] },
    { el: 'C', pos: [0.98, -1.02, -0.45], label: 'C₂H₅' },
    { el: 'C', pos: [1.55, -1.65, -0.72] },
    { el: 'C', pos: [1.78, 0.22, 0.1] },
    { el: 'C', pos: [2.52, -0.18, -0.05] },
    { el: 'O', pos: [2.52, -0.92, -0.35], label: '=O' },
    { el: 'O', pos: [3.22, 0.22, 0.1], label: '–O–' },
  ];

  coords.forEach((c, idx) => atoms.push({ id: idx, element: c.el, pos: c.pos, label: c.label }));
  const pairs: Array<[number, number, 1 | 2]> = [
    [0, 1, 1],
    [1, 2, 1],
    [1, 3, 1],
    [3, 4, 1],
    [4, 5, 2],
    [4, 6, 1],
    [6, 7, 1],
    [7, 8, 1],
    [8, 9, 1],
    [7, 10, 1],
    [10, 11, 1],
    [11, 12, 2],
    [11, 13, 1],
  ];
  pairs.forEach(([a, b, order]) => bonds.push({ a, b, order }));

  return {
    key: 'phbv',
    name: 'Biopol (PHBV Co-Polymer)',
    formula: '[–O–CH(CH₃)–CH₂–CO–]ₘ–[–O–CH(C₂H₅)–CH₂–CO–]ₙ',
    molarMass: 'Biodegradable Polyester',
    description:
      'Poly(3-hydroxybutyrate-co-3-hydroxyvalerate): microbially synthesized biodegradable aliphatic polyester.',
    atoms,
    bonds,
  };
}

export const MOLECULES: Record<MoleculeKey, MoleculeSpec> = {
  bisphenol_a: buildBisphenolA(),
  polycarbonate: buildPolycarbonate(),
  edta: buildEDTA(),
  phbv: buildPHBV(),
};
