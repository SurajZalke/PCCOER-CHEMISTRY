import {
  Activity,
  Beaker,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleDashed,
  FlaskConical,
  GraduationCap,
  IdCard,
  Loader,
  ShieldAlert,
} from 'lucide-react';
import { useState } from 'react';
import { EXPERIMENTS } from '../data/experiments';
import type { ExperimentId } from '../types/lab';
import type {
  AuthSession,
  LabShareLinkRecord,
  StudentSessionVaultRecord,
} from '../types/portal';

interface StudentDashboardProps {
  session: AuthSession;
  vault: StudentSessionVaultRecord | null;
  practiceMode: boolean;
  assignedShare: LabShareLinkRecord | null;
  onOpenLab: () => void;
}

type ExpStatus = 'not_started' | 'in_progress' | 'completed';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const STATUS_META: Record<ExpStatus, { label: string; className: string; Icon: typeof CheckCircle2 }> = {
  completed: {
    label: 'Completed',
    className:
      'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300',
    Icon: CheckCircle2,
  },
  in_progress: {
    label: 'In Progress',
    className:
      'border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300',
    Icon: Loader,
  },
  not_started: {
    label: 'Not Started',
    className:
      'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400',
    Icon: CircleDashed,
  },
};

function ObservationTable({
  rows,
}: {
  rows: Array<{ id: string; values: Record<string, string | number> }>;
}) {
  const columns: string[] = [];
  rows.forEach((r) => {
    Object.keys(r.values).forEach((k) => {
      if (!columns.includes(k)) columns.push(k);
    });
  });

  return (
    <div className="overflow-x-auto rounded-md border border-slate-200 dark:border-slate-800">
      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="bg-slate-50 dark:bg-slate-800/60">
            <th className="px-3 py-2 text-left font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              #
            </th>
            {columns.map((c) => (
              <th
                key={c}
                className="px-3 py-2 text-left font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800"
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id} className="odd:bg-white even:bg-slate-50/70 dark:odd:bg-slate-900 dark:even:bg-slate-800/40">
              <td className="px-3 py-2 font-mono text-slate-400 dark:text-slate-500">
                {String(i + 1).padStart(2, '0')}
              </td>
              {columns.map((c) => (
                <td
                  key={c}
                  className="px-3 py-2 font-mono tabular-nums text-slate-800 dark:text-slate-200"
                >
                  {r.values[c] ?? '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function StudentDashboard({
  session,
  vault,
  practiceMode,
  assignedShare,
  onOpenLab,
}: StudentDashboardProps) {
  const [expandedId, setExpandedId] = useState<ExperimentId | null>(null);

  const statsByExp = vault?.statsByExp ?? {};
  const observationsByExp = vault?.observationsByExp ?? {};
  const completedIds = new Set(vault?.completedExperimentIds ?? []);

  let totalReadings = 0;
  let totalHandsOn = 0;
  let totalConsole = 0;
  let totalDurationSec = 0;
  Object.values(statsByExp).forEach((st) => {
    totalReadings += Number(st.readings ?? 0);
    totalHandsOn += Number(st.handsOn ?? 0);
    totalConsole += Number(st.console ?? 0);
    totalDurationSec += Number(st.durationSec ?? 0);
  });

  const startedExperiments = EXPERIMENTS.filter((exp) => {
    const obs = observationsByExp[exp.id] ?? [];
    return completedIds.has(exp.id) || obs.length > 0 || Boolean(statsByExp[exp.id]);
  }).length;

  const lastSyncText = vault?.updatedAtMs
    ? new Date(vault.updatedAtMs).toLocaleString()
    : 'No recorded activity yet';

  const stats: Array<{ label: string; value: string; Icon: typeof Activity }> = [
    { label: 'Experiments Completed', value: `${completedIds.size} / ${EXPERIMENTS.length}`, Icon: FlaskConical },
    { label: 'Readings Recorded', value: String(totalReadings), Icon: Beaker },
    { label: 'Bench (3D) Actions', value: String(totalHandsOn), Icon: Activity },
    { label: 'Console Actions', value: String(totalConsole), Icon: GraduationCap },
  ];

  return (
    <main className="flex-1 min-h-0 overflow-y-auto lab-scroll">
      <div className="mx-auto w-full max-w-5xl px-5 py-6 space-y-6 animate-fade-in-up">
        {/* Identity + Lab Session Status */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="md:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-sky-700 text-white text-lg font-bold tracking-tight">
              {initials(session.displayName || session.erp || 'Student')}
            </div>
            <div className="min-w-0 space-y-2">
              <div>
                <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate">
                  {session.displayName || 'Student'}
                </h1>
                <div className="mt-0.5 flex items-center gap-1.5 text-xs font-mono font-semibold text-sky-800 dark:text-sky-300">
                  <IdCard className="w-3.5 h-3.5" />
                  <span>{session.erp}</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px] font-medium">
                {session.section && (
                  <span className="rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-0.5 text-slate-700 dark:text-slate-300">
                    Division {session.section}
                  </span>
                )}
                {session.department && (
                  <span className="rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-0.5 text-slate-700 dark:text-slate-300">
                    {session.department}
                  </span>
                )}
                {session.batchYear && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-0.5 text-slate-700 dark:text-slate-300">
                    <CalendarDays className="w-3 h-3" />
                    Batch {session.batchYear}
                  </span>
                )}
                {session.rollNo && (
                  <span className="rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-0.5 text-slate-700 dark:text-slate-300">
                    Roll {session.rollNo}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div
            className={`rounded-xl border p-5 space-y-2 ${
              practiceMode
                ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40'
                : 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40'
            }`}
          >
            <div className="text-[11px] font-mono uppercase tracking-widest text-slate-500 dark:text-slate-400">
              Lab Session
            </div>
            {practiceMode ? (
              <>
                <div className="text-sm font-bold text-amber-800 dark:text-amber-200">Practice Mode</div>
                <p className="text-xs text-amber-800/90 dark:text-amber-200/90 leading-relaxed">
                  This session is not recorded. Open your teacher&apos;s shared lab link to submit a real practical.
                </p>
              </>
            ) : (
              <>
                <div className="text-sm font-bold text-emerald-800 dark:text-emerald-200">Live Lab · Recording</div>
                <p className="text-xs text-emerald-800/90 dark:text-emerald-200/90 leading-relaxed">
                  {assignedShare
                    ? `${assignedShare.experimentNumber} — ${assignedShare.experimentTitle}`
                    : 'Your readings are being recorded.'}
                </p>
              </>
            )}
            <div className="pt-1 text-[11px] font-mono text-slate-500 dark:text-slate-400">
              Last synced: {lastSyncText}
            </div>
          </div>
        </section>

        {session.usingDefaultPassword && (
          <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              You are still using the default ERP password. Ask your faculty to update it for secure access.
            </span>
          </div>
        )}

        {/* Stat tiles */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map(({ label, value, Icon }) => (
            <div
              key={label}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {label}
                </span>
                <Icon className="w-4 h-4 text-sky-700 dark:text-sky-400" />
              </div>
              <div className="text-2xl font-bold tabular-nums tracking-tight text-slate-900 dark:text-white">
                {value}
              </div>
            </div>
          ))}
        </section>

        {/* Progress by experiment */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">My Practical Progress</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {startedExperiments} of {EXPERIMENTS.length} practicals started
                {totalDurationSec > 0 ? ` · ${Math.round(totalDurationSec / 60)} min on bench` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenLab}
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold px-3 py-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Open Lab Bench</span>
            </button>
          </div>

          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {EXPERIMENTS.map((exp) => {
              const statsForExp = statsByExp[exp.id];
              const rows = observationsByExp[exp.id] ?? [];
              const isCompleted = completedIds.has(exp.id);
              const status: ExpStatus =
                statsForExp?.status ?? (isCompleted ? 'completed' : rows.length > 0 ? 'in_progress' : 'not_started');
              const meta = STATUS_META[status];
              const StatusIcon = meta.Icon;
              const expanded = expandedId === exp.id;

              return (
                <li key={exp.id}>
                  <div className="px-5 py-3.5 flex items-center gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {exp.number}
                        </span>
                        <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {exp.shortTitle}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        <span>{rows.length} reading{rows.length === 1 ? '' : 's'}</span>
                        {statsForExp ? (
                          <>
                            <span>{Number(statsForExp.handsOn ?? 0)} bench</span>
                            <span>{Number(statsForExp.console ?? 0)} console</span>
                            <span>{Math.round(Number(statsForExp.durationSec ?? 0) / 60)} min</span>
                          </>
                        ) : null}
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap shrink-0 ${meta.className}`}
                    >
                      <StatusIcon className={`w-3 h-3 ${status === 'in_progress' ? 'animate-spin' : ''}`} />
                      {meta.label}
                    </span>

                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : exp.id)}
                      disabled={rows.length === 0}
                      aria-label={expanded ? 'Hide observations' : 'Show observations'}
                      className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors shrink-0"
                    >
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                    </button>
                  </div>

                  {expanded && rows.length > 0 && (
                    <div className="px-5 pb-4 animate-fade-in-up">
                      <ObservationTable rows={rows} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <p className="pb-2 text-center text-[11px] font-mono text-slate-400 dark:text-slate-500">
          PCCOER Applied Sciences &amp; Humanities · ERP-Verified Practical Assessment
        </p>
      </div>
    </main>
  );
}
