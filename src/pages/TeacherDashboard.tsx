import { useEffect, useRef, useState } from 'react';
import {
  collection,
  onSnapshot,
  query,
  where,
  orderBy,
  Timestamp,
  doc,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  getAuth,
} from 'firebase/auth';
import { initializeApp } from 'firebase/app';
import { db } from '../firebase';
import type { StudentProfile } from '../hooks/useAuth';
import { EXPERIMENTS } from '../data/experiments.ts';
import {
  Users,
  Activity,
  Clock,
  BookOpen,
  Search,
  X,
  LogOut,
  ChevronDown,
  ChevronUp,
  UserPlus,
  CheckCircle,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
  FlaskConical,
  LayoutDashboard,
} from 'lucide-react';

// ─── constants ────────────────────────────────────────────────────────────────

const SECTIONS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'] as const;
type Section = (typeof SECTIONS)[number];

const ERP_REGEX = /^CO\d{2}PCR\d{4}$/i;

const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDVPBlt69h56nYrpKhozsNdxQwMgDDxn-M',
  authDomain: 'pccoer-chem.firebaseapp.com',
  projectId: 'pccoer-chem',
  storageBucket: 'pccoer-chem.firebasestorage.app',
  messagingSenderId: '113285239094',
  appId: '1:113285239094:web:c117a0739c89d88b95e397',
};

// Secondary app for student registration so admin session is never displaced
const secondaryApp = initializeApp(FIREBASE_CONFIG, 'secondary');
const secondaryAuth = getAuth(secondaryApp);

// ─── types ────────────────────────────────────────────────────────────────────

interface ActivityDoc {
  id: string;
  erpNumber: string;
  experimentId: string;
  action: string;
  details: Record<string, unknown>;
  timestamp: Timestamp | null;
}

type TabId = 'overview' | 'students' | 'experiments' | 'register';

// ─── helpers ──────────────────────────────────────────────────────────────────

function fmt(ts: Timestamp | null | undefined): string {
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

function isToday(ts: unknown): boolean {
  if (!ts || !(ts instanceof Timestamp)) return false;
  try {
    const d = ts.toDate();
    const now = new Date();
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    );
  } catch {
    return false;
  }
}

function friendlyFirebaseError(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = (err as { code: string }).code;
    if (code === 'auth/email-already-in-use') return 'Firebase Auth account exists but Firestore profile may be missing — retrying profile write…';
    if (
      code === 'auth/configuration-not-found' ||
      code === 'auth/operation-not-allowed'
    )
      return 'Firebase Email/Password auth is not enabled in the console.';
    if (code === 'auth/weak-password') return 'Password must be at least 6 characters.';
    if (code === 'auth/invalid-email') return 'Invalid ERP format — cannot build email.';
    if (code === 'auth/network-request-failed')
      return 'Network error. Check your internet connection.';
    if (code === 'permission-denied' || code === 'firestore/permission-denied')
      return 'Firestore access was denied. Sign in with an administrator account and verify the database rules allow this operation.';
  }
  if (String((err as Error)?.message).includes('permission') || String((err as Error)?.message).includes('Permission'))
    return 'Firestore access was denied. Sign in with an administrator account and verify the database rules allow this operation.';
  return String((err as Error)?.message ?? 'Unknown error');
}

function normalizeStudentProfile(
  id: string,
  data: Record<string, unknown>,
): StudentProfile {
  const erpNumber =
    typeof data.erp === 'string'
      ? data.erp
      : typeof data.erpNumber === 'string'
        ? data.erpNumber
        : id;

  return {
    erpNumber,
    name:
      typeof data.studentName === 'string'
        ? data.studentName
        : typeof data.name === 'string'
          ? data.name
          : '',
    section: typeof data.section === 'string' ? data.section : '',
    rollNumber:
      typeof data.rollNo === 'string'
        ? data.rollNo
        : typeof data.rollNumber === 'string'
          ? data.rollNumber
          : '',
    year:
      typeof data.batchYear === 'string'
        ? data.batchYear
        : typeof data.year === 'string'
          ? data.year
          : '',
    email: typeof data.email === 'string' ? data.email : '',
    createdAt: data.createdAt,
    lastLogin: data.lastLogin,
  };
}

function expShortTitle(id: string): string {
  return EXPERIMENTS.find((e) => e.id === id)?.shortTitle ?? id;
}

function actionBadgeClass(action: string): string {
  switch (action) {
    case 'recorded_observation':
      return 'bg-green-500/20 text-green-300';
    case 'reset':
      return 'bg-orange-500/20 text-orange-300';
    case 'switched_experiment':
      return 'bg-blue-500/20 text-blue-300';
    case 'auto_populate':
      return 'bg-purple-500/20 text-purple-300';
    default:
      return 'bg-white/10 text-white/50';
  }
}

// ─── StatCard ─────────────────────────────────────────────────────────────────

