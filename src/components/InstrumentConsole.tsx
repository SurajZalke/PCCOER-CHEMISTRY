import { Check, Droplets, FlaskConical, Play, Pause, Plus, Thermometer, Zap } from 'lucide-react';
import { getExperimentMeta } from '../data/experiments';
import { MOLECULES } from '../data/molecules';
import {
  COLORIMETER_FILTERS_NM,
  COLORIMETER_FLASKS,
  calculateExp1Hardness,
  computeColorimeterReadings,
  computeElectroplatingStats,
  computeExp2Ph,
  computeExp3Ph,
  computeExp5Conductance,
  getExp1EquivalenceMl,
  getExp2Endpoints,
  isExp1EndpointReading,
  SAMPLE_PRESETS,
} from '../simulation/chemistryEngine';
import { ConsoleTab, MoleculeKey, SimulationState } from '../types/lab';
import { ScientificPlot } from './ScientificPlot';

interface InstrumentConsoleProps {
  simState: SimulationState;
  activeTab: ConsoleTab;
  onSelectTab: (tab: ConsoleTab) => void;
  onUpdate: (updater: (prev: SimulationState) => SimulationState) => void;
  onRecordObservation: () => void;
  onAutoPopulateDemo: () => void;
  saveStatus?: 'idle' | 'saving' | 'saved' | 'error';
  practiceMode?: boolean;
  onSignOut?: () => void;
  onEndLab?: () => void;
}

