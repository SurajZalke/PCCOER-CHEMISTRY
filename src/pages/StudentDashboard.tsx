import {
  Activity,
  Beaker,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleDashed,
  Clock,
  FileText,
  FlaskConical,
  GraduationCap,
  IdCard,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import { useState } from 'react';
import { EXPERIMENTS } from '../data/experiments';
import { getManualExperimentPage, MANUAL_FRONT_MATTER } from '../data/manualPages';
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
  onOpenLab: (experimentId?: ExperimentId) => void;
  onOpenManual: (experimentId?: ExperimentId) => void;
}

type ExpStatus = 'not_started' | 'in_progress' | 'completed';
type StatusFilter = 'all' | ExpStatus;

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
    Icon: Clock,
  },
  not_started: {
    label: 'Not Started',
    className:
      'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400',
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
            <tr
              key={r.id}
              className="odd:bg-white even:bg-slate-50/70 dark:odd:bg-slate-900 dark:even:bg-slate-800/40"
            >
              <td className="px-3 py-2 font-mono text-slate-400 dark:text-slate-500">
                {String(i + 1).padStart(2, '0')}
              </td>
              {columns.map((c) => (
                <td key={c} className="px-3 py-2 font-mono tabular-nums text-slate-800 dark:text-slate-200">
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
  onOpenManual,
}: StudentDashboardProps) {
  const [expandedId, setExpandedId] = useState<ExperimentId | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const statsByExp = vault?.statsByExp ?? {};
  const observationsByExp = vault?.observationsByExp ?? {};
  const completedIds = new Set(vault?.completedExperimentIds ?? []);
  const lockedExpId = !practiceMode && assignedShare?.active ? assignedShare.experimentId : null;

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

  const enrichedExperiments = EXPERIMENTS.map((exp) => {
    const statsForExp = statsByExp[exp.id];
    const rows = observationsByExp[exp.id] ?? [];
    const isCompleted = completedIds.has(exp.id);
    const status: ExpStatus =
      statsForExp?.status ?? (isCompleted ? 'completed' : rows.length > 0 ? 'in_progress' : 'not_started');
    return { exp, statsForExp, rows, status };
  });

  const startedCount = enrichedExperiments.filter((e) => e.status !== 'not_started').length;
  const completedCount = enrichedExperiments.filter((e) => e.status === 'completed').length;
  const inProgressCount = enrichedExperiments.filter((e) => e.status === 'in_progress').length;
  const notStartedCount = enrichedExperiments.filter((e) => e.status === 'not_started').length;

  const filteredExperiments =
    statusFilter === 'all'
      ? enrichedExperiments
      : enrichedExperiments.filter((entry) => entry.status === statusFilter);

  const lastSyncText = vault?.updatedAtMs
    ? new Date(vault.updatedAtMs).toLocaleString()
    : 'No recorded activity yet';

  const stats: Array<{ label: string; value: string; Icon: typeof Activity }> = [
    { label: 'Experiments Completed', value: `${completedCount} / ${EXPERIMENTS.length}`, Icon: FlaskConical },
    { label: 'Readings Recorded', value: String(totalReadings), Icon: Beaker },
    { label: 'Bench (3D) Actions', value: String(totalHandsOn), Icon: Activity },
    { label: 'Console Actions', value: String(totalConsole), Icon: GraduationCap },
  ];

  const identityMetadata = [
    session.section ? `Division ${session.section}` : null,
    session.department ? `Dept. ${session.department}` : null,
    session.batchYear ? `Batch 20${session.batchYear}` : null,
    session.rollNo ? `Roll ${session.rollNo}` : null,
  ].filter(Boolean) as string[];

  return (
    <main className="flex-1 min-h-0 overflow-y-auto lab-scroll bg-slate-50 dark:bg-slate-950">
      <div className="mx-auto w-full max-w-6xl px-5 py-6 space-y-7 animate-fade-in-up">
        {/* Section 01: Student Identity & Active Practical Session */}
        <section className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
              01 · Student Identity &amp; Active Practical Session
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenManual(lockedExpId ?? undefined)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold px-3 py-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
                <span>Open Lab Manual</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenLab(lockedExpId ?? undefined)}
                className="inline-flex items-center gap-1.5 rounded-md bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold px-3.5 py-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FlaskConical className="w-3.5 h-3.5" />
                <span>Open 3D Lab Bench</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-sky-700 text-white text-base font-bold tracking-tight">
                {initials(session.displayName || session.erp || 'Student')}
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate">
                    {session.displayName || 'Student'}
                  </h1>
                  <div className="mt-0.5 flex items-center gap-1.5 text-xs font-mono font-semibold text-sky-800 dark:text-sky-300">
                    <IdCard className="w-3.5 h-3.5 shrink-0" />
                    <span>{session.erp}</span>
                  </div>
                </div>
                {identityMetadata.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono text-slate-600 dark:text-slate-300 pt-1 border-t border-slate-100 dark:border-slate-800">
                    <CalendarDays className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{identityMetadata.join(' · ')}</span>
                  </div>
                )}
              </div>
            </div>

            <div
              className={`rounded-xl border p-5 space-y-2 ${
                practiceMode
                  ? 'border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30'
                  : 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30'
              }`}
            >
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Lab Session Mode
              </div>
              {practiceMode ? (
                <>
                  <div className="text-sm font-bold text-amber-900 dark:text-amber-200">Practice Mode</div>
                  <p className="text-xs text-amber-800 dark:text-amber-200/90 leading-relaxed">
                    Direct login sessions are ungraded practice. Open your faculty shared practical link to submit official readings.
                  </p>
                </>
              ) : (
                <>
                  <div className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                    Live Lab · Recording Active
                  </div>
                  <p className="text-xs text-emerald-800 dark:text-emerald-200/90 leading-relaxed">
                    {assignedShare
                      ? `${assignedShare.experimentNumber} — ${assignedShare.experimentTitle}`
                      : 'Your readings and actions are synced to your ERP record.'}
                  </p>
                </>
              )}
              <div className="pt-1 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                Last synced: {lastSyncText}
              </div>
            </div>
          </div>

          {session.usingDefaultPassword && (
            <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                You are currently signing in with your initial faculty-assigned password. Contact your course instructor if you need a custom password set.
              </span>
            </div>
          )}
        </section>

        {/* Section 02: Quantitative Performance Summary */}
        <section className="space-y-2.5">
          <h2 className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
            02 · Quantitative Performance Summary
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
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
          </div>
        </section>

        {/* Section 03: Experiment Progress & Observation Records */}
        <section className="space-y-2.5">
          <h2 className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
            03 · Experiment Progress &amp; Observation Records
          </h2>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">Laboratory Practicals</div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                  {startedCount} of {EXPERIMENTS.length} started
                  {totalDurationSec > 0 ? ` · ${Math.round(totalDurationSec / 60)} min on bench` : ''}
                </p>
              </div>

              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-md">
                {(
                  [
                    { id: 'all', label: `All (${EXPERIMENTS.length})` },
                    { id: 'completed', label: `Completed (${completedCount})` },
                    { id: 'in_progress', label: `In Progress (${inProgressCount})` },
                    { id: 'not_started', label: `Not Started (${notStartedCount})` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                      statusFilter === f.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredExperiments.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                No experiments match this filter.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredExperiments.map(({ exp, statsForExp, rows, status }) => {
                  const meta = STATUS_META[status];
                  const StatusIcon = meta.Icon;
                  const expanded = expandedId === exp.id;
                  const manualPage = getManualExperimentPage(exp.id);
                  const isLockedOut = Boolean(lockedExpId && lockedExpId !== exp.id);

                  return (
                    <li key={exp.id}>
                      <div className="px-5 py-3.5 flex flex-wrap items-center gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] font-semibold text-sky-700 dark:text-sky-400 shrink-0">
                              {exp.number}
                            </span>
                            <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {exp.shortTitle}
                            </span>
                            <span className="hidden sm:inline text-[11px] font-mono text-slate-400 dark:text-slate-500">
                              · {manualPage.pageLabel}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                            <span>
                              {rows.length} reading{rows.length === 1 ? '' : 's'}
                            </span>
                            {statsForExp ? (
                              <>
                                <span>{Number(statsForExp.handsOn ?? 0)} bench</span>
                                <span>{Number(statsForExp.console ?? 0)} console</span>
                                <span>{Math.round(Number(statsForExp.durationSec ?? 0) / 60)} min</span>
                              </>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${meta.className}`}
                          >
                            <StatusIcon className="w-3 h-3" />
                            <span>{meta.label}</span>
                          </span>

                          <button
                            type="button"
                            onClick={() => onOpenManual(exp.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                          >
                            <BookOpen className="w-3 h-3" />
                            <span>Manual</span>
                          </button>

                          <button
                            type="button"
                            disabled={isLockedOut}
                            title={
                              isLockedOut
                                ? `Locked to assigned link (${assignedShare?.experimentNumber})`
                                : `Launch ${exp.number} on 3D Bench`
                            }
                            onClick={() => onOpenLab(exp.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-sky-700 hover:bg-sky-800 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-xs font-semibold transition-colors enabled:cursor-pointer disabled:cursor-not-allowed"
                          >
                            {isLockedOut ? <Lock className="w-3 h-3" /> : <FlaskConical className="w-3 h-3" />}
                            <span>3D Lab</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setExpandedId(expanded ? null : exp.id)}
                            disabled={rows.length === 0}
                            aria-label={expanded ? 'Hide observations' : 'Show observations'}
                            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                          >
                            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                          </button>
                        </div>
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
            )}
          </div>
        </section>

        {/* Section 04: Official 2026-27 Lab Manual Index */}
        <section className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
              04 · Official {MANUAL_FRONT_MATTER.academicYear} Lab Manual Directory
            </h2>
            <button
              type="button"
              onClick={() => onOpenManual()}
              className="text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
            >
              Browse Full Manual &amp; Front Matter →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {EXPERIMENTS.map((exp) => {
              const page = getManualExperimentPage(exp.id);
              return (
                <button
                  key={exp.id}
                  type="button"
                  onClick={() => onOpenManual(exp.id)}
                  className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-sky-400 dark:hover:border-sky-600 p-3.5 space-y-1.5 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between text-[11px] font-mono text-sky-700 dark:text-sky-400 font-semibold">
                    <span>{exp.number}</span>
                    <FileText className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                    {exp.shortTitle}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    {page.pageLabel}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <p className="pb-2 text-center text-[11px] font-mono text-slate-400 dark:text-slate-500">
          {MANUAL_FRONT_MATTER.institute} · {MANUAL_FRONT_MATTER.department} · ERP-Verified Practical Assessment
        </p>
      </div>
    </main>
  );
}