function StatCard({
  icon,
  label,
  value,
  border,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  border: string;
}) {
  return (
    <div className={`bg-white/5 border ${border} rounded-2xl p-5`}>
      <div className="flex items-center gap-3 mb-3">
        {icon}
        <span className="text-xs text-white/50 uppercase tracking-wider">{label}</span>
      </div>
      <div className="text-2xl font-bold text-white">{value}</div>
    </div>
  );
}

// ─── DetailTable: render details as key|value rows ────────────────────────────

function DetailTable({ details }: { details: Record<string, unknown> }) {
  const entries = Object.entries(details);
  if (entries.length === 0) return <p className="text-xs text-white/30 italic">No details.</p>;
  return (
    <table className="w-full text-xs border-collapse">
      <thead>
        <tr className="border-b border-white/10">
          <th className="text-left py-1 px-2 text-white/40 font-medium w-2/5">Key</th>
          <th className="text-left py-1 px-2 text-white/40 font-medium">Value</th>
        </tr>
      </thead>
      <tbody>
        {entries.map(([k, v]) => (
          <tr key={k} className="border-b border-white/5 hover:bg-white/5">
            <td className="py-1 px-2 font-mono text-[#00d4ff] align-top">{k}</td>
            <td className="py-1 px-2 text-white/80 break-all">
              {typeof v === 'object' ? JSON.stringify(v) : String(v ?? '')}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ─── StudentDetailPanel ───────────────────────────────────────────────────────

interface StudentDetailPanelProps {
  student: StudentProfile | null;
  activities: ActivityDoc[];
  onClose: () => void;
}

function StudentDetailPanel({ student, activities, onClose }: StudentDetailPanelProps) {
  const [expandedObs, setExpandedObs] = useState<Record<string, boolean>>({});

  function toggleObs(expId: string) {
    setExpandedObs((prev) => ({ ...prev, [expId]: !prev[expId] }));
  }

  const isOpen = student !== null;

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/60 backdrop-blur-sm z-40 transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={onClose}
      />
      {/* Panel */}
      <div
        className={`fixed top-0 right-0 h-full w-full max-w-[480px] bg-[#0d1f3c] border-l border-white/10 z-50 flex flex-col transition-transform duration-300 ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}
      >
        {student && (
          <>
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-white/10 shrink-0">
              <div>
                <h2 className="text-base font-bold text-white">{student.name || student.erpNumber}</h2>
                <p className="text-xs text-[#00d4ff] mt-0.5">
                  {student.erpNumber.toUpperCase()} · Sec {student.section} · Roll{' '}
                  {student.rollNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5 text-white/60" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {/* 1. Profile card */}
              <section>
                <h3 className="text-xs font-semibold text-[#00d4ff] uppercase tracking-wider mb-3">
                  Profile
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: 'Email', value: student.email },
                    { label: 'Year', value: student.year },
                    {
                      label: 'Last Login',
                      value: fmt(student.lastLogin as Timestamp | null),
                    },
                    {
                      label: 'Default Password',
                      value: (student as StudentProfile & { defaultPassword?: string }).defaultPassword ?? student.erpNumber.toUpperCase(),
                      mono: true,
                    },
                  ].map(({ label, value, mono }) => (
                    <div key={label} className="bg-white/5 border border-white/10 rounded-xl p-3">
                      <div className="text-xs text-white/40 mb-1">{label}</div>
                      <div
                        className={`text-xs font-medium text-white break-all ${mono ? 'font-mono' : ''}`}
                      >
                        {value || '—'}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 2. Experiment progress */}
              <section>
                <h3 className="text-xs font-semibold text-[#00d4ff] uppercase tracking-wider mb-3">
                  Experiment Progress
                </h3>
                <div className="space-y-2">
                  {EXPERIMENTS.map((exp) => {
                    const count = activities.filter(
                      (a) =>
                        a.experimentId === exp.id && a.action === 'recorded_observation',
                    ).length;
                    const pct = Math.min((count / 5) * 100, 100);
                    const badge =
                      count >= 2
                        ? 'bg-green-500/20 text-green-300'
                        : count === 1
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-white/10 text-white/30';
                    const label = count >= 2 ? 'Completed' : count === 1 ? 'In Progress' : 'Not Started';
                    return (
                      <div key={exp.id} className="bg-white/5 border border-white/10 rounded-xl px-4 py-3">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs text-white/70 truncate max-w-[65%]">
                            {exp.shortTitle}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-white/50">{count} obs</span>
                            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${badge}`}>
                              {label}
                            </span>
                          </div>
                        </div>
                        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#00d4ff] to-[#0099cc] transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 3. Activity timeline */}
              <section>
                <h3 className="text-xs font-semibold text-[#00d4ff] uppercase tracking-wider mb-3">
                  Activity Timeline ({activities.length})
                </h3>
                {activities.length === 0 ? (
                  <p className="text-white/30 text-xs">No activities recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {activities.slice(0, 100).map((act) => (
                      <div
                        key={act.id}
                        className="flex items-start gap-3 bg-white/5 border border-white/10 rounded-xl px-4 py-3"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-0.5">
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${actionBadgeClass(act.action)}`}
                            >
                              {act.action}
                            </span>
                            <span className="text-xs text-white/60 truncate">
                              {expShortTitle(act.experimentId)}
                            </span>
                          </div>
                          <div className="text-xs text-white/35">{fmt(act.timestamp)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* 4. Observation data accordion */}
              <section>
                <h3 className="text-xs font-semibold text-[#00d4ff] uppercase tracking-wider mb-3">
                  Observation Records
                </h3>
                <div className="space-y-2">
                  {EXPERIMENTS.map((exp) => {
                    const expObs = activities.filter(
                      (a) => a.experimentId === exp.id && a.action === 'recorded_observation',
                    );
                    if (expObs.length === 0) return null;
                    const isExpanded = expandedObs[exp.id] ?? false;
                    return (
                      <div
                        key={exp.id}
                        className="bg-white/5 border border-white/10 rounded-xl overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => toggleObs(exp.id)}
                          className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/5 transition-colors cursor-pointer"
                        >
                          <span className="text-xs font-medium text-white truncate max-w-[70%]">
                            {exp.shortTitle}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-green-400 font-semibold">
                              {expObs.length} records
                            </span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5 text-white/40" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 text-white/40" />
                            )}
                          </div>
                        </button>
                        {isExpanded && (
                          <div className="px-4 pb-4 space-y-3 border-t border-white/10 pt-3">
                            {expObs.map((obs) => (
                              <div
                                key={obs.id}
                                className="bg-black/30 rounded-lg p-3 text-xs overflow-x-auto"
                              >
                                <div className="text-white/35 mb-2">{fmt(obs.timestamp)}</div>
                                <DetailTable details={obs.details} />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </>
        )}
      </div>
    </>
  );
}

// ─── Tab: Overview ────────────────────────────────────────────────────────────

interface OverviewTabProps {
  students: StudentProfile[];
  activities: ActivityDoc[];
}

function OverviewTab({ students, activities }: OverviewTabProps) {
  const activeToday = students.filter((s) => isToday(s.lastLogin)).length;
  const totalObs = activities.filter((a) => a.action === 'recorded_observation').length;

  // Section breakdown
  const sectionStats = SECTIONS.map((sec) => {
    const inSec = students.filter((s) => s.section === sec);
    const activeTodaySec = inSec.filter((s) => isToday(s.lastLogin)).length;
    return { sec, count: inSec.length, activeToday: activeTodaySec };
  });

  // Experiment heat map
  const expObsCounts = EXPERIMENTS.map((exp) => ({
    exp,
    count: activities.filter(
      (a) => a.experimentId === exp.id && a.action === 'recorded_observation',
    ).length,
  }));
  const maxCount = Math.max(...expObsCounts.map((e) => e.count), 1);

  // Recent activity feed (last 10)
  const sorted = [...activities]
    .filter((a) => a.timestamp !== null)
    .sort((x, y) => (y.timestamp?.toMillis() ?? 0) - (x.timestamp?.toMillis() ?? 0))
    .slice(0, 10);

  return (
    <div className="space-y-6">
      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={<Users className="w-5 h-5 text-[#00d4ff]" />}
          label="Total Students"
          value={students.length}
          border="border-[#00d4ff]/30"
        />
        <StatCard
          icon={<Activity className="w-5 h-5 text-green-400" />}
          label="Active Today"
          value={activeToday}
          border="border-green-500/30"
        />
        <StatCard
          icon={<Clock className="w-5 h-5 text-[#ffd700]" />}
          label="Total Lab Activities"
          value={activities.length}
          border="border-[#ffd700]/30"
        />
        <StatCard
          icon={<BookOpen className="w-5 h-5 text-purple-400" />}
          label="Experiments Completed"
          value={totalObs}
          border="border-purple-500/30"
        />
      </div>

      {/* Section breakdown */}
      <div>
        <h3 className="text-xs font-semibold text-white/50 uppercase tracking-wider mb-3">
          Section Breakdown
        </h3>
        <div className="flex flex-wrap gap-3">
          {sectionStats.map(({ sec, count, activeToday: at }) => (
            <div
              key={sec}
              className="bg-white/5 border border-white/10 rounded-xl px-5 py-4 min-w-[100px]"
            >
              <div className="text-lg font-bold text-[#00d4ff]">{sec}</div>
              <div className="text-xs text-white/50 mt-1">{count} students</div>
              <div className="text-xs text-green-400 mt-0.5">{at} active today</div>
            </div>
          ))}
        </div>
      </div>

      {/* Experiment heat map */}
      <div>
        <h3 className="text-xs font-semibold text-white/50 uppercase tracking-wider mb-3">
          Experiment Activity Heat Map
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {expObsCounts.map(({ exp, count }) => {
            const intensity = count / maxCount;
            const bg =
              intensity > 0.75
                ? 'bg-[#00d4ff]/40 border-[#00d4ff]/60'
                : intensity > 0.5
                ? 'bg-[#00d4ff]/25 border-[#00d4ff]/40'
                : intensity > 0.25
                ? 'bg-[#ffd700]/15 border-[#ffd700]/30'
                : intensity > 0
                ? 'bg-white/8 border-white/15'
                : 'bg-white/3 border-white/8';
            return (
              <div key={exp.id} className={`border rounded-xl px-4 py-3 ${bg}`}>
                <div className="text-xs text-white/70 mb-1 truncate">{exp.shortTitle}</div>
                <div className="text-xl font-bold text-white">{count}</div>
                <div className="text-[10px] text-white/40">observations</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent activity feed */}
      <div>
        <h3 className="text-xs font-semibold text-white/50 uppercase tracking-wider mb-3">
          Recent Activity (Last 10)
        </h3>
        {sorted.length === 0 ? (
          <p className="text-white/30 text-sm">No activities yet.</p>
        ) : (
          <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-white/10 text-white/40 uppercase tracking-wider">
                  <th className="px-4 py-3 text-left">ERP</th>
                  <th className="px-4 py-3 text-left">Experiment</th>
                  <th className="px-4 py-3 text-left">Action</th>
                  <th className="px-4 py-3 text-left">Time</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((act) => (
                  <tr key={act.id} className="border-t border-white/5 hover:bg-white/5">
                    <td className="px-4 py-2.5 font-mono text-[#00d4ff]">{act.erpNumber}</td>
                    <td className="px-4 py-2.5 text-white/70">{expShortTitle(act.experimentId)}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${actionBadgeClass(act.action)}`}
                      >
                        {act.action}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-white/40">{fmt(act.timestamp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Tab: Students ────────────────────────────────────────────────────────────

interface StudentsTabProps {
  students: StudentProfile[];
  activities: ActivityDoc[];
  onViewStudent: (s: StudentProfile) => void;
}

function StudentsTab({ students, activities, onViewStudent }: StudentsTabProps) {
  const [sectionFilter, setSectionFilter] = useState<'All' | Section>('All');
  const [search, setSearch] = useState('');

  const filtered = students.filter((s) => {
    const matchSec = sectionFilter === 'All' || s.section === sectionFilter;
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      s.erpNumber.toLowerCase().includes(q) ||
      (s.name ?? '').toLowerCase().includes(q);
    return matchSec && matchSearch;
  });

  function activitiesForErp(erp: string) {
    return activities.filter((a) => a.erpNumber === erp);
  }
  function distinctExpsDone(erp: string) {
    const obs = activities.filter(
      (a) => a.erpNumber === erp && a.action === 'recorded_observation',
    );
    return new Set(obs.map((a) => a.experimentId)).size;
  }
  function lastActivityTime(erp: string): Timestamp | null {
    const times = activities
      .filter((a) => a.erpNumber === erp && a.timestamp)
      .map((a) => a.timestamp as Timestamp);
    if (times.length === 0) return null;
    return times.reduce((best, t) => (t.toMillis() > best.toMillis() ? t : best));
  }

  return (
    <div className="space-y-4">
      {/* Sub-tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(['All', ...SECTIONS] as Array<'All' | Section>).map((sec) => (
          <button
            key={sec}
            type="button"
            onClick={() => setSectionFilter(sec)}
            className={`shrink-0 px-4 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
              sectionFilter === sec
                ? 'bg-[#00d4ff] border-[#00d4ff] text-[#0a1628]'
                : 'bg-white/5 border-white/15 text-white hover:bg-white/10'
            }`}
          >
            {sec === 'All' ? 'All' : `Section ${sec}`}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by ERP or name…"
          className="pl-9 pr-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white placeholder-white/30 focus:outline-none focus:border-[#00d4ff] text-sm w-full max-w-xs"
        />
      </div>

      {/* Table */}
      <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <span className="text-sm font-semibold text-white">Students ({filtered.length})</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10 text-white/40 text-xs uppercase tracking-wider">
                <th className="px-5 py-3.5 text-left">ERP No</th>
                <th className="px-5 py-3.5 text-left">Name</th>
                <th className="px-5 py-3.5 text-left">Section</th>
                <th className="px-5 py-3.5 text-left">Roll No</th>
                <th className="px-5 py-3.5 text-left">Last Login</th>
                <th className="px-5 py-3.5 text-left">Exps Done</th>
                <th className="px-5 py-3.5 text-left">Activities</th>
                <th className="px-5 py-3.5 text-left">Default Password</th>
                <th className="px-5 py-3.5 text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-5 py-12 text-center text-white/30">
                    {students.length === 0
                      ? 'No students registered yet.'
                      : 'No students match the filter.'}
                  </td>
                </tr>
              )}
              {filtered.map((student, idx) => {
                const dp =
                  (student as StudentProfile & { defaultPassword?: string }).defaultPassword ??
                  student.erpNumber.toUpperCase();
                return (
                  <tr
                    key={student.erpNumber}
                    className={`border-t border-white/5 hover:bg-white/5 transition-colors ${idx % 2 === 0 ? '' : 'bg-white/[0.02]'}`}
                  >
                    <td className="px-5 py-3.5 font-mono text-[#00d4ff] text-xs font-semibold">
                      {student.erpNumber.toUpperCase()}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-white">{student.name || '—'}</td>
                    <td className="px-5 py-3.5">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-white/10 text-xs font-semibold text-[#ffd700]">
                        {student.section || '—'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-white/70">
                      {student.rollNumber || '—'}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-white/60">
                      {fmt(lastActivityTime(student.erpNumber) ?? (student.lastLogin as Timestamp | null))}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-block px-2.5 py-1 rounded-lg bg-purple-500/15 text-purple-300 text-xs font-semibold">
                        {distinctExpsDone(student.erpNumber)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-block px-2.5 py-1 rounded-lg bg-[#00d4ff]/10 text-[#00d4ff] text-xs font-semibold">
                        {activitiesForErp(student.erpNumber).length}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-white/60">{dp}</td>
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => onViewStudent(student)}
                        className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-[#00d4ff]/20 border border-white/20 hover:border-[#00d4ff]/40 text-xs font-medium transition-colors cursor-pointer"
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── Tab: Experiments ─────────────────────────────────────────────────────────

interface ExperimentsTabProps {
  students: StudentProfile[];
  activities: ActivityDoc[];
}

function ExperimentsTab({ students, activities }: ExperimentsTabProps) {
  const [selectedExpIdx, setSelectedExpIdx] = useState(0);
  const [expandedStudent, setExpandedStudent] = useState<string | null>(null);
  const exp = EXPERIMENTS[selectedExpIdx];

  const expActivities = activities.filter((a) => a.experimentId === exp.id);
  const expObs = expActivities.filter((a) => a.action === 'recorded_observation');

  // Per-student stats
  const studentRows = students.map((s) => {
    const obsForStudent = expObs.filter((a) => a.erpNumber === s.erpNumber);
    const lastTs = expActivities
      .filter((a) => a.erpNumber === s.erpNumber && a.timestamp)
      .map((a) => a.timestamp as Timestamp)
      .reduce<Timestamp | null>((best, t) => (!best || t.toMillis() > best.toMillis() ? t : best), null);
    return { student: s, obsCount: obsForStudent.length, lastTs, obsRecords: obsForStudent };
  });

  // Class stats
  const started = studentRows.filter((r) => r.obsCount > 0).length;
  const totalObs = studentRows.reduce((s, r) => s + r.obsCount, 0);
  const avgObs = started > 0 ? (totalObs / started).toFixed(1) : '0';

  return (
    <div className="space-y-4">
      {/* Sub-tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {EXPERIMENTS.map((e, i) => (
          <button
            key={e.id}
            type="button"
            onClick={() => { setSelectedExpIdx(i); setExpandedStudent(null); }}
            className={`shrink-0 px-4 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
              selectedExpIdx === i
                ? 'bg-[#00d4ff] border-[#00d4ff] text-[#0a1628]'
                : 'bg-white/5 border-white/15 text-white hover:bg-white/10'
            }`}
          >
            {e.shortTitle}
          </button>
        ))}
      </div>

      {/* Class stats bar */}
      <div className="flex flex-wrap gap-4">
        <div className="bg-white/5 border border-white/10 rounded-xl px-5 py-3">
          <div className="text-xs text-white/40 mb-1">Students Started</div>
          <div className="text-xl font-bold text-green-400">{started}</div>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-xl px-5 py-3">
          <div className="text-xs text-white/40 mb-1">Total Observations</div>
          <div className="text-xl font-bold text-[#00d4ff]">{totalObs}</div>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-xl px-5 py-3">
          <div className="text-xs text-white/40 mb-1">Avg Obs / Attempt</div>
          <div className="text-xl font-bold text-[#ffd700]">{avgObs}</div>
        </div>
      </div>

      {/* Student progress table */}
      <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/10">
          <span className="text-sm font-semibold text-white">
            {exp.shortTitle} — Student Progress
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10 text-white/40 text-xs uppercase tracking-wider">
                <th className="px-5 py-3 text-left">ERP</th>
                <th className="px-5 py-3 text-left">Name</th>
                <th className="px-5 py-3 text-left">Section</th>
                <th className="px-5 py-3 text-left">Observations</th>
                <th className="px-5 py-3 text-left">Last Activity</th>
                <th className="px-5 py-3 text-left">Status</th>
              </tr>
            </thead>
            <tbody>
              {studentRows.map(({ student, obsCount, lastTs }, idx) => {
                const badgeCls =
                  obsCount >= 2
                    ? 'bg-green-500/20 text-green-300'
                    : obsCount === 1
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'bg-white/10 text-white/40';
                const badgeLabel =
                  obsCount >= 2 ? 'Completed' : obsCount === 1 ? 'In Progress' : 'Not Started';
                const isExpanded = expandedStudent === student.erpNumber;
                return (
                  <>
                    <tr
                      key={student.erpNumber}
                      className={`border-t border-white/5 hover:bg-white/5 transition-colors cursor-pointer ${idx % 2 === 0 ? '' : 'bg-white/[0.02]'}`}
                      onClick={() =>
                        setExpandedStudent(isExpanded ? null : student.erpNumber)
                      }
                    >
                      <td className="px-5 py-3.5 font-mono text-[#00d4ff] text-xs">
                        {student.erpNumber}
                      </td>
                      <td className="px-5 py-3.5 text-white/80">{student.name || '—'}</td>
                      <td className="px-5 py-3.5">
                        <span className="px-2 py-0.5 rounded-md bg-white/10 text-xs font-semibold text-[#ffd700]">
                          {student.section}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-white/70">{obsCount}</td>
                      <td className="px-5 py-3.5 text-xs text-white/50">{fmt(lastTs)}</td>
                      <td className="px-5 py-3.5">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${badgeCls}`}>
                          {badgeLabel}
                        </span>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr key={`${student.erpNumber}-expand`} className="border-t border-white/5">
                        <td colSpan={6} className="px-5 py-4 bg-black/20">
                          {expObs.filter((a) => a.erpNumber === student.erpNumber).length === 0 ? (
                            <p className="text-xs text-white/30">No observations recorded.</p>
                          ) : (
                            <div className="space-y-3">
                              {expObs
                                .filter((a) => a.erpNumber === student.erpNumber)
                                .map((obs) => (
                                  <div key={obs.id} className="bg-white/5 rounded-xl p-3">
                                    <div className="text-xs text-white/35 mb-2">
                                      {fmt(obs.timestamp)}
                                    </div>
                                    <DetailTable details={obs.details} />
                                  </div>
                                ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── Tab: Register Student ────────────────────────────────────────────────────

function RegisterTab() {
  const [name, setName] = useState('');
  const [erp, setErp] = useState('');
  const [section, setSection] = useState<Section>('A');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [erpErr, setErpErr] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  // Admin password inline banner
  const [adminPwd, setAdminPwd] = useState(() => sessionStorage.getItem('admin_session_pwd') ?? '');
  const [adminPwdInput, setAdminPwdInput] = useState('');
  const adminPwdSet = adminPwd !== '';

  function saveAdminPwd() {
    if (!adminPwdInput) return;
    sessionStorage.setItem('admin_session_pwd', adminPwdInput);
    setAdminPwd(adminPwdInput);
  }

  // Sync password to ERP
  function handleErpChange(val: string) {
    const up = val.toUpperCase();
    setErp(up);
    setPassword(up); // default = ERP
    if (erpErr) validateErp(up);
  }

  function validateErp(val = erp) {
    if (val && !ERP_REGEX.test(val)) {
      setErpErr('Format: CO26PCR0340');
    } else {
      setErpErr(null);
    }
  }

  const year = erp.length >= 4 ? '20' + erp.slice(2, 4) : '';
  const email = erp ? `${erp.toLowerCase()}@pccoer.edu.in` : '';
  const rollNumber = erp.length >= 8 ? erp.slice(-4) : '';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    validateErp();
    if (!name || !erp || !password || erpErr || !adminPwdSet) return;
    setStatus('loading');
    setMessage('');

    const erpUpper = erp.toUpperCase();
    const emailAddr = `${erpUpper.toLowerCase()}@pccoer.edu.in`;
    const roll = erpUpper.slice(-4);
    const yr = '20' + erpUpper.slice(2, 4);

    try {
      // Step 1: Create Firebase Auth account on secondary app (won't displace admin)
      let idToken: string;
      try {
        const cred = await createUserWithEmailAndPassword(secondaryAuth, emailAddr, password);
        idToken = await cred.user.getIdToken();
      } catch (authErr) {
        // If auth account already exists, sign in to get a valid token for Firestore write
        if ((authErr as {code?: string}).code === 'auth/email-already-in-use') {
          const { signInWithEmailAndPassword: signIn } = await import('firebase/auth');
          const existing = await signIn(secondaryAuth, emailAddr, password);
          idToken = await existing.user.getIdToken();
        } else {
          throw authErr;
        }
      }

      // Step 2: Write Firestore doc via REST using the student's own token
      const firestoreUrl = `https://firestore.googleapis.com/v1/projects/pccoer-chem/databases/(default)/documents/students/${erpUpper}`;
      const patchResp = await fetch(firestoreUrl, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          fields: {
            erpNumber: { stringValue: erpUpper },
            name: { stringValue: name },
            section: { stringValue: section },
            rollNumber: { stringValue: roll },
            year: { stringValue: yr },
            email: { stringValue: emailAddr },
            defaultPassword: { stringValue: erpUpper },
            lastLogin: { nullValue: null },
          },
        }),
      });

      if (!patchResp.ok) {
        // Firestore rules may require open access — fallback with no-auth write
        await setDoc(doc(db, 'students', erpUpper), {
          erpNumber: erpUpper,
          name,
          section,
          rollNumber: roll,
          year: yr,
          email: emailAddr,
          createdAt: serverTimestamp(),
          lastLogin: null,
          defaultPassword: erpUpper,
        });
      }

      // Step 3: Sign secondary auth back out
      await secondaryAuth.signOut().catch(() => {});

      setStatus('success');
      setMessage(`ERP: ${erpUpper} | Password: ${password} (default)`);
    } catch (err) {
      setStatus('error');
      setMessage(friendlyFirebaseError(err));
    }
  }

  function resetForm() {
    setName('');
    setErp('');
    setPassword('');
    setErpErr(null);
    setStatus('idle');
    setMessage('');
  }

  return (
    <div className="max-w-lg mx-auto space-y-5">
      {/* Admin password banner */}
      {!adminPwdSet && (
        <div className="bg-amber-500/15 border border-amber-500/30 rounded-xl px-5 py-4">
          <p className="text-xs text-amber-300 font-semibold mb-3">
            Enter your admin password to enable student registration
          </p>
          <div className="flex gap-3">
            <input
              type="password"
              value={adminPwdInput}
              onChange={(e) => setAdminPwdInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && saveAdminPwd()}
              placeholder="Admin password"
              className="flex-1 px-4 py-2 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/30 focus:outline-none focus:border-[#ffd700] text-sm"
            />
            <button
              type="button"
              onClick={saveAdminPwd}
              className="px-4 py-2 rounded-xl bg-amber-500 text-[#0a1628] text-sm font-semibold cursor-pointer hover:bg-amber-400 transition-colors"
            >
              Save
            </button>
          </div>
        </div>
      )}

      {status === 'success' ? (
        <div className="bg-white/5 border border-white/10 rounded-2xl p-8 text-center space-y-4">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-green-500/20">
            <CheckCircle className="w-7 h-7 text-green-400" />
          </div>
          <p className="text-green-300 font-medium">Student registered successfully!</p>
          <div className="bg-black/30 rounded-xl px-5 py-3 font-mono text-sm text-[#00d4ff] break-all">
            {message}
          </div>
          <p className="text-xs text-white/40">Share the ERP and password with the student.</p>
          <button
            type="button"
            onClick={resetForm}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#00d4ff] to-[#0099cc] text-[#0a1628] text-sm font-semibold cursor-pointer"
          >
            Register Another
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-5"
        >
          <h3 className="text-base font-semibold text-white">Register New Student</h3>

          {/* Full Name */}
          <div>
            <label className="block text-xs font-medium text-white/50 mb-1.5 uppercase tracking-wider">
              Full Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Suraj Sharma"
              required
              className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/30 focus:outline-none focus:border-[#00d4ff] focus:ring-2 focus:ring-[#00d4ff]/20 text-sm transition-all"
            />
          </div>

          {/* ERP + Section */}
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-xs font-medium text-white/50 mb-1.5 uppercase tracking-wider">
                ERP Number
              </label>
              <input
                type="text"
                value={erp}
                onChange={(e) => handleErpChange(e.target.value)}
                onBlur={() => validateErp()}
                placeholder="CO26PCR0340"
                required
                className="w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/30 focus:outline-none focus:border-[#00d4ff] text-sm font-mono transition-all"
              />
              {erpErr && <p className="mt-1 text-xs text-red-400">{erpErr}</p>}
            </div>
            <div className="w-32">
              <label className="block text-xs font-medium text-white/50 mb-1.5 uppercase tracking-wider">
                Section
              </label>
              <select
                value={section}
                onChange={(e) => setSection(e.target.value as Section)}
                className="w-full px-3 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white focus:outline-none focus:border-[#00d4ff] text-sm cursor-pointer"
              >
                {SECTIONS.map((s) => (
                  <option key={s} value={s} className="bg-[#0d1f3c]">
                    Section {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Year (read-only) */}
          <div>
            <label className="block text-xs font-medium text-white/50 mb-1.5 uppercase tracking-wider">
              Year (auto-derived)
            </label>
            <input
              type="text"
              value={year}
              readOnly
              placeholder="Derived from ERP"
              className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white/50 text-sm font-mono"
            />
          </div>

          {/* Password */}
          <div>
            <label className="block text-xs font-medium text-white/50 mb-1.5 uppercase tracking-wider">
              Password (default = ERP)
            </label>
            <div className="relative">
              <input
                type={showPwd ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                required
                minLength={6}
                className="w-full px-4 py-2.5 pr-11 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/30 focus:outline-none focus:border-[#00d4ff] text-sm transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white transition-colors cursor-pointer"
              >
                {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* ERP preview */}
          {erp && !erpErr && (
            <div className="px-4 py-3 rounded-xl bg-[#00d4ff]/10 border border-[#00d4ff]/20 text-xs text-white/70 space-y-1">
              <p>
                <span className="text-white/40">Email: </span>
                <span className="font-mono text-[#00d4ff]">{email}</span>
              </p>
              <p>
                <span className="text-white/40">Roll No: </span>
                <span className="font-mono text-white">{rollNumber}</span>
              </p>
              <p>
                <span className="text-white/40">Year: </span>
                <span className="font-mono text-white">{year}</span>
              </p>
            </div>
          )}

          {/* Error */}
          {status === 'error' && (
            <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-red-500/20 border border-red-500/30 text-red-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{message}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={
              status === 'loading' ||
              !name ||
              !erp ||
              !password ||
              !!erpErr ||
              !adminPwdSet
            }
            className="w-full py-3 rounded-xl bg-gradient-to-r from-[#ffd700] to-[#e6b800] text-[#0a1628] font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {status === 'loading' ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Creating account…
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4" />
                Register Student
              </>
            )}
          </button>
        </form>
      )}
    </div>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────

export function TeacherDashboard({ onLogout }: { onLogout: () => void }) {
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [activities, setActivities] = useState<ActivityDoc[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<StudentProfile | null>(null);
  const [studentActivities, setStudentActivities] = useState<ActivityDoc[]>([]);
  const [dataError, setDataError] = useState<string | null>(null);
  const panelOpenRef = useRef(false);

  // Real-time students
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'students'),
      (snap) => {
        setStudents(snap.docs.map((d) => normalizeStudentProfile(d.id, d.data())));
      },
      (err) => {
        setDataError(`Unable to load students: ${friendlyFirebaseError(err)}`);
      },
    );
    return unsub;
  }, []);

  // Real-time all activities
  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, 'studentActivity'), orderBy('timestamp', 'desc')),
      (snap) => {
        const docs: ActivityDoc[] = [];
        snap.forEach((d) => {
          const data = d.data();
          docs.push({
            id: d.id,
            erpNumber: String(data.erpNumber ?? data.erp ?? ''),
            experimentId: String(data.experimentId ?? ''),
            action: String(data.action ?? ''),
            details: ((data.details ?? {}) as unknown) as Record<string, unknown>,
            timestamp: data.timestamp instanceof Timestamp ? data.timestamp : null,
          });
        });
        setActivities(docs);
      },
      (err) => {
        setDataError(`Unable to load activity history: ${friendlyFirebaseError(err)}`);
      },
    );
    return unsub;
  }, []);

  // Real-time selected student activities
  useEffect(() => {
    if (!selectedStudent) {
      setStudentActivities([]);
      panelOpenRef.current = false;
      return;
    }
    panelOpenRef.current = true;
    const q = query(
      collection(db, 'studentActivity'),
      where('erpNumber', '==', selectedStudent.erpNumber),
      orderBy('timestamp', 'desc'),
    );
    const unsub = onSnapshot(q, (snap) => {
      const docs: ActivityDoc[] = [];
      snap.forEach((d) => {
        const data = d.data();
        docs.push({
          id: d.id,
          erpNumber: String(data.erpNumber ?? data.erp ?? ''),
          experimentId: String(data.experimentId ?? ''),
          action: String(data.action ?? ''),
          details: ((data.details ?? {}) as unknown) as Record<string, unknown>,
          timestamp: data.timestamp instanceof Timestamp ? data.timestamp : null,
        });
      });
      setStudentActivities(docs);
    }, (err) => {
      setDataError(`Unable to load this student's activity: ${friendlyFirebaseError(err)}`);
    });
    return unsub;
  }, [selectedStudent]);

  const TAB_CONFIG: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'students', label: 'Students', icon: <Users className="w-4 h-4" /> },
    { id: 'experiments', label: 'Experiments', icon: <FlaskConical className="w-4 h-4" /> },
    { id: 'register', label: 'Register Student', icon: <UserPlus className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen w-screen bg-[#0a1628] text-white overflow-y-auto">
      {/* Sticky header */}
      <header className="sticky top-0 z-30 bg-[#0a1628]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-lg font-bold text-white">Teacher Dashboard</h1>
            <p className="text-xs text-[#00d4ff] mt-0.5">PCCOER Chemistry Lab — Admin View</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex gap-1 overflow-x-auto">
              {TAB_CONFIG.map(({ id, label, icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                    activeTab === id
                      ? 'bg-[#00d4ff]/15 text-[#00d4ff] border border-[#00d4ff]/40'
                      : 'text-white/60 hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
                >
                  {icon}
                  <span className="hidden sm:inline">{label}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-sm font-medium transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
        {/* Active tab underline indicator */}
        <div className="max-w-7xl mx-auto px-6">
          <div className="h-0.5 bg-white/5 rounded-full">
            <div
              className="h-full bg-[#00d4ff] rounded-full transition-all duration-300"
              style={{
                width: `${100 / TAB_CONFIG.length}%`,
                marginLeft: `${(TAB_CONFIG.findIndex((t) => t.id === activeTab) / TAB_CONFIG.length) * 100}%`,
              }}
            />
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        {dataError && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          >
            {dataError}
          </div>
        )}
        {activeTab === 'overview' && (
          <OverviewTab students={students} activities={activities} />
        )}
        {activeTab === 'students' && (
          <StudentsTab
            students={students}
            activities={activities}
            onViewStudent={(s) => setSelectedStudent(s)}
          />
        )}
        {activeTab === 'experiments' && (
          <ExperimentsTab students={students} activities={activities} />
        )}
        {activeTab === 'register' && <RegisterTab />}
      </main>

      {/* Student detail side panel */}
      <StudentDetailPanel
        student={selectedStudent}
        activities={studentActivities}
        onClose={() => setSelectedStudent(null)}
      />
    </div>
  );
}
