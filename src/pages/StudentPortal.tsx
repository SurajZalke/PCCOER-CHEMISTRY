import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  User,
  BookOpen,
  BarChart3,
  FlaskConical,
  LogOut,
  ChevronRight,
} from 'lucide-react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { InstrumentConsole } from '../components/InstrumentConsole';
import { LabViewport } from '../components/LabViewport';
import { TopBar } from '../components/TopBar';
import { EXPERIMENTS } from '../data/experiments';
import type { StudentProfile } from '../hooks/useAuth';
import type { AuthSession, ThemeMode } from '../types/portal';
import type {
  ConsoleTab,
  ExperimentId,
  LabAction,
  SimulationState,
} from '../types/lab';

// ---------------------------------------------------------------------------
// Firestore activity record shape
// ---------------------------------------------------------------------------
interface ActivityRecord {
  id: string;
  erpNumber: string;
  experimentId: string;
  action: 'recorded_observation' | 'reset_experiment' | 'switched_experiment' | 'auto_populate';
  details: Record<string, unknown>;
  timestamp: { toDate: () => Date } | null;
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------
export interface StudentPortalProps {
  studentProfile: StudentProfile | null;
  onLogout: () => Promise<void>;
  simState: SimulationState;
  activeTab: ConsoleTab;
  consoleOpen: boolean;
  onSelectExperiment: (id: ExperimentId) => void;
  onSelectTab: (tab: ConsoleTab) => void;
  onToggleConsole: () => void;
  onReset: () => void;
  onLabAction: (action: LabAction) => void;
  onRecordObservation: () => void;
  onAutoPopulateDemo: () => void;
  onSimStateUpdate: React.Dispatch<React.SetStateAction<SimulationState>>;
}

type PortalTab = 'profile' | 'readings' | 'progress' | 'lab';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function formatTimestamp(ts: ActivityRecord['timestamp']): string {
  if (!ts) return '—';
  try {
    return ts.toDate().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

function formatFirestoreTs(ts: unknown): string {
  if (!ts) return '—';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts) {
    try {
      return (ts as { toDate: () => Date }).toDate().toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '—';
    }
  }
  return '—';
}

function initials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0] ?? '')
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function actionBadgeColor(action: string): string {
  switch (action) {
    case 'recorded_observation': return 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30';
    case 'reset_experiment': return 'bg-red-500/20 text-red-300 border border-red-500/30';
    case 'switched_experiment': return 'bg-amber-500/20 text-amber-300 border border-amber-500/30';
    case 'auto_populate': return 'bg-purple-500/20 text-purple-300 border border-purple-500/30';
    default: return 'bg-slate-500/20 text-slate-300';
  }
}

function actionLabel(action: string): string {
  switch (action) {
    case 'recorded_observation': return 'Observation';
    case 'reset_experiment': return 'Reset';
    case 'switched_experiment': return 'Switched';
    case 'auto_populate': return 'Auto-fill';
    default: return action;
  }
}

function obsProgressColor(count: number): string {
  if (count === 0) return 'bg-red-500';
  if (count === 1) return 'bg-orange-500';
  if (count <= 3) return 'bg-yellow-400';
  return 'bg-green-500';
}

