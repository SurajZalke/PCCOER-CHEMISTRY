import { useEffect, useRef, useState } from 'react';
import { getExperimentMeta } from '../data/experiments';
import { LabSceneController } from '../three/LabSceneController';
import { ActiveDragInfo, InteractiveHitInfo, LabAction, SimulationState } from '../types/lab';
import { ThemeMode } from '../types/portal';

interface LabViewportProps {
  simState: SimulationState;
  theme: ThemeMode;
  onLabAction: (action: LabAction) => void;
}

export function LabViewport({ simState, theme, onLabAction }: LabViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<LabSceneController | null>(null);
  const actionHandlerRef = useRef(onLabAction);
  actionHandlerRef.current = onLabAction;

  const [hoverInfo, setHoverInfo] = useState<InteractiveHitInfo | null>(null);
  const [activeDrag, setActiveDrag] = useState<ActiveDragInfo | null>(null);
  const [activePreset, setActivePreset] = useState(0);
  const [contextLost, setContextLost] = useState(false);

  const meta = getExperimentMeta(simState.experimentId);

  useEffect(() => {
    if (!mountRef.current) return;
    const ctrl = new LabSceneController(mountRef.current, simState, {
      onLabAction: (act) => actionHandlerRef.current(act),
      onHoverChange: (info) => setHoverInfo(info),
      onActiveDragChange: (drag) => setActiveDrag(drag),
      onContextLost: (lost) => setContextLost(lost),
    });
    ctrl.setThemeMode(theme === 'dark');
    controllerRef.current = ctrl;
    return () => {
      ctrl.dispose();
      controllerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    controllerRef.current?.syncState(simState);
  }, [simState]);

  useEffect(() => {
    controllerRef.current?.setThemeMode(theme === 'dark');
  }, [theme]);

  useEffect(() => {
    setActivePreset(0);
  }, [simState.experimentId]);

  const handlePresetClick = (idx: number) => {
    setActivePreset(idx);
    controllerRef.current?.setCameraPreset(idx, false);
  };

  return (
    <div className="relative w-full h-full bg-[#c4ced9] dark:bg-slate-900 overflow-hidden select-none">
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="w-full h-full" />

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-100/95 dark:bg-slate-900/95 text-slate-900 dark:text-slate-100 text-sm font-medium">
          WebGL rendering context paused — restoring hardware viewport...
        </div>
      )}

      {/* Top-left crisp experiment identifier */}
      <div className="pointer-events-none absolute top-4 left-5 z-10 max-w-md">
        <div className="rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 px-3.5 py-2 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-mono text-slate-600 dark:text-slate-400">
            <span>{meta.number}</span>
            <span aria-hidden="true">·</span>
            <span>Applied Sciences & Humanities</span>
          </div>
          <h1 className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white leading-snug">
            {meta.title}
          </h1>
        </div>
        {(simState.pipetteVolumeMl > 0.01 ||
          simState.flaskStation !== 'stirrer' ||
          simState.sourceBeakerStation !== 'prep_pad') && (
          <div className="mt-2 inline-flex flex-wrap items-center gap-2 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-mono text-slate-800 dark:text-slate-200 shadow-sm">
            {simState.flaskStation !== 'stirrer' && (
              <span>
                Vessel:{' '}
                {simState.flaskStation === 'burner'
                  ? `Bunsen Burner (${Math.round(simState.flaskWarmedC)}°C)`
                  : simState.flaskStation === 'balance'
                  ? 'Digital Balance'
                  : 'Free Benchtop'}
              </span>
            )}
            {simState.sourceBeakerStation !== 'prep_pad' && (
              <span>
                Beaker:{' '}
                {simState.sourceBeakerStation === 'burner'
                  ? 'Burner'
                  : simState.sourceBeakerStation === 'balance'
                  ? 'Balance'
                  : 'Free Benchtop'}
              </span>
            )}
            {simState.pipetteVolumeMl > 0.01 && (
              <span className="text-sky-800 dark:text-sky-400 font-semibold">
                Pipette: {simState.pipetteVolumeMl.toFixed(2)} mL
              </span>
            )}
          </div>
        )}
      </div>

      {/* Live Hands-On Drag / Target Banner */}
      {activeDrag && (
        <div
          className={`pointer-events-none absolute top-4 right-5 z-20 rounded-md px-3.5 py-2 shadow-sm border max-w-xs ${
            activeDrag.readyDropLabel
              ? 'bg-emerald-50 dark:bg-emerald-950 border-emerald-400 dark:border-emerald-700 text-emerald-950 dark:text-emerald-100'
              : 'bg-sky-50 dark:bg-sky-950 border-sky-400 dark:border-sky-700 text-sky-950 dark:text-sky-100'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold">{activeDrag.label}</span>
            {activeDrag.volumeBadge && (
              <span className="text-[11px] font-mono font-semibold bg-white dark:bg-slate-900 border border-sky-300 dark:border-sky-700 text-sky-900 dark:text-sky-300 px-1.5 py-0.5 rounded tabular-nums">
                {activeDrag.volumeBadge}
              </span>
            )}
          </div>
          <div className="text-[11px] mt-0.5 font-medium">
            {activeDrag.readyDropLabel ?? activeDrag.instruction}
          </div>
        </div>
      )}

      {/* Interactive 3D apparatus hover tooltip when not dragging */}
      {!activeDrag && hoverInfo && (
        <div className="pointer-events-none absolute top-4 right-5 z-10 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md px-3 py-2 shadow-sm max-w-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-900 dark:text-white">{hoverInfo.label}</span>
            {hoverInfo.dragMode && (
              <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {hoverInfo.dragMode}
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">{hoverInfo.hint}</div>
        </div>
      )}

      {/* Bottom-center compact Camera Preset Dock (Solid surface, no backdrop-blur) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg p-1 shadow-sm">
        {meta.cameraPresets.map((preset, idx) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => handlePresetClick(idx)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activePreset === idx
                ? 'bg-sky-700 text-white'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {preset.label}
          </button>
        ))}
        <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1" aria-hidden="true" />
        <span className="px-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
          Drag Glassware / Pipette Bulb / Bottles · Drag Bench: Orbit
        </span>
      </div>
    </div>
  );
}
