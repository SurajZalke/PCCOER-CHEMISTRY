import {
  ArrowRight,
  Beaker,
  CheckCircle2,
  Clock,
  FlaskConical,
  GraduationCap,
  RotateCcw,
  X,
} from 'lucide-react';
import { getExperimentMeta } from '../data/experiments';
import type { SimulationState } from '../types/lab';
import type { LabShareLinkRecord } from '../types/portal';

interface LabCompleteOverlayProps {
  simState: SimulationState;
  practiceMode: boolean;
  assignedShare: LabShareLinkRecord | null;
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
  readingsCount: number;
  durationSec: number;
  onKeepExploring: () => void;
  onEndLab: () => void;
  onReset: () => void;
}

function formatDuration(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

export function LabCompleteOverlay({
  simState,
  practiceMode,
  assignedShare,
  saveStatus,
  readingsCount,
  durationSec,
  onKeepExploring,
  onEndLab,
  onReset,
}: LabCompleteOverlayProps) {
  const meta = getExperimentMeta(simState.experimentId);
  const rows = simState.observations[simState.experimentId] ?? [];

  const columns: string[] = [];
  rows.forEach((r) => {
    Object.keys(r.values).forEach((k) => {
      if (!columns.includes(k)) columns.push(k);
    });
  });

  const summary = [
    { label: 'Readings Captured', value: String(readingsCount), Icon: Beaker },
    { label: 'Observations Logged', value: String(rows.length), Icon: FlaskConical },
    { label: 'Time on Bench', value: formatDuration(durationSec), Icon: Clock },
    { label: 'Mode', value: practiceMode ? 'Practice' : 'Recorded', Icon: GraduationCap },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm animate-fade-in" />

      {/* Ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/3 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-500/20 blur-3xl"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Practical complete"
        className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto lab-scroll rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl animate-fade-in-up"
      >
        {/* Header */}
        <div className="relative overflow-hidden rounded-t-2xl border-b border-slate-200 dark:border-slate-800 bg-gradient-to-br from-emerald-50 to-sky-50 dark:from-emerald-950/40 dark:to-sky-950/30 px-6 py-6 text-center">
          <button
            type="button"
            onClick={onKeepExploring}
            aria-label="Close and keep exploring"
            className="absolute right-4 top-4 rounded-md p-1.5 text-slate-500 dark:text-slate-400 hover:bg-white/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg animate-lab-pulse">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h1 className="mt-4 text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Practical Data Captured
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            <span className="font-mono font-semibold">{meta.number}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            {meta.title}
          </p>
        </div>

        <div className="px-6 py-5 space-y-5">
          {/* Session status */}
          <div
            className={`flex items-start gap-2.5 rounded-lg border p-3 text-xs leading-relaxed ${
              practiceMode
                ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'
                : 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
            }`}
          >
            <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {practiceMode
                ? 'This was a practice session — your readings are not recorded against your ERP. Open your teacher’s shared lab link to file a real practical.'
                : `Recorded live to your ERP dossier${assignedShare ? ` for ${assignedShare.experimentNumber} — ${assignedShare.experimentTitle}` : ''}.${
                    saveStatus === 'saving' ? ' Final sync in progress…' : ''
                  }`}
            </span>
          </div>

          {/* Summary tiles */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {summary.map(({ label, value, Icon }) => (
              <div
                key={label}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3 space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {label}
                  </span>
                  <Icon className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
                </div>
                <div className="text-lg font-bold tabular-nums tracking-tight text-slate-900 dark:text-white">
                  {value}
                </div>
              </div>
            ))}
          </div>

          {/* Captured observations preview */}
          {rows.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-xs font-semibold text-slate-900 dark:text-white">
                Captured Observations
              </h2>
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 max-h-56 lab-scroll">
                <table className="w-full text-xs border-collapse">
                  <thead className="sticky top-0">
                    <tr className="bg-slate-100 dark:bg-slate-800">
                      <th className="px-3 py-2 text-left font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        #
                      </th>
                      {columns.map((c) => (
                        <th
                          key={c}
                          className="px-3 py-2 text-left font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                        >
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr
                        key={r.id}
                        className="odd:bg-white even:bg-slate-50/70 dark:odd:bg-slate-900 dark:even:bg-slate-800/40"
                      >
                        <td className="px-3 py-1.5 font-mono text-slate-400 dark:text-slate-500">
                          {String(i + 1).padStart(2, '0')}
                        </td>
                        {columns.map((c) => (
                          <td
                            key={c}
                            className="px-3 py-1.5 font-mono tabular-nums text-slate-800 dark:text-slate-200"
                          >
                            {r.values[c] ?? '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset &amp; Repeat
            </button>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={onKeepExploring}
                className="inline-flex items-center justify-center rounded-md px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Keep Exploring
              </button>
              <button
                type="button"
                onClick={onEndLab}
                className="inline-flex items-center justify-center gap-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 px-5 py-2 text-xs font-semibold text-white shadow-sm transition-colors cursor-pointer"
              >
                End Lab &amp; View Profile
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