function obsStatusBadge(count: number): { label: string; cls: string } {
  if (count === 0) return { label: 'Not Started', cls: 'bg-slate-600 text-slate-300' };
  if (count >= 2) return { label: 'Completed', cls: 'bg-green-500/20 text-green-300 border border-green-500/40' };
  return { label: 'In Progress', cls: 'bg-amber-500/20 text-amber-300 border border-amber-500/40' };
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

// --- Profile Tab ---
function ProfileTab({
  profile,
  activity,
  sectionCount,
}: {
  profile: StudentProfile | null;
  activity: ActivityRecord[];
  sectionCount: number;
}) {
  if (!profile) return <div className="text-slate-400 p-8">Profile not loaded.</div>;

  const uniqueExperiments = new Set(activity.map((a) => a.experimentId)).size;
  const totalObservations = activity.filter((a) => a.action === 'recorded_observation').length;
  const totalSessions = activity.filter((a) => a.action === 'switched_experiment').length;

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      {/* Avatar + name */}
      <div className="flex items-center gap-5">
        <div
          className="w-20 h-20 rounded-full flex items-center justify-center text-2xl font-bold text-[#0a1628] flex-shrink-0"
          style={{ background: 'linear-gradient(135deg, #00d4ff 0%, #0099bb 100%)' }}
        >
          {initials(profile.name)}
        </div>
        <div>
          <h2 className="text-2xl font-bold text-white">{profile.name}</h2>
          <p className="text-[#00d4ff] text-sm font-mono">{profile.erpNumber}</p>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-[#ffd700]/20 text-[#ffd700] border border-[#ffd700]/30">
              Section {profile.section}
            </span>
            <span className="px-2 py-0.5 rounded text-xs bg-slate-700 text-slate-300">
              Roll No. {profile.rollNumber}
            </span>
            <span className="px-2 py-0.5 rounded text-xs bg-slate-700 text-slate-300">
              {profile.year}
            </span>
          </div>
        </div>
      </div>

      {/* Info rows */}
      <div className="bg-[#060f1e] rounded-xl border border-slate-700/50 divide-y divide-slate-700/40">
        <InfoRow label="Email" value={profile.email} />
        <InfoRow label="Section" value={profile.section} />
        <InfoRow label="Roll Number" value={profile.rollNumber} />
        <InfoRow label="Year" value={profile.year} />
        <InfoRow label="Member Since" value={formatFirestoreTs(profile.createdAt)} />
        <InfoRow label="Last Login" value={formatFirestoreTs(profile.lastLogin)} />
        {sectionCount > 0 && (
          <InfoRow label="Section Strength" value={`${sectionCount} students`} />
        )}
      </div>

      {/* Default password reminder */}
      <div className="rounded-xl border border-[#ffd700]/40 bg-[#ffd700]/5 p-4">
        <p className="text-[#ffd700] text-sm font-semibold mb-1">⚠ Default Password Reminder</p>
        <p className="text-slate-300 text-sm">
          Your default password is your ERP number:{' '}
          <span className="font-mono text-white bg-slate-700 px-1.5 py-0.5 rounded">
            {profile.erpNumber}
          </span>
          . Ask your teacher to update it in Firebase if needed.
        </p>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="Experiments Started" value={uniqueExperiments} />
        <StatCard label="Total Observations" value={totalObservations} />
        <StatCard label="Total Sessions" value={totalSessions} />
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between px-4 py-2.5">
      <span className="text-slate-400 text-sm">{label}</span>
      <span className="text-white text-sm font-medium">{value}</span>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-[#060f1e] rounded-xl border border-slate-700/50 p-4 text-center">
      <div className="text-3xl font-bold text-[#00d4ff]">{value}</div>
      <div className="text-slate-400 text-xs mt-1 leading-tight">{label}</div>
    </div>
  );
}

// --- Readings Tab ---
function ReadingsTab({
  activity,
  onGoToLab,
}: {
  activity: ActivityRecord[];
  onGoToLab: (expId: ExperimentId) => void;
}) {
  const [selectedExp, setSelectedExp] = useState<ExperimentId>(EXPERIMENTS[0].id);

  const expMeta = EXPERIMENTS.find((e) => e.id === selectedExp)!;
  const expActivity = activity.filter((a) => a.experimentId === selectedExp);
  const observations = expActivity.filter((a) => a.action === 'recorded_observation');

  // Build table columns from observation details keys
  const allKeys = observations.length > 0
    ? Object.keys(observations[0].details)
    : [];

  return (
    <div className="p-6 space-y-5">
      {/* Experiment sub-tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-slate-600">
        {EXPERIMENTS.map((exp) => {
          const obsCount = activity.filter(
            (a) => a.experimentId === exp.id && a.action === 'recorded_observation',
          ).length;
          return (
            <button
              key={exp.id}
              onClick={() => setSelectedExp(exp.id)}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                selectedExp === exp.id
                  ? 'bg-[#00d4ff] text-[#0a1628]'
                  : 'bg-slate-700/50 text-slate-300 hover:bg-slate-600/60'
              }`}
            >
              {exp.number.replace('Exp. ', 'E')}
              {obsCount > 0 && (
                <span
                  className={`ml-1.5 px-1 rounded-full text-[10px] font-bold ${
                    selectedExp === exp.id ? 'bg-[#0a1628]/30' : 'bg-[#00d4ff]/20 text-[#00d4ff]'
                  }`}
                >
                  {obsCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Experiment header */}
      <div className="bg-[#060f1e] rounded-xl border border-slate-700/50 p-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[#00d4ff] text-xs font-semibold uppercase tracking-wider mb-1">
              {expMeta.number}
            </div>
            <h3 className="text-white font-bold text-lg leading-snug">{expMeta.title}</h3>
            <p className="text-slate-400 text-sm mt-1">{expMeta.aim}</p>
          </div>
          <button
            onClick={() => onGoToLab(selectedExp)}
            className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00d4ff]/10 text-[#00d4ff] text-sm font-medium border border-[#00d4ff]/30 hover:bg-[#00d4ff]/20 transition-colors"
          >
            Go to Lab
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Observation table */}
      <div>
        <h4 className="text-slate-300 text-sm font-semibold mb-2">
          Recorded Observations ({observations.length})
        </h4>
        {observations.length === 0 ? (
          <div className="bg-[#060f1e] rounded-xl border border-slate-700/50 p-6 text-center text-slate-500 text-sm">
            No readings recorded yet for this experiment.
          </div>
        ) : (
          <div className="bg-[#060f1e] rounded-xl border border-slate-700/50 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-700/50">
                  <th className="px-4 py-2.5 text-left text-slate-400 font-medium text-xs uppercase">#</th>
                  {allKeys.map((k) => (
                    <th key={k} className="px-4 py-2.5 text-left text-slate-400 font-medium text-xs uppercase capitalize">
                      {k}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {observations.map((obs, idx) => (
                  <tr key={obs.id} className="border-b border-slate-700/30 last:border-0 hover:bg-slate-700/10">
                    <td className="px-4 py-2.5 text-slate-500 text-xs">{idx + 1}</td>
                    {allKeys.map((k) => (
                      <td key={k} className="px-4 py-2.5 text-white font-mono text-xs">
                        {String(obs.details[k] ?? '—')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Activity log */}
      <div>
        <h4 className="text-slate-300 text-sm font-semibold mb-2">
          Activity Log for {expMeta.shortTitle}
        </h4>
        {expActivity.length === 0 ? (
          <div className="bg-[#060f1e] rounded-xl border border-slate-700/50 p-4 text-center text-slate-500 text-sm">
            No activity recorded for this experiment.
          </div>
        ) : (
          <div className="bg-[#060f1e] rounded-xl border border-slate-700/50 divide-y divide-slate-700/30">
            {expActivity.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between px-4 py-2.5 gap-4">
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${actionBadgeColor(entry.action)}`}>
                  {actionLabel(entry.action)}
                </span>
                <span className="text-slate-500 text-xs flex-1 text-right">
                  {formatTimestamp(entry.timestamp)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// --- Progress Tab ---
function ProgressTab({
  activity,
  sectionCount,
  section,
}: {
  activity: ActivityRecord[];
  sectionCount: number;
  section: string;
}) {
  const experimentsStarted = new Set(activity.map((a) => a.experimentId)).size;
  const experimentsCompleted = EXPERIMENTS.filter((exp) => {
    const obs = activity.filter(
      (a) => a.experimentId === exp.id && a.action === 'recorded_observation',
    ).length;
    return obs >= 2;
  }).length;
  const totalObs = activity.filter((a) => a.action === 'recorded_observation').length;

  return (
    <div className="p-6 space-y-6">
      {/* Summary bar */}
      <div className="grid grid-cols-3 gap-3">
        <SummaryCard label="Started" value={`${experimentsStarted}/10`} color="text-[#00d4ff]" />
        <SummaryCard label="Completed" value={`${experimentsCompleted}/10`} color="text-green-400" />
        <SummaryCard label="Observations" value={totalObs} color="text-[#ffd700]" />
      </div>

      {/* Section info */}
      {sectionCount > 0 && (
        <div className="bg-[#060f1e] rounded-xl border border-slate-700/50 p-4">
          <p className="text-slate-300 text-sm">
            You are in{' '}
            <span className="text-[#ffd700] font-semibold">Section {section}</span>{' '}
            with{' '}
            <span className="text-white font-semibold">{sectionCount}</span>{' '}
            students.
          </p>
        </div>
      )}

      {/* Progress grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {EXPERIMENTS.map((exp) => {
          const expActivity = activity.filter((a) => a.experimentId === exp.id);
          const obsCount = expActivity.filter((a) => a.action === 'recorded_observation').length;
          const lastActivity = expActivity.reduce<ActivityRecord | null>((latest, cur) => {
            if (!latest) return cur;
            if (!cur.timestamp) return latest;
            if (!latest.timestamp) return cur;
            return cur.timestamp.toDate() > latest.timestamp.toDate() ? cur : latest;
          }, null);
          const pct = Math.min(100, (obsCount / 5) * 100);
          const { label: statusLabel, cls: statusCls } = obsStatusBadge(obsCount);

          return (
            <div
              key={exp.id}
              className="bg-[#060f1e] rounded-xl border border-slate-700/50 p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[#00d4ff] text-xs font-semibold">{exp.number}</div>
                  <div className="text-white text-sm font-medium leading-snug">{exp.shortTitle}</div>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${statusCls}`}>
                  {statusLabel}
                </span>
              </div>

              {/* Progress bar */}
              <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${obsProgressColor(obsCount)}`}
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  {obsCount} observation{obsCount !== 1 ? 's' : ''}
                </span>
                {lastActivity && (
                  <span>{formatTimestamp(lastActivity.timestamp)}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  color,
}: {
  label: string;
  value: string | number;
  color: string;
}) {
  return (
    <div className="bg-[#060f1e] rounded-xl border border-slate-700/50 p-4 text-center">
      <div className={`text-2xl font-bold ${color}`}>{value}</div>
      <div className="text-slate-400 text-xs mt-1">{label}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main StudentPortal component
// ---------------------------------------------------------------------------
export function StudentPortal({
  studentProfile,
  onLogout,
  simState,
  activeTab,
  consoleOpen,
  onSelectExperiment,
  onSelectTab,
  onToggleConsole,
  onReset,
  onLabAction,
  onRecordObservation,
  onAutoPopulateDemo,
  onSimStateUpdate,
}: StudentPortalProps) {
  const [portalTab, setPortalTab] = useState<PortalTab>('profile');
  const [activity, setActivity] = useState<ActivityRecord[]>([]);
  const [sectionCount, setSectionCount] = useState(0);

  // Live Firestore activity subscription
  useEffect(() => {
    if (!studentProfile?.erpNumber) return;
    const q = query(
      collection(db, 'studentActivity'),
      where('erpNumber', '==', studentProfile.erpNumber),
    );
    const unsub = onSnapshot(q, (snap) => {
      const records: ActivityRecord[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ActivityRecord, 'id'>),
      }));
      // Sort by timestamp descending
      records.sort((a, b) => {
        const ta = a.timestamp?.toDate().getTime() ?? 0;
        const tb = b.timestamp?.toDate().getTime() ?? 0;
        return tb - ta;
      });
      setActivity(records);
    });
    return unsub;
  }, [studentProfile?.erpNumber]);

  // Live section student count
  useEffect(() => {
    if (!studentProfile?.section) return;
    const q = query(
      collection(db, 'students'),
      where('section', '==', studentProfile.section),
    );
    const unsub = onSnapshot(q, (snap) => {
      setSectionCount(snap.size);
    });
    return unsub;
  }, [studentProfile?.section]);

  function goToLabWithExperiment(expId: ExperimentId) {
    onSelectExperiment(expId);
    setPortalTab('lab');
  }

  const navItems: { id: PortalTab; label: string; icon: React.ReactNode }[] = [
    { id: 'profile', label: 'My Profile', icon: <User className="w-4 h-4" /> },
    { id: 'readings', label: 'My Readings', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'progress', label: 'My Progress', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'lab', label: 'Lab', icon: <FlaskConical className="w-4 h-4" /> },
  ];

  const labIsActive = portalTab === 'lab';

  return (
    <div className="h-screen w-screen flex overflow-hidden bg-[#0a1628] text-white">
      {/* ---- Sidebar (desktop) ---- */}
      <aside className="hidden lg:flex flex-col w-[220px] flex-shrink-0 bg-[#060f1e] border-r border-slate-700/50">
        {/* Logo */}
        <div className="px-5 py-5 border-b border-slate-700/50">
          <div className="text-[#00d4ff] font-bold text-sm leading-tight">PCCOER</div>
          <div className="text-slate-400 text-xs">Chemistry Lab</div>
        </div>

        {/* Student badge */}
        {studentProfile && (
          <div className="px-4 py-3 border-b border-slate-700/50">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold text-[#0a1628] mb-2"
              style={{ background: 'linear-gradient(135deg, #00d4ff 0%, #0099bb 100%)' }}
            >
              {initials(studentProfile.name)}
            </div>
            <div className="text-white text-xs font-semibold truncate">{studentProfile.name}</div>
            <div className="text-slate-500 text-xs font-mono">{studentProfile.erpNumber}</div>
          </div>
        )}

        {/* Nav items */}
        <nav className="flex-1 py-3 space-y-0.5 px-2">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setPortalTab(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all text-left ${
                portalTab === item.id
                  ? item.id === 'lab'
                    ? 'bg-[#00d4ff]/15 text-[#00d4ff] shadow-[0_0_12px_rgba(0,212,255,0.15)]'
                    : 'bg-[#00d4ff]/15 text-[#00d4ff]'
                  : 'text-slate-400 hover:bg-slate-700/40 hover:text-white'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>

        {/* Logout */}
        <div className="p-3 border-t border-slate-700/50">
          <button
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-400 hover:bg-red-500/10 hover:text-red-400 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Log Out
          </button>
        </div>
      </aside>

      {/* ---- Main content area ---- */}
      <div className={`flex-1 flex flex-col min-w-0 ${labIsActive ? 'overflow-hidden' : 'overflow-hidden'}`}>
        {/* Mobile header */}
        <div className="lg:hidden flex items-center justify-between px-4 py-3 bg-[#060f1e] border-b border-slate-700/50">
          <div>
            <div className="text-[#00d4ff] font-bold text-sm">PCCOER Chemistry Lab</div>
            {studentProfile && (
              <div className="text-slate-400 text-xs">{studentProfile.name}</div>
            )}
          </div>
          <button
            onClick={onLogout}
            className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className={`flex-1 min-h-0 ${labIsActive ? 'overflow-hidden flex flex-col' : 'overflow-y-auto'}`}>
          <AnimatePresence mode="wait">
            {portalTab === 'profile' && (
              <motion.div
                key="profile"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="min-h-full pb-24 lg:pb-0"
              >
                <ProfileTab
                  profile={studentProfile}
                  activity={activity}
                  sectionCount={sectionCount}
                />
              </motion.div>
            )}

            {portalTab === 'readings' && (
              <motion.div
                key="readings"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="min-h-full pb-24 lg:pb-0"
              >
                <ReadingsTab activity={activity} onGoToLab={goToLabWithExperiment} />
              </motion.div>
            )}

            {portalTab === 'progress' && (
              <motion.div
                key="progress"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="min-h-full pb-24 lg:pb-0"
              >
                <ProgressTab
                  activity={activity}
                  sectionCount={sectionCount}
                  section={studentProfile?.section ?? ''}
                />
              </motion.div>
            )}

            {portalTab === 'lab' && (
              <motion.div
                key="lab"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="flex-1 flex flex-col h-full overflow-hidden"
              >
                <TopBar
                  experimentId={simState.experimentId}
                  activeTab={activeTab}
                  consoleOpen={consoleOpen}
                  onSelectExperiment={onSelectExperiment}
                  onSelectTab={onSelectTab}
                  onToggleConsole={onToggleConsole}
                  onReset={onReset}
                />
                <main className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
                  <div className="flex-1 min-w-0 min-h-[320px] h-full">
                    <LabViewport simState={simState} onLabAction={onLabAction} />
                  </div>
                  {consoleOpen && (
                    <InstrumentConsole
                      simState={simState}
                      activeTab={activeTab}
                      onSelectTab={onSelectTab}
                      onUpdate={onSimStateUpdate}
                      onRecordObservation={onRecordObservation}
                      onAutoPopulateDemo={onAutoPopulateDemo}
                    />
                  )}
                </main>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ---- Mobile bottom nav ---- */}
        <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-[#060f1e] border-t border-slate-700/50 flex">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setPortalTab(item.id)}
              className={`flex-1 flex flex-col items-center gap-1 py-2.5 text-xs font-medium transition-all ${
                portalTab === item.id
                  ? 'text-[#00d4ff]'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <span className={portalTab === item.id && item.id === 'lab' ? 'drop-shadow-[0_0_6px_rgba(0,212,255,0.8)]' : ''}>
                {item.icon}
              </span>
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
