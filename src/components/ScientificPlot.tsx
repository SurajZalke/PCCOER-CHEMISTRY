import {
  COLORIMETER_FILTERS_NM,
  COLORIMETER_FLASKS,
  computeElectroplatingStats,
  computeExp3Ph,
  computeExp5Conductance,
  computeQuantumDotOpticalProps,
  getCuAmmoniaEpsilon,
  SAMPLE_PRESETS,
} from '../simulation/chemistryEngine';
import { SimulationState } from '../types/lab';

interface ScientificPlotProps {
  simState: SimulationState;
}

export function ScientificPlot({ simState }: ScientificPlotProps) {
  const id = simState.experimentId;
  const W = 360;
  const H = 190;
  const padL = 42;
  const padR = 14;
  const padT = 16;
  const padB = 30;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  if (id === 'exp3_ph_titration') {
    const maxV = 24;
    const pts: Array<{ v: number; ph: number; dph: number }> = [];
    for (let v = 0; v <= maxV; v += 0.4) {
      const ph = computeExp3Ph(v, simState.samplePresetIndex);
      const phPrev = computeExp3Ph(Math.max(0, v - 0.2), simState.samplePresetIndex);
      const phNext = computeExp3Ph(v + 0.2, simState.samplePresetIndex);
      const dph = Math.min(14, (phNext - phPrev) / 0.4);
      pts.push({ v, ph, dph });
    }
    const mapX = (v: number) => padL + (v / maxV) * innerW;
    const mapY = (ph: number) => padT + innerH - (ph / 14) * innerH;

    const phPath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.v).toFixed(1)} ${mapY(p.ph).toFixed(1)}`)
      .join(' ');
    const dphPath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.v).toFixed(1)} ${mapY(p.dph).toFixed(1)}`)
      .join(' ');

    const curV = Math.min(maxV, simState.buretteVolumeAdded);
    const curPh = computeExp3Ph(curV, simState.samplePresetIndex);

    return (
      <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-2.5">
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-600 dark:text-slate-300 mb-1.5">
          <span>pH Titration Curve & ΔpH/ΔV</span>
          <span>V = {curV.toFixed(2)} mL · pH {curPh.toFixed(2)}</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
          {[0, 3.5, 7, 10.5, 14].map((tick) => (
            <g key={tick}>
              <line x1={padL} y1={mapY(tick)} x2={W - padR} y2={mapY(tick)} className="stroke-slate-200 dark:stroke-slate-800" strokeWidth="1" />
              <text x={padL - 6} y={mapY(tick) + 3} textAnchor="end" fontSize="9" className="fill-slate-500 dark:fill-slate-400 font-mono">
                {tick}
              </text>
            </g>
          ))}
          {[0, 6, 12, 18, 24].map((vTick) => (
            <g key={vTick}>
              <line x1={mapX(vTick)} y1={padT} x2={mapX(vTick)} y2={H - padB} className="stroke-slate-100 dark:stroke-slate-800/60" strokeWidth="1" />
              <text x={mapX(vTick)} y={H - padB + 12} textAnchor="middle" fontSize="9" className="fill-slate-500 dark:fill-slate-400 font-mono">
                {vTick}
              </text>
            </g>
          ))}
          <text x={W / 2} y={H - 4} textAnchor="middle" fontSize="9" className="fill-slate-500 dark:fill-slate-400 font-mono">
            Volume of NaOH Added (mL)
          </text>
          <path d={dphPath} fill="none" stroke="#f59e0b" strokeWidth="1.2" strokeDasharray="3 2" />
          <path d={phPath} fill="none" stroke="#0284c7" strokeWidth="2" />
          <circle cx={mapX(curV)} cy={mapY(curPh)} r="4" fill="#0369a1" stroke="#ffffff" strokeWidth="1.5" />
          {simState.observations.exp3_ph_titration.map((row) => {
            const rv = Number(row.values.volume);
            const rph = Number(row.values.ph);
            if (rv > maxV) return null;
            return <circle key={row.id} cx={mapX(rv)} cy={mapY(rph)} r="2.6" className="fill-slate-900 dark:fill-sky-300" />;
          })}
        </svg>
      </div>
    );
  }

  if (id === 'exp4_colorimetry') {
    const preset = SAMPLE_PRESETS[simState.samplePresetIndex] ?? SAMPLE_PRESETS[0];
    const maxA = 1.0;
    const mapX = (nm: number) => padL + ((nm - 400) / 280) * innerW;
    const mapY = (a: number) => padT + innerH - (Math.min(a, maxA) / maxA) * innerH;

    const conc = 0.04;
    const spectrumPts = COLORIMETER_FILTERS_NM.map((nm) => ({
      nm,
      a: getCuAmmoniaEpsilon(nm) * conc,
    }));
    const path = spectrumPts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.nm).toFixed(1)} ${mapY(p.a).toFixed(1)}`)
      .join(' ');

    const calMapX = (c: number) => padL + (c / 0.08) * innerW;
    const epsNow = getCuAmmoniaEpsilon(simState.selectedFilterNm);
    const unkAbs = epsNow * preset.unknownCuMolarity;

    return (
      <div className="space-y-2.5">
        <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-2.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-600 dark:text-slate-300 mb-1.5">
            <span>Absorption Spectrum (0.04 M)</span>
            <span>λ_max = 620 nm</span>
          </div>
          <svg viewBox={`0 0 ${W} ${H - 20}`} className="w-full h-auto">
            {[0, 0.25, 0.5, 0.75, 1.0].map((t) => (
              <g key={t}>
                <line x1={padL} y1={mapY(t) - 10} x2={W - padR} y2={mapY(t) - 10} className="stroke-slate-200 dark:stroke-slate-800" strokeWidth="1" />
                <text x={padL - 6} y={mapY(t) - 7} textAnchor="end" fontSize="9" className="fill-slate-500 dark:fill-slate-400 font-mono">
                  {t.toFixed(2)}
                </text>
              </g>
            ))}
            <path d={path} fill="none" stroke="#0284c7" strokeWidth="2" transform="translate(0, -10)" />
            {spectrumPts.map((p) => (
              <g key={p.nm} transform="translate(0, -10)">
                <circle
                  cx={mapX(p.nm)}
                  cy={mapY(p.a)}
                  r={p.nm === simState.selectedFilterNm ? 4.2 : 2.5}
                  fill={p.nm === simState.selectedFilterNm ? '#dc2626' : '#0369a1'}
                />
                <text x={mapX(p.nm)} y={H - padB + 10} textAnchor="middle" fontSize="8" className="fill-slate-500 dark:fill-slate-400 font-mono">
                  {p.nm}
                </text>
              </g>
            ))}
          </svg>
        </div>

        <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-2.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-600 dark:text-slate-300 mb-1.5">
            <span>Beer-Lambert Calibration ({simState.selectedFilterNm} nm)</span>
            <span>R² = 1.000</span>
          </div>
          <svg viewBox={`0 0 ${W} ${H - 20}`} className="w-full h-auto">
            <line
              x1={calMapX(0)}
              y1={mapY(0) - 10}
              x2={calMapX(0.075)}
              y2={mapY(epsNow * 0.075) - 10}
              stroke="#0284c7"
              strokeWidth="1.8"
            />
            {COLORIMETER_FLASKS.filter((f) => f.molarity >= 0).map((f) => (
              <circle
                key={f.index}
                cx={calMapX(f.molarity)}
                cy={mapY(epsNow * f.molarity) - 10}
                r="3"
                className="fill-slate-900 dark:fill-sky-300"
              />
            ))}
            <circle
              cx={calMapX(preset.unknownCuMolarity)}
              cy={mapY(unkAbs) - 10}
              r="4.2"
              fill="#dc2626"
              stroke="#fff"
              strokeWidth="1.2"
            />
            {[0, 0.02, 0.04, 0.06, 0.08].map((c) => (
              <text key={c} x={calMapX(c)} y={H - padB} textAnchor="middle" fontSize="8.5" className="fill-slate-500 dark:fill-slate-400 font-mono">
                {c.toFixed(2)}M
              </text>
            ))}
          </svg>
        </div>
      </div>
    );
  }

  if (id === 'exp5_conductometry') {
    const maxV = 26;
    const maxG = 2.0;
    const pts: Array<{ v: number; g: number }> = [];
    for (let v = 0; v <= maxV; v += 0.5) {
      pts.push({ v, g: computeExp5Conductance(v, simState.samplePresetIndex) });
    }
    const mapX = (v: number) => padL + (v / maxV) * innerW;
    const mapY = (g: number) => padT + innerH - (Math.min(g, maxG) / maxG) * innerH;
    const path = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.v).toFixed(1)} ${mapY(p.g).toFixed(1)}`)
      .join(' ');
    const curV = Math.min(maxV, simState.buretteVolumeAdded);
    const curG = computeExp5Conductance(curV, simState.samplePresetIndex);

    return (
      <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-2.5">
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-600 dark:text-slate-300 mb-1.5">
          <span>Conductance vs NaOH Volume</span>
          <span>V = {curV.toFixed(1)} mL · {curG.toFixed(2)} mS</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
          {[0, 0.5, 1.0, 1.5, 2.0].map((g) => (
            <g key={g}>
              <line x1={padL} y1={mapY(g)} x2={W - padR} y2={mapY(g)} className="stroke-slate-200 dark:stroke-slate-800" strokeWidth="1" />
              <text x={padL - 6} y={mapY(g) + 3} textAnchor="end" fontSize="9" className="fill-slate-500 dark:fill-slate-400 font-mono">
                {g.toFixed(1)}
              </text>
            </g>
          ))}
          {[0, 5, 10, 15, 20, 25].map((v) => (
            <text key={v} x={mapX(v)} y={H - padB + 12} textAnchor="middle" fontSize="9" className="fill-slate-500 dark:fill-slate-400 font-mono">
              {v}
            </text>
          ))}
          <text x={W / 2} y={H - 4} textAnchor="middle" fontSize="9" className="fill-slate-500 dark:fill-slate-400 font-mono">
            Volume of 0.1 N NaOH Added (mL)
          </text>
          <path d={path} fill="none" stroke="#059669" strokeWidth="2" />
          <circle cx={mapX(curV)} cy={mapY(curG)} r="4" fill="#047857" stroke="#fff" strokeWidth="1.5" />
          {simState.observations.exp5_conductometry.map((row) => {
            const rv = Number(row.values.volume);
            const rg = Number(row.values.conductance);
            if (rv > maxV) return null;
            return <circle key={row.id} cx={mapX(rv)} cy={mapY(rg)} r="2.5" className="fill-slate-900 dark:fill-emerald-300" />;
          })}
        </svg>
      </div>
    );
  }

  if (id === 'exp9_electroplating') {
    const stats = computeElectroplatingStats(simState);
    const maxT = 60;
    const pts: Array<{ t: number; m: number }> = [];
    for (let t = 0; t <= maxT; t += 5) {
      const m = computeElectroplatingStats({ ...simState, platingTimeMin: t }).depositedMassG * 1000;
      pts.push({ t, m });
    }
    const maxM = Math.max(800, pts[pts.length - 1].m * 1.1);
    const mapX = (t: number) => padL + (t / maxT) * innerW;
    const mapY = (m: number) => padT + innerH - (m / maxM) * innerH;
    const path = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.t).toFixed(1)} ${mapY(p.m).toFixed(1)}`)
      .join(' ');

    return (
      <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-2.5">
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-600 dark:text-slate-300 mb-1.5">
          <span>Faraday Mass Deposition Curve</span>
          <span>{(stats.depositedMassG * 1000).toFixed(1)} mg</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
          <line x1={padL} y1={padT} x2={padL} y2={H - padB} className="stroke-slate-300 dark:stroke-slate-700" strokeWidth="1" />
          <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} className="stroke-slate-300 dark:stroke-slate-700" strokeWidth="1" />
          <path d={path} fill="none" stroke="#0284c7" strokeWidth="2" />
          <circle
            cx={mapX(simState.platingTimeMin)}
            cy={mapY(stats.depositedMassG * 1000)}
            r="4"
            fill="#b45309"
            stroke="#fff"
            strokeWidth="1.5"
          />
          {[0, 15, 30, 45, 60].map((t) => (
            <text key={t} x={mapX(t)} y={H - padB + 12} textAnchor="middle" fontSize="9" className="fill-slate-500 dark:fill-slate-400 font-mono">
              {t}m
            </text>
          ))}
        </svg>
      </div>
    );
  }

  if (id === 'exp10_quantum_dots') {
    const pts: Array<{ d: number; nm: number }> = [];
    for (let t = 0; t <= 30; t += 2) {
      const o = computeQuantumDotOpticalProps(t);
      pts.push({ d: o.diameterNm, nm: o.emissionNm });
    }
    const mapX = (d: number) => padL + ((d - 2.0) / 2.6) * innerW;
    const mapY = (nm: number) => padT + innerH - ((nm - 500) / 170) * innerH;
    const path = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.d).toFixed(1)} ${mapY(p.nm).toFixed(1)}`)
      .join(' ');

    return (
      <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-2.5">
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-600 dark:text-slate-300 mb-1.5">
          <span>Quantum Confinement (Brus Shift)</span>
          <span>{simState.qdParticleDiameterNm.toFixed(2)} nm → {Math.round(simState.qdEmissionNm)} nm</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
          <line x1={padL} y1={padT} x2={padL} y2={H - padB} className="stroke-slate-300 dark:stroke-slate-700" strokeWidth="1" />
          <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} className="stroke-slate-300 dark:stroke-slate-700" strokeWidth="1" />
          <path d={path} fill="none" stroke="#7c3aed" strokeWidth="2" />
          <circle
            cx={mapX(simState.qdParticleDiameterNm)}
            cy={mapY(simState.qdEmissionNm)}
            r="4"
            fill="#6d28d9"
            stroke="#fff"
            strokeWidth="1.5"
          />
          {[2.0, 2.5, 3.0, 3.5, 4.0, 4.5].map((d) => (
            <text key={d} x={mapX(d)} y={H - padB + 12} textAnchor="middle" fontSize="9" className="fill-slate-500 dark:fill-slate-400 font-mono">
              {d.toFixed(1)}nm
            </text>
          ))}
        </svg>
      </div>
    );
  }

  return null;
}