export function InstrumentConsole({
  simState,
  activeTab,
  onSelectTab,
  onUpdate,
  onRecordObservation,
  onAutoPopulateDemo,
  saveStatus = 'idle',
  practiceMode = false,
  onSignOut,
  onEndLab,
}: InstrumentConsoleProps) {
  const meta = getExperimentMeta(simState.experimentId);
  const preset = SAMPLE_PRESETS[simState.samplePresetIndex] ?? SAMPLE_PRESETS[0];
  const id = simState.experimentId;
  const canCaptureExp1 = id === 'exp1_hardness' && isExp1EndpointReading(simState);

  const isTitration =
    id === 'exp1_hardness' ||
    id === 'exp2_alkalinity' ||
    id === 'exp3_ph_titration' ||
    id === 'exp5_conductometry';

  // Primary numeric readout for top of Controls tab
  const renderPrimaryReadout = () => {
    if (id === 'exp1_hardness') {
      const eq = getExp1EquivalenceMl(simState);
      const reached = simState.indicatorAdded && simState.buretteVolumeAdded >= eq - 0.08;
      return (
        <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Burette Volume Dispensed · {simState.exp1Part === 'standardization' ? 'Part I (ZnSO₄)' : 'Part II (Water Sample)'}
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <div>
              <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                {simState.buretteVolumeAdded.toFixed(2)}
              </span>
              <span className="ml-1.5 text-xs font-mono uppercase text-slate-500">mL EDTA</span>
            </div>
            <span className={`text-xs font-medium ${reached ? 'text-sky-700' : 'text-slate-600'}`}>
              {!simState.indicatorAdded
                ? 'No EBT Indicator'
                : reached
                ? '● Sky Blue Endpoint'
                : '● Wine Red Complex'}
            </span>
          </div>
        </div>
      );
    }

    if (id === 'exp2_alkalinity') {
      const ph = computeExp2Ph(simState.buretteVolumeAdded, simState.samplePresetIndex);
      return (
        <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
            N/50 (0.02 N) HCl Burette Reading
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <div>
              <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                {simState.buretteVolumeAdded.toFixed(2)}
              </span>
              <span className="ml-1.5 text-xs font-mono uppercase text-slate-500">mL HCl</span>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-600">pH {ph.toFixed(2)}</span>
          </div>
        </div>
      );
    }

    if (id === 'exp3_ph_titration') {
      const ph = computeExp3Ph(simState.buretteVolumeAdded, simState.samplePresetIndex);
      return (
        <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Digital pH Meter · 0.30 N NaOH Added: {simState.buretteVolumeAdded.toFixed(2)} mL
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <div>
              <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                {simState.electrodeImmersed ? ph.toFixed(2) : '--.--'}
              </span>
              <span className="ml-1.5 text-xs font-mono uppercase text-slate-500">pH</span>
            </div>
            <span className={`text-xs font-mono ${!simState.electrodeImmersed ? 'text-amber-700' : simState.phCalibrated ? 'text-emerald-700' : 'text-amber-700'}`}>
              {!simState.electrodeImmersed
                ? '▲ Probe In Air'
                : simState.phCalibrated
                ? '● Calibrated (ATC)'
                : '▲ Uncalibrated'}
            </span>
          </div>
        </div>
      );
    }

    if (id === 'exp4_colorimetry') {
      const { absorbance, transmittance } = computeColorimeterReadings(simState);
      return (
        <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Photoelectric Colorimeter · λ = {simState.selectedFilterNm} nm
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <div>
              <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                {simState.cuvetteInserted ? absorbance.toFixed(3) : '---'}
              </span>
              <span className="ml-1.5 text-xs font-mono uppercase text-slate-500">ABS (O.D.)</span>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-600">
              {simState.cuvetteInserted ? `${transmittance.toFixed(1)} %T` : 'Cuvette Outside'}
            </span>
          </div>
        </div>
      );
    }

    if (id === 'exp5_conductometry') {
      const cond = computeExp5Conductance(simState.buretteVolumeAdded, simState.samplePresetIndex);
      return (
        <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Digital Conductometer · 0.1 N NaOH: {simState.buretteVolumeAdded.toFixed(1)} mL
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <div>
              <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                {simState.electrodeImmersed ? cond.toFixed(2) : '--.--'}
              </span>
              <span className="ml-1.5 text-xs font-mono uppercase text-slate-500">mS</span>
            </div>
            <span className={`text-xs font-mono ${simState.electrodeImmersed ? 'text-slate-600' : 'text-amber-700'}`}>
              {simState.electrodeImmersed ? 'K = 1.00 cm⁻¹' : '▲ Dip Cell to Read'}
            </span>
          </div>
        </div>
      );
    }

    if (id === 'exp6_phenol_resin') {
      return (
        <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Exothermic Condensation · {Math.round((simState.reactionTimeSec / 300) * 100)}% Complete
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <div>
              <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                {simState.reactionTempC.toFixed(1)}
              </span>
              <span className="ml-1.5 text-xs font-mono uppercase text-slate-500">°C</span>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-600">
              Resin: {simState.resinYieldGrams.toFixed(2)} g
            </span>
          </div>
        </div>
      );
    }

    if (id === 'exp7_chemsketch') {
      const mol = MOLECULES[simState.selectedMolecule];
      return (
        <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Active 3D Structure · {mol.molarMass}
          </div>
          <div className="mt-1 text-base font-semibold text-slate-900 dark:text-white">{mol.name}</div>
          <div className="text-xs font-mono text-sky-800 mt-0.5">{mol.formula}</div>
        </div>
      );
    }

    if (id === 'exp8_coal_proximate') {
      return (
        <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Analytical Balance & Furnace · {simState.crucibleLocation.toUpperCase()}
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <div>
              <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                {simState.crucibleCurrentMassG.toFixed(4)}
              </span>
              <span className="ml-1.5 text-xs font-mono uppercase text-slate-500">g</span>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-600">
              Chamber: {Math.round(simState.chamberTempC)} °C
            </span>
          </div>
        </div>
      );
    }

    if (id === 'exp9_electroplating') {
      const stats = computeElectroplatingStats(simState);
      return (
        <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Faraday Electrolysis · {simState.platingMetal === 'copper' ? 'CuSO₄ Bath' : 'ZnSO₄ Bath'}
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <div>
              <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                +{(stats.depositedMassG * 1000).toFixed(1)}
              </span>
              <span className="ml-1.5 text-xs font-mono uppercase text-slate-500">mg plated</span>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-600">
              {stats.currentA.toFixed(2)} A · {stats.thicknessUm.toFixed(1)} μm
            </span>
          </div>
        </div>
      );
    }

    // Exp 10 Quantum Dots
    return (
      <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5">
        <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
          CdTe Quantum Confinement · {simState.qdStep.replace('_', ' ')}
        </div>
        <div className="mt-1 flex items-baseline justify-between">
          <div>
            <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
              {Math.round(simState.qdEmissionNm)}
            </span>
            <span className="ml-1.5 text-xs font-mono uppercase text-slate-500">nm λ_em</span>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-600">
            d = {simState.qdParticleDiameterNm.toFixed(2)} nm
          </span>
        </div>
      </div>
    );
  };

  return (
    <aside className="w-full lg:w-[420px] h-full bg-slate-50 dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 flex flex-col shrink-0 z-10">
      <div className="px-4 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-md">
          {(
            [
              { id: 'controls', label: 'Controls' },
              { id: 'observations', label: 'Log' },
              { id: 'theory', label: 'Manual' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {(isTitration || id === 'exp4_colorimetry' || id === 'exp8_coal_proximate') && (
            <select
              aria-label="Sample Preset"
              value={simState.samplePresetIndex}
              onChange={(e) =>
                onUpdate((prev) => ({
                  ...prev,
                  samplePresetIndex: Number(e.target.value),
                  buretteVolumeAdded: 0,
                  flaskSampleVolumeMl: 0,
                  pipetteVolumeMl: 0,
                  sourceBeakerVolumeMl: 42.0,
                  sampleAdded: false,
                  stopcockOpen: false,
                }))
              }
              className="text-[11px] font-mono bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {SAMPLE_PRESETS.map((p, idx) => (
                <option key={p.label} value={idx}>
                  {p.label}
                </option>
              ))}
            </select>
          )}

          {onEndLab && (
            <button
              type="button"
              onClick={onEndLab}
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" />
              <span>End Lab</span>
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto lab-scroll p-4 space-y-4">
        {activeTab === 'controls' && (
          <>
            {renderPrimaryReadout()}

            {/* TITRATION CONTROLS (Exp 1, 2, 3, 5) */}
            {isTitration && (
              <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5 space-y-3.5">
                {id === 'exp1_hardness' && (
                  <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-md">
                    {(
                      [
                        { key: 'standardization', label: 'Part I: Std ZnSO₄' },
                        { key: 'sample', label: 'Part II: Hard Water' },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            exp1Part: p.key,
                            sampleAdded: false,
                            flaskSampleVolumeMl: 0,
                            pipetteVolumeMl: 0,
                            pipetteLocation: 'stand',
                            sourceBeakerVolumeMl: 42.0,
                            flaskStation: 'stirrer',
                            buretteVolumeAdded: 0,
                            stopcockOpen: false,
                            indicatorAdded: false,
                            bufferAdded: false,
                          }))
                        }
                        className={`py-1.5 px-2 text-xs font-medium rounded transition-colors cursor-pointer ${
                          simState.exp1Part === p.key
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Live 3D Station & Pipette Feedback Strip */}
                <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono">
                  <div className="rounded bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5">
                    <div className="text-[10px] uppercase text-slate-400">Vessel Station</div>
                    <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {simState.flaskStation === 'stirrer'
                        ? 'Magnetic Stirrer'
                        : simState.flaskStation === 'burner'
                        ? `Burner (${Math.round(simState.flaskWarmedC)}°C)`
                        : 'Digital Balance'}
                    </div>
                  </div>
                  <div className="rounded bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5">
                    <div className="text-[10px] uppercase text-slate-400">3D Pipette ({simState.pipetteLocation})</div>
                    <div className="font-semibold text-sky-900 dark:text-sky-300 tabular-nums">
                      {simState.pipetteVolumeMl.toFixed(2)} / {id === 'exp3_ph_titration' || id === 'exp5_conductometry' ? '25' : '10'} mL
                    </div>
                  </div>
                </div>

                {/* Reagent / Sample / Electrode Step Buttons (or drag on 3D bench) */}
                <div className="flex flex-wrap gap-2">
                  {id === 'exp1_hardness' && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((p) => ({
                            ...p,
                            sampleAdded: true,
                            flaskSampleVolumeMl: Math.max(p.flaskSampleVolumeMl, 10.0),
                          }))
                        }
                        className={`w-full py-2 px-3 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                          simState.sampleAdded
                            ? 'bg-sky-50 border-sky-300 text-sky-900'
                            : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                        }`}
                      >
                        {simState.sampleAdded
                          ? `✓ ${Math.max(10, simState.flaskSampleVolumeMl).toFixed(2)} mL ${simState.exp1Part === 'standardization' ? '0.01 M ZnSO₄' : 'Hard Water'} Added`
                          : `1. Pipette 10 mL ${simState.exp1Part === 'standardization' ? 'ZnSO₄' : 'Water'} (or Click)`}
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdate((p) => ({ ...p, bufferAdded: true }))}
                        className={`flex-1 py-2 px-3 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                          simState.bufferAdded
                            ? 'bg-teal-50 border-teal-300 text-teal-800'
                            : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                        }`}
                      >
                        {simState.bufferAdded ? '✓ pH 10 Buffer Added' : '2. + 5 mL pH 10 Buffer'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdate((p) => ({ ...p, indicatorAdded: true }))}
                        className={`flex-1 py-2 px-3 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                          simState.indicatorAdded
                            ? 'bg-purple-50 border-purple-300 text-purple-800'
                            : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                        }`}
                      >
                        {simState.indicatorAdded ? '✓ EBT Indicator Added' : '3. + 3–4 Drops EBT'}
                      </button>
                    </>
                  )}

                  {id === 'exp2_alkalinity' && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((p) => ({
                            ...p,
                            sampleAdded: true,
                            flaskSampleVolumeMl: Math.max(p.flaskSampleVolumeMl, 10.0),
                          }))
                        }
                        className={`w-full py-2 px-3 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                          simState.sampleAdded
                            ? 'bg-sky-50 border-sky-300 text-sky-900'
                            : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                        }`}
                      >
                        {simState.sampleAdded
                          ? `✓ ${Math.max(10, simState.flaskSampleVolumeMl).toFixed(2)} mL Water Sample in Flask`
                          : '1. Pipette 10 mL Water Sample (or Click)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdate((p) => ({ ...p, indicatorAdded: true }))}
                        className={`flex-1 py-2 px-3 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                          simState.indicatorAdded
                            ? 'bg-pink-50 border-pink-300 text-pink-800'
                            : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                        }`}
                      >
                        {simState.indicatorAdded ? '✓ Phenolphthalein Added' : '2. + Phenolphthalein'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdate((p) => ({ ...p, secondIndicatorAdded: true }))}
                        className={`flex-1 py-2 px-3 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                          simState.secondIndicatorAdded
                            ? 'bg-amber-50 border-amber-300 text-amber-800'
                            : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                        }`}
                      >
                        {simState.secondIndicatorAdded ? '✓ Methyl Orange Added' : '3. + Methyl Orange'}
                      </button>
                    </>
                  )}

                  {(id === 'exp3_ph_titration' || id === 'exp5_conductometry') && (
                    <button
                      type="button"
                      onClick={() => onUpdate((p) => ({ ...p, electrodeImmersed: !p.electrodeImmersed }))}
                      className={`w-full py-2 px-3 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                        simState.electrodeImmersed
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                      }`}
                    >
                      {simState.electrodeImmersed
                        ? `✓ ${id === 'exp3_ph_titration' ? 'pH Electrode' : 'Conductivity Cell'} Immersed (Drag Probe to Lift)`
                        : `Immerse ${id === 'exp3_ph_titration' ? 'pH Electrode' : 'Conductivity Cell'} in Beaker`}
                    </button>
                  )}

                  {id === 'exp3_ph_titration' && (
                    <button
                      type="button"
                      onClick={() => onUpdate((p) => ({ ...p, phCalibrated: true }))}
                      className={`w-full py-2 px-3 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                        simState.phCalibrated
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-sky-50 border-sky-300 text-sky-900 hover:bg-sky-100'
                      }`}
                    >
                      {simState.phCalibrated ? '✓ pH Electrode Calibrated (pH 4.00 / 7.00)' : 'Calibrate pH Meter with Buffers'}
                    </button>
                  )}
                </div>

                {/* Stopcock Valve & Flow Rate */}
                <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">Burette Stopcock Valve</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate((p) => ({
                          ...p,
                          stopcockOpen: !p.stopcockOpen,
                          stopcockAngle: !p.stopcockOpen && p.stopcockAngle < 0.2 ? 0.5 : p.stopcockAngle,
                        }))
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                        simState.stopcockOpen
                          ? 'bg-sky-700 text-white hover:bg-sky-800'
                          : 'bg-slate-900 text-white hover:bg-slate-800'
                      }`}
                    >
                      {simState.stopcockOpen ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{simState.stopcockOpen ? 'Close Stopcock' : 'Open Stopcock'}</span>
                    </button>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] font-mono text-slate-500 mb-1">
                      <span>Valve Aperture</span>
                      <span>{Math.round(simState.stopcockAngle * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={simState.stopcockAngle || 0.45}
                      onChange={(e) => onUpdate((p) => ({ ...p, stopcockAngle: Number(e.target.value) }))}
                      className="w-full accent-sky-700 cursor-pointer"
                    />
                  </div>

                  {/* Precision Micro-Dose Increments */}
                  <div className="grid grid-cols-4 gap-1.5 pt-1">
                    {[0.05, 0.2, 0.5, 1.0].map((ml) => (
                      <button
                        key={ml}
                        type="button"
                        onClick={() =>
                          onUpdate((p) => ({
                            ...p,
                            buretteVolumeAdded: Math.min(50, Number((p.buretteVolumeAdded + ml).toFixed(2))),
                          }))
                        }
                        className="py-1.5 px-2 text-xs font-mono font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                      >
                        +{ml} mL
                      </button>
                    ))}
                  </div>
                </div>

                {/* Magnetic Stirrer RPM */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex justify-between text-xs text-slate-700 dark:text-slate-300 mb-1">
                    <span className="font-medium">Magnetic Stirrer Speed</span>
                    <span className="font-mono tabular-nums">{simState.stirrerRpm} RPM</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={800}
                    step={40}
                    value={simState.stirrerRpm}
                    onChange={(e) => onUpdate((p) => ({ ...p, stirrerRpm: Number(e.target.value) }))}
                    className="w-full accent-sky-700 cursor-pointer"
                  />
                </div>

                <button
                  type="button"
                  onClick={onRecordObservation}
                  className="w-full py-2 px-3 bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Record Burette Reading in Table</span>
                </button>
              </div>
            )}

            {/* EXP 4 COLORIMETRY CONTROLS */}
            {id === 'exp4_colorimetry' && (
              <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5 space-y-3.5">
                <div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">1. Select Standard / Unknown Flask</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {COLORIMETER_FLASKS.map((f) => (
                      <button
                        key={f.index}
                        type="button"
                        onClick={() => onUpdate((p) => ({ ...p, selectedFlaskIndex: f.index, cuvetteInserted: true }))}
                        className={`py-1.5 px-2 text-xs font-mono text-left rounded border transition-colors cursor-pointer ${
                          simState.selectedFlaskIndex === f.index
                            ? 'bg-sky-700 border-sky-700 text-white'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">2. Optical Wavelength Filter (nm)</div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {COLORIMETER_FILTERS_NM.map((nm) => (
                      <button
                        key={nm}
                        type="button"
                        onClick={() => onUpdate((p) => ({ ...p, selectedFilterNm: nm }))}
                        className={`py-1.5 text-xs font-mono rounded border transition-colors cursor-pointer ${
                          simState.selectedFilterNm === nm
                            ? 'bg-slate-900 border-slate-900 text-white'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {nm}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onUpdate((p) => ({ ...p, cuvetteInserted: !p.cuvetteInserted }))}
                    className={`py-2 px-2 text-xs font-medium rounded border cursor-pointer ${
                      simState.cuvetteInserted
                        ? 'bg-sky-50 border-sky-300 text-sky-900'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {simState.cuvetteInserted ? 'Remove Cuvette' : 'Insert Cuvette'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdate((p) => ({ ...p, cuvetteLidOpen: !p.cuvetteLidOpen }))}
                    className="py-2 px-2 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                  >
                    {simState.cuvetteLidOpen ? 'Close Lid' : 'Open Lid'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((p) => ({ ...p, zeroAdjusted: true, transmittanceCalibrated: true }))
                    }
                    className={`py-2 px-2 text-xs font-medium rounded border cursor-pointer ${
                      simState.transmittanceCalibrated
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-sky-50 border-sky-300 text-sky-900'
                    }`}
                  >
                    {simState.transmittanceCalibrated ? '✓ 100%T Cal' : 'Zero / 100%T'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onRecordObservation}
                  className="w-full py-2 px-3 bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Record Absorbance Reading</span>
                </button>
              </div>
            )}

            {/* EXP 6 BAKELITE RESIN CONTROLS */}
            {id === 'exp6_phenol_resin' && (
              <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5 space-y-3">
                <div className="rounded bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 flex items-center justify-between text-[11px] font-mono">
                  <span className="text-slate-500 uppercase">Beaker Station</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {simState.flaskStation === 'burner'
                      ? 'Bunsen Burner (Fast Cure)'
                      : simState.flaskStation === 'balance'
                      ? 'Digital Balance'
                      : 'Reaction Tray'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdate((p) => ({ ...p, aceticAdded: true }))}
                    className={`py-2 px-2.5 rounded-md text-xs font-medium border cursor-pointer ${
                      simState.aceticAdded
                        ? 'bg-sky-50 border-sky-300 text-sky-900'
                        : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    {simState.aceticAdded ? '✓ 5 mL Gl. Acetic' : '1. Pour Gl. Acetic'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdate((p) => ({ ...p, formalinAdded: true }))}
                    className={`py-2 px-2.5 rounded-md text-xs font-medium border cursor-pointer ${
                      simState.formalinAdded
                        ? 'bg-teal-50 border-teal-300 text-teal-900'
                        : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    {simState.formalinAdded ? '✓ 2.5 mL Formalin' : '2. Pour Formalin'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onUpdate((p) => ({
                      ...p,
                      aceticAdded: true,
                      formalinAdded: true,
                      hclCatalystAdded: true,
                      reactionRunning: true,
                    }))
                  }
                  className={`w-full py-2 px-3 rounded-md text-xs font-medium border cursor-pointer ${
                    simState.hclCatalystAdded
                      ? 'bg-rose-50 border-rose-300 text-rose-800'
                      : 'bg-sky-700 border-sky-700 text-white hover:bg-sky-800'
                  }`}
                >
                  {simState.hclCatalystAdded
                    ? '✓ Conc. HCl Catalyst Added — Drag Glass Rod to Stir'
                    : '3. Add Conc. HCl Catalyst & Stir Mixture'}
                </button>

                <div>
                  <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 mb-1">
                    <span>Condensation / Stir Progress (0–300 s)</span>
                    <span className="font-mono tabular-nums">{Math.round(simState.reactionTimeSec)} s</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={300}
                    step={5}
                    value={simState.reactionTimeSec}
                    onChange={(e) => {
                      const t = Number(e.target.value);
                      const frac = t / 300;
                      onUpdate((p) => ({
                        ...p,
                        aceticAdded: true,
                        formalinAdded: true,
                        hclCatalystAdded: true,
                        reactionTimeSec: t,
                        reactionTempC: 24.5 + 48.0 * Math.sin(frac * Math.PI * 0.68),
                        resinYieldGrams: Number((1.87 * Math.pow(frac, 0.85)).toFixed(2)),
                      }));
                    }}
                    className="w-full accent-sky-700 cursor-pointer"
                  />
                </div>
              </div>
            )}

            {/* EXP 7 CHEMSKETCH MOLECULE CONTROLS */}
            {id === 'exp7_chemsketch' && (
              <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5 space-y-3">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">Select PCCOER Syllabus Molecule</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(MOLECULES) as MoleculeKey[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onUpdate((p) => ({ ...p, selectedMolecule: key }))}
                      className={`py-2 px-2.5 text-xs font-medium rounded border text-left cursor-pointer ${
                        simState.selectedMolecule === key
                          ? 'bg-sky-700 border-sky-700 text-white'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {MOLECULES[key].name.split(' (')[0]}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {(
                    [
                      { key: 'ball_stick', label: 'Ball & Stick' },
                      { key: 'space_fill', label: 'Space-Filling (VDW)' },
                    ] as const
                  ).map((rep) => (
                    <button
                      key={rep.key}
                      type="button"
                      onClick={() => onUpdate((p) => ({ ...p, molecularRepresentation: rep.key }))}
                      className={`py-1.5 text-xs font-medium rounded border cursor-pointer ${
                        simState.molecularRepresentation === rep.key
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      {rep.label}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {MOLECULES[simState.selectedMolecule].description}
                </p>
              </div>
            )}

            {/* EXP 8 PROXIMATE ANALYSIS OF COAL */}
            {id === 'exp8_coal_proximate' && (
              <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5 space-y-3">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">Gravimetric Thermal Workflow</div>

                {/* Stage progress tracker */}
                <div className="grid grid-cols-5 gap-1">
                  {[
                    { key: 'initial', label: 'Weigh', short: 'W₁·W₂' },
                    { key: 'oven_110', label: 'Moisture', short: '110°C' },
                    { key: 'furnace_920', label: 'Vol. Matter', short: '920°C' },
                    { key: 'furnace_750', label: 'Ash', short: '750°C' },
                    { key: 'complete', label: 'Final', short: 'W₅' },
                  ].map((step, i, arr) => {
                    const stageOrder = ['initial', 'oven_110', 'furnace_920', 'furnace_750', 'complete'];
                    const currentIdx = stageOrder.indexOf(simState.coalStage);
                    const stepIdx = stageOrder.indexOf(step.key);
                    const done = currentIdx > stepIdx || simState.coalStage === 'complete';
                    const active = simState.coalStage === step.key;
                    return (
                      <div key={step.key} className="flex flex-col items-center gap-1">
                        <div
                          className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold border transition-colors ${
                            done
                              ? 'bg-emerald-500 border-emerald-500 text-white'
                              : active
                              ? 'bg-sky-500 border-sky-500 text-white animate-lab-pulse'
                              : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-400'
                          }`}
                        >
                          {done ? '✓' : i + 1}
                        </div>
                        <div className="text-[9px] text-center leading-tight text-slate-500 dark:text-slate-400">
                          {step.short}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((p) => ({
                        ...p,
                        coalSampleAdded: true,
                        coalStage: 'initial',
                        crucibleLocation: 'balance',
                        crucibleLidOn: false,
                        chamberTempC: 25,
                        crucibleCurrentMassG: p.coalMassW2,
                      }))
                    }
                    className={`w-full py-2 px-3 text-xs font-medium rounded border text-left cursor-pointer ${
                      simState.coalSampleAdded && simState.coalStage === 'initial'
                        ? 'bg-sky-50 border-sky-400 text-sky-900'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    1. Add & Weigh 1.0000 g Coal Sample (W₁ = 24.50 g, W₂ = 25.50 g)
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const w3 = Number((25.5 - preset.coalMoisturePct / 100).toFixed(4));
                      onUpdate((p) => ({
                        ...p,
                        coalSampleAdded: true,
                        coalStage: 'oven_110',
                        crucibleLocation: 'oven',
                        crucibleLidOn: false,
                        furnaceDoorOpen: false,
                        chamberTempC: 110,
                        coalMassW3: w3,
                        crucibleCurrentMassG: w3,
                      }));
                    }}
                    className={`w-full py-2 px-3 text-xs font-medium rounded border text-left cursor-pointer ${
                      simState.coalStage === 'oven_110'
                        ? 'bg-sky-50 border-sky-400 text-sky-900'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    2. Part A: Heat in Drying Oven @ 110 °C (Moisture Loss)
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const w3 = simState.coalMassW3 ?? Number((25.5 - preset.coalMoisturePct / 100).toFixed(4));
                      const w4 = Number((w3 - preset.coalVmPct / 100).toFixed(4));
                      onUpdate((p) => ({
                        ...p,
                        coalStage: 'furnace_920',
                        crucibleLocation: 'furnace',
                        crucibleLidOn: true,
                        furnaceDoorOpen: false,
                        chamberTempC: 920,
                        coalMassW3: w3,
                        coalMassW4: w4,
                        crucibleCurrentMassG: w4,
                      }));
                    }}
                    className={`w-full py-2 px-3 text-xs font-medium rounded border text-left cursor-pointer ${
                      simState.coalStage === 'furnace_920'
                        ? 'bg-orange-50 border-orange-400 text-orange-900'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    3. Part B: Muffle Furnace @ 920 °C × 7 min (Lid On — Volatile Matter)
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const w3 = simState.coalMassW3 ?? Number((25.5 - preset.coalMoisturePct / 100).toFixed(4));
                      const w4 = simState.coalMassW4 ?? Number((w3 - preset.coalVmPct / 100).toFixed(4));
                      const w5 = Number((24.5 + preset.coalAshPct / 100).toFixed(4));
                      onUpdate((p) => ({
                        ...p,
                        coalStage: 'furnace_750',
                        crucibleLocation: 'furnace',
                        crucibleLidOn: false,
                        furnaceDoorOpen: true,
                        chamberTempC: 750,
                        coalMassW3: w3,
                        coalMassW4: w4,
                        coalMassW5: w5,
                        crucibleCurrentMassG: w5,
                      }));
                    }}
                    className={`w-full py-2 px-3 text-xs font-medium rounded border text-left cursor-pointer ${
                      simState.coalStage === 'furnace_750'
                        ? 'bg-amber-50 border-amber-400 text-amber-900'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    4. Part C: Ignite Open @ 750 °C × 30 min (Residual Ash)
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const w5 = simState.coalMassW5 ?? Number((24.5 + preset.coalAshPct / 100).toFixed(4));
                      onUpdate((p) => ({
                        ...p,
                        coalStage: 'complete',
                        crucibleLocation: 'balance',
                        crucibleLidOn: false,
                        furnaceDoorOpen: false,
                        chamberTempC: 25,
                        coalMassW5: w5,
                        crucibleCurrentMassG: w5,
                      }));
                    }}
                    className={`w-full py-2 px-3 text-xs font-medium rounded border text-left cursor-pointer ${
                      simState.coalStage === 'complete'
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    5. Cool in Desiccator & Final Weigh on Analytical Balance
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onUpdate((p) => ({ ...p, furnaceDoorOpen: !p.furnaceDoorOpen }))}
                    className="py-1.5 px-2 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                  >
                    {simState.furnaceDoorOpen ? 'Close Furnace Door' : 'Open Furnace Door'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdate((p) => ({ ...p, crucibleLidOn: !p.crucibleLidOn }))}
                    className="py-1.5 px-2 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                  >
                    {simState.crucibleLidOn ? 'Remove Crucible Lid' : 'Place Crucible Lid'}
                  </button>
                </div>

                {/* Live gravimetric results */}
                <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-2">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">Gravimetric Results</div>
                  <div className="grid grid-cols-5 gap-1.5 text-center">
                    {[
                      { label: 'W₁', val: '24.5000' },
                      { label: 'W₂', val: '25.5000' },
                      { label: 'W₃', val: simState.coalMassW3 ? simState.coalMassW3.toFixed(4) : '—' },
                      { label: 'W₄', val: simState.coalMassW4 ? simState.coalMassW4.toFixed(4) : '—' },
                      { label: 'W₅', val: simState.coalMassW5 ? simState.coalMassW5.toFixed(4) : '—' },
                    ].map((w) => (
                      <div key={w.label} className="rounded bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 py-1.5">
                        <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">{w.label}</div>
                        <div className="text-[11px] font-mono font-semibold tabular-nums text-slate-900 dark:text-white">{w.val}</div>
                      </div>
                    ))}
                  </div>
                  {simState.coalMassW5 && (() => {
                    const W1 = 24.5, W2 = 25.5, W = 1.0;
                    const W3 = simState.coalMassW3 ?? W2;
                    const W4 = simState.coalMassW4 ?? W3;
                    const W5 = simState.coalMassW5;
                    const mPct = ((W2 - W3) / W) * 100;
                    const vmPct = ((W3 - W4) / W) * 100;
                    const ashPct = ((W5 - W1) / W) * 100;
                    const fcPct = 100 - mPct - vmPct - ashPct;
                    return (
                      <div className="grid grid-cols-2 gap-1.5">
                        <div className="rounded bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 px-2 py-1.5">
                          <div className="text-[10px] text-sky-700 dark:text-sky-300">% Moisture</div>
                          <div className="text-sm font-mono font-bold tabular-nums text-sky-900 dark:text-sky-100">{mPct.toFixed(2)}</div>
                        </div>
                        <div className="rounded bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 px-2 py-1.5">
                          <div className="text-[10px] text-orange-700 dark:text-orange-300">% Volatile Matter</div>
                          <div className="text-sm font-mono font-bold tabular-nums text-orange-900 dark:text-orange-100">{vmPct.toFixed(2)}</div>
                        </div>
                        <div className="rounded bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-2 py-1.5">
                          <div className="text-[10px] text-amber-700 dark:text-amber-300">% Ash</div>
                          <div className="text-sm font-mono font-bold tabular-nums text-amber-900 dark:text-amber-100">{ashPct.toFixed(2)}</div>
                        </div>
                        <div className="rounded bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-2 py-1.5">
                          <div className="text-[10px] text-emerald-700 dark:text-emerald-300">% Fixed Carbon</div>
                          <div className="text-sm font-mono font-bold tabular-nums text-emerald-900 dark:text-emerald-100">{fcPct.toFixed(2)}</div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* EXP 9 ELECTROPLATING CONTROLS */}
            {id === 'exp9_electroplating' && (
              <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5 space-y-3">
                <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-md">
                  {(
                    [
                      { key: 'copper', label: 'Copper (CuSO₄)' },
                      { key: 'zinc', label: 'Zinc (ZnSO₄)' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() =>
                        onUpdate((p) => ({
                          ...p,
                          platingMetal: m.key,
                          platingTimeMin: 0,
                          platingPowerOn: false,
                        }))
                      }
                      className={`py-1.5 text-xs font-medium rounded cursor-pointer ${
                        simState.platingMetal === m.key ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <div>
                  <div className="flex justify-between text-xs text-slate-700 dark:text-slate-300 mb-1">
                    <span>Applied DC Voltage</span>
                    <span className="font-mono tabular-nums">{simState.platingVoltageV.toFixed(1)} V</span>
                  </div>
                  <input
                    type="range"
                    min={1.5}
                    max={12.0}
                    step={0.5}
                    value={simState.platingVoltageV}
                    onChange={(e) => onUpdate((p) => ({ ...p, platingVoltageV: Number(e.target.value) }))}
                    className="w-full accent-sky-700 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs text-slate-700 dark:text-slate-300 mb-1">
                    <span>Electrolysis Duration</span>
                    <span className="font-mono tabular-nums">{simState.platingTimeMin.toFixed(0)} / 60 min</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={60}
                    step={1}
                    value={simState.platingTimeMin}
                    onChange={(e) => onUpdate((p) => ({ ...p, platingTimeMin: Number(e.target.value) }))}
                    className="w-full accent-sky-700 cursor-pointer"
                  />
                </div>

                <div className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 flex items-center justify-between text-[11px] font-mono">
                  <span className="text-slate-500 dark:text-slate-400">Plated mass Δm</span>
                  <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                    {computeElectroplatingStats(simState).depositedMassG.toFixed(4)} g
                    <span className="ml-2 text-sky-700 dark:text-sky-300">
                      {computeElectroplatingStats(simState).thicknessUm.toFixed(1)} µm
                    </span>
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((p) => ({
                        ...p,
                        cathodeOnScale: !p.cathodeOnScale,
                        cathodeLifted: false,
                        platingPowerOn: !p.cathodeOnScale ? false : p.platingPowerOn,
                      }))
                    }
                    className={`py-2 px-2.5 rounded-md text-xs font-medium border cursor-pointer ${
                      simState.cathodeOnScale
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {simState.cathodeOnScale ? 'Return Cathode to Bath' : 'Weigh Cathode on Scale'}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((p) => ({
                        ...p,
                        cathodeLifted: !p.cathodeLifted,
                        cathodeOnScale: false,
                        platingPowerOn: !p.cathodeLifted ? false : p.platingPowerOn,
                      }))
                    }
                    className={`py-2 px-2.5 rounded-md text-xs font-medium border cursor-pointer ${
                      simState.cathodeLifted
                        ? 'bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {simState.cathodeLifted ? 'Lower Cathode into Bath' : 'Lift Cathode to Inspect'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onUpdate((p) => ({
                      ...p,
                      cathodeOnScale: false,
                      cathodeLifted: false,
                      platingPowerOn: !p.platingPowerOn,
                    }))
                  }
                  className={`w-full py-2 px-2.5 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                    simState.platingPowerOn
                      ? 'bg-amber-600 hover:bg-amber-700 text-white'
                      : 'bg-sky-700 hover:bg-sky-800 text-white'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{simState.platingPowerOn ? 'DC Supply OFF' : 'DC Supply ON'}</span>
                </button>
              </div>
            )}

            {/* EXP 10 QUANTUM DOTS CONTROLS */}
            {id === 'exp10_quantum_dots' && (
              <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5 space-y-3">
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((p) => ({
                        ...p,
                        tePrecursorAdded: true,
                        hornImmersed: true,
                        qdStep: 'sonicating_te',
                        qdCentrifugeRpm: 0,
                        qdReactionTimeMin: Math.max(4, p.qdReactionTimeMin),
                        qdParticleDiameterNm: 2.2,
                        qdEmissionNm: 534,
                      }))
                    }
                    className={`w-full py-2 px-3 text-xs font-medium border rounded text-left cursor-pointer ${
                      simState.tePrecursorAdded
                        ? 'bg-teal-50 border-teal-300 text-teal-900'
                        : 'bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {simState.tePrecursorAdded ? '✓ ' : ''}1. Pour Te (0.077 g) + 5 M NaOH & Dip Horn
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((p) => ({
                        ...p,
                        tePrecursorAdded: true,
                        cdPrecursorAdded: true,
                        hornImmersed: true,
                        qdStep: 'mixing_precursors',
                        qdCentrifugeRpm: 0,
                      }))
                    }
                    className={`w-full py-2 px-3 text-xs font-medium border rounded text-left cursor-pointer ${
                      simState.cdPrecursorAdded
                        ? 'bg-sky-50 border-sky-300 text-sky-900'
                        : 'bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {simState.cdPrecursorAdded ? '✓ ' : ''}2. Pour CdSO₄–EDTA Precursor & Sonicate
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((p) => ({
                        ...p,
                        hornImmersed: !p.hornImmersed,
                      }))
                    }
                    className="w-full py-1.5 px-3 text-xs font-medium bg-white hover:bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded text-left cursor-pointer"
                  >
                    {simState.hornImmersed ? 'Lift Ultrasonic Horn out of Beaker' : 'Lower Ultrasonic Horn into Beaker'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((p) => ({
                        ...p,
                        centrifugeTubeLoaded: true,
                        qdStep: 'centrifuging',
                        qdCentrifugeRpm: 5000,
                      }))
                    }
                    className="w-full py-2 px-3 text-xs font-medium bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded text-left cursor-pointer"
                  >
                    3. Centrifuge @ 5000 rpm (5 min) & Wash Ethanol
                  </button>
                </div>

                <div>
                  <div className="flex justify-between text-xs text-slate-700 dark:text-slate-300 mb-1">
                    <span>Sonication Ripening Time</span>
                    <span className="font-mono tabular-nums">{simState.qdReactionTimeMin} min</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={30}
                    step={1}
                    value={simState.qdReactionTimeMin}
                    onChange={(e) => {
                      const t = Number(e.target.value);
                      const d = 2.1 + (t / 30) * 2.3;
                      const r = d / 2;
                      const eg = 1.44 + 1.05 / (r * r);
                      const em = Math.min(655, Math.max(515, 1240 / eg));
                      onUpdate((p) => ({
                        ...p,
                        qdReactionTimeMin: t,
                        qdParticleDiameterNm: d,
                        qdEmissionNm: em,
                      }));
                    }}
                    className="w-full accent-sky-700 cursor-pointer"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => onUpdate((p) => ({ ...p, qdUvLampOn: !p.qdUvLampOn }))}
                  className={`w-full py-2 px-3 rounded-md text-xs font-semibold cursor-pointer ${
                    simState.qdUvLampOn
                      ? 'bg-violet-700 text-white hover:bg-violet-800'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  {simState.qdUvLampOn ? 'Turn 365 nm UV Lamp OFF' : 'Inspect Fluorescence under 365 nm UV'}
                </button>
              </div>
            )}

            {/* Live Graph preview directly in Controls for quantitative experiments */}
            <ScientificPlot simState={simState} />
          </>
        )}

        {activeTab === 'observations' && (
          <div className="space-y-4">
            <ScientificPlot simState={simState} />

            {/* Observation Table & Live Calculated Results */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-white">Recorded Observation Table</h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onAutoPopulateDemo}
                    className="text-[11px] font-medium text-sky-700 hover:underline cursor-pointer"
                  >
                    Load Manual Trial
                  </button>
                  <button
                    type="button"
                    onClick={onRecordObservation}
                    disabled={id === 'exp1_hardness' && !canCaptureExp1}
                    className="px-2.5 py-1 text-[11px] font-medium bg-slate-900 text-white rounded enabled:cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    + Capture
                  </button>
                </div>
              </div>

              {id === 'exp1_hardness' && !canCaptureExp1 && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Capture is enabled after adding the sample, pH 10 buffer and EBT, closing the stopcock, and reaching the
                  blue endpoint within ±0.50 mL.
                </p>
              )}
              {practiceMode && (
                <p role="status" className="text-[11px] text-amber-700 dark:text-amber-300">
                  Practice mode — readings and observations are not saved. Open your teacher&apos;s shared lab link to
                  record this practical.
                </p>
              )}
              {!practiceMode && saveStatus === 'saving' && (
                <p role="status" className="text-[11px] text-sky-700 dark:text-sky-300">Saving lab data…</p>
              )}
              {!practiceMode && saveStatus === 'saved' && (
                <p role="status" className="text-[11px] text-emerald-700 dark:text-emerald-300">Lab data saved.</p>
              )}
              {!practiceMode && saveStatus === 'error' && (
                <div role="alert" className="space-y-1 text-[11px] text-red-700 dark:text-red-300">
                  <p>
                    Firestore rejected this student session. Current readings are not saved. Ask your teacher to confirm
                    the roster entry, then sign in again to refresh your session.
                  </p>
                  {onSignOut && (
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="font-semibold underline underline-offset-2 cursor-pointer"
                    >
                      Sign out and re-login
                    </button>
                  )}
                </div>
              )}
              {renderObservationTableAndCalc(simState, preset)}
            </div>
          </div>
        )}

        {activeTab === 'theory' && (
          <div className="space-y-4 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            {meta.videoId && (
              <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                  <Play className="w-3.5 h-3.5 text-rose-500" />
                  Reference Video
                </div>
                <div className="relative w-full overflow-hidden rounded-md bg-slate-900" style={{ paddingTop: '56.25%' }}>
                  <iframe
                    className="absolute inset-0 h-full w-full"
                    src={`https://www.youtube.com/embed/${meta.videoId}?rel=0`}
                    title={`${meta.shortTitle} reference video`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    loading="lazy"
                  />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Watch how the real bench procedure is performed, then replicate it in the 3D lab above.
                </p>
              </div>
            )}

            <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5 space-y-2">
              <div className="font-semibold text-slate-900 dark:text-white">Aim</div>
              <p>{meta.aim}</p>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5 space-y-2">
              <div className="font-semibold text-slate-900 dark:text-white">Apparatus & Chemicals</div>
              <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                {meta.apparatus.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
              <div className="pt-2 font-semibold text-slate-900 dark:text-white">Reagents</div>
              <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                {meta.chemicals.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5 space-y-2">
              <div className="font-semibold text-slate-900 dark:text-white">Theory & Governing Equations</div>
              <p>{meta.theorySummary}</p>
              <div className="pt-1 space-y-1 font-mono text-[11px] text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded p-2.5">
                {meta.equations.map((eq) => (
                  <div key={eq}>{eq}</div>
                ))}
              </div>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 p-3.5 space-y-2">
              <div className="font-semibold text-slate-900 dark:text-white">Procedure Steps</div>
              <ol className="list-decimal pl-4 space-y-1.5">
                {meta.procedureSteps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

function renderObservationTableAndCalc(
  simState: SimulationState,
  preset: (typeof SAMPLE_PRESETS)[number],
) {
  const id = simState.experimentId;
  const rows = simState.observations[id] ?? [];

  if (id === 'exp1_hardness') {
    const calculation = calculateExp1Hardness(rows, simState.samplePresetIndex);
    const includedRows = new Set([
      ...calculation.validStandardizationRows.map((row) => row.id),
      ...calculation.validSampleRows.map((row) => row.id),
    ]);

    return (
      <div className="space-y-3">
        <table className="w-full text-[11px] font-mono tabular-nums border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-left">
              <th className="py-1.5">#</th>
              <th className="py-1.5">Part</th>
              <th className="py-1.5">IBR (mL)</th>
              <th className="py-1.5">FBR (mL)</th>
              <th className="py-1.5">Use</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-3 text-center text-slate-400">
                  No readings captured yet. Titrate to sky blue and click Capture.
                </td>
              </tr>
            ) : (
              rows.map((r, i) => (
                <tr
                  key={r.id}
                  className={`border-b border-slate-100 dark:border-slate-800 ${
                    includedRows.has(r.id) ? '' : 'text-slate-400'
                  }`}
                >
                  <td className="py-1">{i + 1}</td>
                  <td className="py-1">{r.values.part === 'standardization' ? 'Std ZnSO₄' : 'Water'}</td>
                  <td className="py-1">{Number(r.values.initialReading ?? 0).toFixed(2)}</td>
                  <td className="py-1">{Number(r.values.volume).toFixed(2)}</td>
                  <td className="py-1">{includedRows.has(r.id) ? 'Included' : 'Outside endpoint'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded p-2.5 text-xs font-mono space-y-1">
          <div>
            M₂ (EDTA) ={' '}
            {calculation.meanStandardizationMl !== null && calculation.edtaMolarity !== null
              ? `(0.01 × 10) / ${calculation.meanStandardizationMl.toFixed(2)} = ${calculation.edtaMolarity.toFixed(4)} M`
              : 'Pending valid Part I endpoint (10.00 ± 0.50 mL)'}
          </div>
          <div className="font-semibold text-sky-900 dark:text-sky-300">
            Total Hardness ={' '}
            {calculation.hardnessPpm !== null
              ? `${calculation.hardnessPpm.toFixed(1)} ppm CaCO₃`
              : calculation.edtaMolarity === null
                ? 'Pending valid Part I standardization'
                : 'Pending valid Part II sample endpoint'}
          </div>
          <div className="text-[10px] text-slate-500">
            Included endpoints: {calculation.validStandardizationRows.length} standardization,{' '}
            {calculation.validSampleRows.length} sample
          </div>
        </div>
      </div>
    );
  }

  if (id === 'exp2_alkalinity') {
    const { v1, v2 } = getExp2Endpoints(simState);
    const pPpm = (v1 * 0.02 * 50 * 1000) / 10;
    const mPpm = (v2 * 0.02 * 50 * 1000) / 10;
    let oh = 0;
    let co3 = 0;
    let hco3 = 0;
    if (pPpm === 0) {
      hco3 = mPpm;
    } else if (pPpm === mPpm) {
      oh = pPpm;
    } else if (Math.abs(pPpm - 0.5 * mPpm) < 1) {
      co3 = 2 * pPpm;
    } else if (pPpm > 0.5 * mPpm) {
      oh = 2 * pPpm - mPpm;
      co3 = 2 * (mPpm - pPpm);
    } else {
      co3 = 2 * pPpm;
      hco3 = mPpm - 2 * pPpm;
    }

    return (
      <div className="space-y-3">
        <table className="w-full text-[11px] font-mono tabular-nums border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-left">
              <th className="py-1.5">#</th>
              <th className="py-1.5">Endpoint</th>
              <th className="py-1.5">Reading (mL)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id} className="border-b border-slate-100 dark:border-slate-800">
                <td className="py-1">{i + 1}</td>
                <td className="py-1">{String(r.values.type)}</td>
                <td className="py-1">{Number(r.values.volume).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded p-2.5 text-xs font-mono space-y-1">
          <div>P = {pPpm.toFixed(0)} ppm · M = {mPpm.toFixed(0)} ppm</div>
          <div>OH⁻ = {oh.toFixed(0)} ppm · CO₃²⁻ = {co3.toFixed(0)} ppm · HCO₃⁻ = {hco3.toFixed(0)} ppm</div>
        </div>
      </div>
    );
  }

  if (id === 'exp3_ph_titration') {
    const eqV = (preset.hclNormality * 30) / 0.3;
    const strengthMgL = (eqV / 30) * 0.3 * 36.5 * 1000;
    return (
      <div className="space-y-3">
        <div className="max-h-44 overflow-y-auto lab-scroll">
          <table className="w-full text-[11px] font-mono tabular-nums border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-left">
                <th className="py-1">#</th>
                <th className="py-1">NaOH (mL)</th>
                <th className="py-1">pH</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id} className="border-b border-slate-100 dark:border-slate-800">
                  <td className="py-1">{i + 1}</td>
                  <td className="py-1">{Number(r.values.volume).toFixed(2)}</td>
                  <td className="py-1">{Number(r.values.ph).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded p-2.5 text-xs font-mono space-y-1">
          <div>Equivalence Volume V₁ = {eqV.toFixed(2)} mL</div>
          <div>Normality HCl = {preset.hclNormality.toFixed(3)} N</div>
          <div className="font-semibold text-sky-900 dark:text-sky-300">Strength = {strengthMgL.toFixed(0)} mg/L HCl</div>
        </div>
      </div>
    );
  }

  if (id === 'exp4_colorimetry') {
    return (
      <div className="space-y-3">
        <table className="w-full text-[11px] font-mono tabular-nums border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-left">
              <th className="py-1">Sample</th>
              <th className="py-1">λ (nm)</th>
              <th className="py-1">Abs (O.D.)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-slate-100 dark:border-slate-800">
                <td className="py-1">{String(r.values.flask)}</td>
                <td className="py-1">{String(r.values.nm)}</td>
                <td className="py-1">{Number(r.values.abs).toFixed(3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded p-2.5 text-xs font-mono space-y-1">
          <div>λ_max = 620 nm (Beer-Lambert slope ε·b = 11.40 M⁻¹)</div>
          <div className="font-semibold text-sky-900 dark:text-sky-300">Unknown Conc. = {preset.unknownCuMolarity.toFixed(3)} M</div>
        </div>
      </div>
    );
  }

  if (id === 'exp5_conductometry') {
    const hclMg = (preset.condV1 / 25) * 0.1 * 36.5 * 1000;
    const ch3Mg = ((preset.condV2 - preset.condV1) / 25) * 0.1 * 60 * 1000;
    return (
      <div className="space-y-3">
        <div className="max-h-44 overflow-y-auto lab-scroll">
          <table className="w-full text-[11px] font-mono tabular-nums border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-left">
                <th className="py-1">#</th>
                <th className="py-1">NaOH (mL)</th>
                <th className="py-1">Conductance (mS)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id} className="border-b border-slate-100 dark:border-slate-800">
                  <td className="py-1">{i + 1}</td>
                  <td className="py-1">{Number(r.values.volume).toFixed(1)}</td>
                  <td className="py-1">{Number(r.values.conductance).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded p-2.5 text-xs font-mono space-y-1">
          <div>V₁ (HCl break) = {preset.condV1.toFixed(1)} mL · V₂ (Total) = {preset.condV2.toFixed(1)} mL</div>
          <div>HCl = {hclMg.toFixed(1)} mg/L · CH₃COOH = {ch3Mg.toFixed(1)} mg/L</div>
        </div>
      </div>
    );
  }

  if (id === 'exp8_coal_proximate') {
    const w = simState.coalMassW2 - simState.coalMassW1;
    const mPct = simState.coalMassW3 ? ((simState.coalMassW2 - simState.coalMassW3) / w) * 100 : null;
    const vmPct = simState.coalMassW3 && simState.coalMassW4 ? ((simState.coalMassW3 - simState.coalMassW4) / w) * 100 : null;
    const ashPct = simState.coalMassW5 ? ((simState.coalMassW5 - simState.coalMassW1) / w) * 100 : null;
    const fcPct =
      mPct !== null && vmPct !== null && ashPct !== null ? 100 - (mPct + vmPct + ashPct) : null;

    return (
      <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded p-2.5 text-xs font-mono space-y-1.5 tabular-nums">
        <div>W₁ (Empty Crucible) = {simState.coalMassW1.toFixed(4)} g</div>
        <div>W₂ (Crucible + Coal) = {simState.coalMassW2.toFixed(4)} g</div>
        <div>W₃ (After 110 °C) = {simState.coalMassW3 ? `${simState.coalMassW3.toFixed(4)} g` : 'Pending'}</div>
        <div>W₄ (After 920 °C) = {simState.coalMassW4 ? `${simState.coalMassW4.toFixed(4)} g` : 'Pending'}</div>
        <div>W₅ (After 750 °C) = {simState.coalMassW5 ? `${simState.coalMassW5.toFixed(4)} g` : 'Pending'}</div>
        <div className="pt-1 border-t border-slate-200 space-y-0.5 font-semibold text-sky-900 dark:text-sky-300">
          <div>% Moisture: {mPct !== null ? `${mPct.toFixed(1)}%` : '—'}</div>
          <div>% Volatile Matter: {vmPct !== null ? `${vmPct.toFixed(1)}%` : '—'}</div>
          <div>% Ash: {ashPct !== null ? `${ashPct.toFixed(1)}%` : '—'}</div>
          <div>% Fixed Carbon: {fcPct !== null ? `${fcPct.toFixed(1)}%` : '—'}</div>
        </div>
      </div>
    );
  }

  if (id === 'exp9_electroplating') {
    const stats = computeElectroplatingStats(simState);
    return (
      <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded p-2.5 text-xs font-mono space-y-1 tabular-nums">
        <div>Initial Iron Plate Mass: {simState.initialCathodeMassG.toFixed(4)} g</div>
        <div>Final Plate Mass: {(simState.initialCathodeMassG + stats.depositedMassG).toFixed(4)} g</div>
        <div className="font-semibold text-sky-900 dark:text-sky-300">
          Mass of {simState.platingMetal === 'copper' ? 'Cu' : 'Zn'} Coated (Δm): {stats.depositedMassG.toFixed(4)} g
        </div>
      </div>
    );
  }

  return (
    <div className="text-xs text-slate-600">
      Perform the active synthesis or structural inspection steps on the 3D bench to view real-time measurements above.
    </div>
  );
}
