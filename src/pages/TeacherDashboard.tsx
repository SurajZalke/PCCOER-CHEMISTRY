import { useEffect, useRef, useState } from 'react';
import {
  collection,
  onSnapshot,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { StudentProfile } from '../hooks/useAuth';
import { EXPERIMENTS } from '../data/experiments.ts';
import {
  addSingleStudentToRoster,
  createLabShareLink,
  deleteLabShare,
  fetchStudentsTelemetry,
  removeStudentFromRoster,
  subscribeLabShares,
  subscribeStudentTelemetry,
  toggleLabShareActive,
  updateStudentDetailsByTeacher,
} from '../services/labPersistence';
import { parseErp, SECTIONS } from '../utils/erp';
import { extractStudentRosterFromPdf, type ParsedStudentRosterEntry } from '../utils/studentRosterPdf';
import type {
  LabShareLinkRecord,
  SectionCode,
  StudentActionLogRecord,
  StudentExperimentProgressRecord,
} from '../types/portal';
import QRCode from 'qrcode';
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
  Loader2,
  FlaskConical,
  LayoutDashboard,
  FileUp,
  Pencil,
  Save,
  Trash2,
  QrCode,
  Link2,
  Copy,
  Power,
} from 'lucide-react';

// ─── constants ────────────────────────────────────────────────────────────────

type Section = SectionCode;

// ─── types ────────────────────────────────────────────────────────────────────

interface ActivityDoc {
  id: string;
  erpNumber: string;
  experimentId: string;
  action: string;
  details: Record<string, unknown>;
  timestamp: Timestamp | null;
}

type TabId = 'overview' | 'students' | 'experiments' | 'share' | 'register';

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

/**
 * Flatten the telemetry the lab actually writes
 * (students/{erp}/experiments.observations + students/{erp}/actions)
 * into the ActivityDoc rows the dashboard tables render.
 */
function toActivityDocs(
  experiments: StudentExperimentProgressRecord[],
  actions: StudentActionLogRecord[],
): ActivityDoc[] {
  const docs: ActivityDoc[] = [];
  experiments.forEach((exp) => {
    const ts = exp.updatedAtMs ? Timestamp.fromMillis(exp.updatedAtMs) : null;
    exp.observations.forEach((obs, idx) => {
      docs.push({
        id: `exp-${exp.erp}-${exp.experimentId}-${obs.id || idx}`,
        erpNumber: exp.erp,
        experimentId: exp.experimentId,
        action: 'recorded_observation',
        details: obs.values as Record<string, unknown>,
        timestamp: ts,
      });
    });
  });
  actions.forEach((act) => {
    docs.push({
      id: `act-${act.erp}-${act.id}`,
      erpNumber: act.erp,
      experimentId: act.experimentId,
      action: act.actionType,
      details: {
        summary: act.summary,
        method: act.method,
        details: act.details,
      },
      timestamp: act.createdAtMs ? Timestamp.fromMillis(act.createdAtMs) : null,
    });
  });
  return docs;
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
  onEdit: () => void;
  onStudentUpdated: (student: StudentProfile) => void;
  onDelete: (student: StudentProfile) => Promise<void>;
}

function StudentDetailPanel({
  student,
  activities,
  onClose,
  onEdit,
  onStudentUpdated,
  onDelete,
}: StudentDetailPanelProps) {
  const [expandedObs, setExpandedObs] = useState<Record<string, boolean>>({});
  const [selectedSection, setSelectedSection] = useState<SectionCode>('A');
  const [sectionSaving, setSectionSaving] = useState(false);
  const [sectionError, setSectionError] = useState('');
  const [sectionMessage, setSectionMessage] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deleteSaving, setDeleteSaving] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    if (!student) return;
    setSelectedSection(
      SECTIONS.includes(student.section as SectionCode) ? (student.section as SectionCode) : 'A',
    );
    setSectionError('');
    setSectionMessage('');
  }, [student?.erpNumber, student?.section]);

  function toggleObs(expId: string) {
    setExpandedObs((prev) => ({ ...prev, [expId]: !prev[expId] }));
  }

  async function changeStudentSection() {
    if (!student) return;
    setSectionSaving(true);
    setSectionError('');
    setSectionMessage('');
    try {
      await updateStudentDetailsByTeacher({
        erp: student.erpNumber,
        studentName: student.name,
        section: selectedSection,
      });
      onStudentUpdated({ ...student, section: selectedSection });
      setSectionMessage(`Moved to Division ${selectedSection}.`);
    } catch (err) {
      setSectionError(friendlyFirebaseError(err));
    } finally {
      setSectionSaving(false);
    }
  }

  async function deleteSelectedStudent() {
    if (!student || deleteConfirmation.trim().toUpperCase() !== student.erpNumber.toUpperCase()) {
      return;
    }
    setDeleteSaving(true);
    setDeleteError('');
    try {
      await onDelete(student);
    } catch (err) {
      setDeleteError(friendlyFirebaseError(err));
      setDeleteSaving(false);
    }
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
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onEdit}
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#00d4ff]/10 border border-[#00d4ff]/30 text-[#00d4ff] text-xs font-medium hover:bg-[#00d4ff]/20 transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit Details
                </button>
                <button
                  type="button"
                  title="Delete Student"
                  aria-label="Delete Student"
                  onClick={() => {
                    setDeleteConfirmation('');
                    setDeleteError('');
                    setConfirmDelete(true);
                  }}
                  className="rounded-lg border border-red-400/30 p-2 text-red-300 hover:bg-red-500/10 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close student details"
                  className="p-2 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5 text-white/60" />
                </button>
              </div>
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

              <section className="rounded-xl border border-white/10 bg-white/5 p-4">
                <label htmlFor="student-division" className="mb-2 block text-xs font-semibold uppercase tracking-wider text-white/60">
                  Change Division
                </label>
                <div className="flex gap-2">
                  <select
                    id="student-division"
                    value={selectedSection}
                    onChange={(event) => {
                      setSelectedSection(event.target.value as SectionCode);
                      setSectionMessage('');
                      setSectionError('');
                    }}
                    disabled={sectionSaving}
                    className="min-w-0 flex-1 rounded-lg border border-white/20 bg-[#0a1628] px-3 py-2 text-sm text-white"
                  >
                    {SECTIONS.map((section) => (
                      <option key={section} value={section}>Division {section}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={changeStudentSection}
                    disabled={sectionSaving || selectedSection === student.section}
                    className="rounded-lg bg-[#00d4ff] px-3 py-2 text-xs font-semibold text-[#0a1628] disabled:opacity-50"
                  >
                    {sectionSaving ? 'Saving…' : 'Save'}
                  </button>
                </div>
                {sectionError && <p role="alert" className="mt-2 text-xs text-red-300">{sectionError}</p>}
                {sectionMessage && <p role="status" className="mt-2 text-xs text-green-300">{sectionMessage}</p>}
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
      {confirmDelete && student && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-student-title"
            className="w-full max-w-md space-y-4 rounded-2xl border border-red-400/30 bg-[#0d1f3c] p-6 shadow-2xl"
          >
            <div>
              <h2 id="delete-student-title" className="text-lg font-semibold text-red-200">
                Permanently Delete Student?
              </h2>
              <p className="mt-2 text-sm text-white/70">
                This removes the roster/login, session, experiments, action records, and teacher activity entries for{' '}
                <strong>{student.name || student.erpNumber}</strong>. This cannot be undone.
              </p>
            </div>
            <label htmlFor="confirm-delete-erp" className="block text-xs text-white/55">
              Type <span className="font-mono text-white">{student.erpNumber.toUpperCase()}</span> to confirm.
            </label>
            <input
              id="confirm-delete-erp"
              autoFocus
              value={deleteConfirmation}
              onChange={(event) => setDeleteConfirmation(event.target.value)}
              disabled={deleteSaving}
              className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 font-mono text-sm text-white focus:border-red-400 focus:outline-none"
            />
            {deleteError && <p role="alert" className="text-xs text-red-300">{deleteError}</p>}
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                disabled={deleteSaving}
                className="rounded-xl border border-white/15 px-4 py-2 text-sm text-white/70 hover:bg-white/5 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={deleteSelectedStudent}
                disabled={deleteSaving || deleteConfirmation.trim().toUpperCase() !== student.erpNumber.toUpperCase()}
                className="inline-flex items-center gap-2 rounded-xl bg-red-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {deleteSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

interface EditStudentDialogProps {
  student: StudentProfile;
  onClose: () => void;
  onSaved: (student: StudentProfile) => void;
}

function EditStudentDialog({ student, onClose, onSaved }: EditStudentDialogProps) {
  const [name, setName] = useState(student.name);
  const [section, setSection] = useState<SectionCode>(
    SECTIONS.includes(student.section as SectionCode) ? (student.section as SectionCode) : 'A',
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const cleanName = name.trim();
      await updateStudentDetailsByTeacher({
        erp: student.erpNumber,
        studentName: cleanName,
        section,
      });
      onSaved({ ...student, name: cleanName, section });
    } catch (err) {
      setError(friendlyFirebaseError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-student-title"
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-5 rounded-2xl border border-white/10 bg-[#0d1f3c] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="edit-student-title" className="text-lg font-semibold text-white">
              Edit Student Details
            </h2>
            <p className="mt-1 font-mono text-xs text-[#00d4ff]">{student.erpNumber.toUpperCase()}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close edit form" className="rounded-lg p-2 hover:bg-white/10">
            <X className="h-4 w-4 text-white/60" />
          </button>
        </div>

        <div>
          <label htmlFor="edit-student-name" className="mb-1.5 block text-xs uppercase tracking-wider text-white/50">
            Student Name
          </label>
          <input
            id="edit-student-name"
            autoFocus
            required
            maxLength={120}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm text-white focus:border-[#00d4ff] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="edit-student-section" className="mb-1.5 block text-xs uppercase tracking-wider text-white/50">
            Division / Section
          </label>
          <select
            id="edit-student-section"
            value={section}
            onChange={(event) => setSection(event.target.value as SectionCode)}
            className="w-full rounded-xl border border-white/20 bg-[#0d1f3c] px-4 py-2.5 text-sm text-white focus:border-[#00d4ff] focus:outline-none"
          >
            {SECTIONS.map((value) => (
              <option key={value} value={value}>Section {value}</option>
            ))}
          </select>
        </div>

        <p className="text-xs text-white/40">ERP/PRN is fixed because it identifies the student account and lab history.</p>
        {error && <p role="alert" className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">{error}</p>}

        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} disabled={saving} className="rounded-xl border border-white/15 px-4 py-2 text-sm text-white/70 hover:bg-white/5 disabled:opacity-50">
            Cancel
          </button>
          <button type="submit" disabled={saving || !name.trim()} className="inline-flex items-center gap-2 rounded-xl bg-[#00d4ff] px-4 py-2 text-sm font-semibold text-[#0a1628] disabled:opacity-50">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Changes
          </button>
        </div>
      </form>
    </div>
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

// ─── Tab: Share Lab ───────────────────────────────────────────────────────────

function ShareLabTab({ adminUid }: { adminUid: string }) {
  const [shares, setShares] = useState<LabShareLinkRecord[]>([]);
  const [selectedExpId, setSelectedExpId] = useState(EXPERIMENTS[0].id);
  const [restrictedSection, setRestrictedSection] = useState<'ALL' | SectionCode>('ALL');
  const [titleNote, setTitleNote] = useState('');
  const [selectedShareCode, setSelectedShareCode] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [loadingShares, setLoadingShares] = useState(true);
  const [creating, setCreating] = useState(false);
  const [busyShareCode, setBusyShareCode] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => subscribeLabShares(
    (nextShares) => {
      setShares(nextShares);
      setLoadingShares(false);
    },
    (err) => {
      setError(`Unable to load share links: ${friendlyFirebaseError(err)}`);
      setLoadingShares(false);
    },
  ), []);

  const selectedShare = shares.find((share) => share.shareCode === selectedShareCode) ?? null;
  const shareUrl = selectedShare
    ? new URL(`/?share=${encodeURIComponent(selectedShare.shareCode)}`, window.location.origin).toString()
    : '';

  async function handleCreateShare() {
    if (!adminUid.trim()) {
      setError('Your teacher account could not be verified. Sign out and sign in again.');
      return;
    }

    setCreating(true);
    setError('');
    setMessage('');
    let createdShare: LabShareLinkRecord;
    try {
      createdShare = await createLabShareLink({
        experimentId: selectedExpId,
        restrictedSection,
        titleNote,
        adminUid,
      });
    } catch (err) {
      setError(`Unable to create share link: ${friendlyFirebaseError(err)}`);
      setCreating(false);
      return;
    }

    setShares((current) => [
      createdShare,
      ...current.filter((share) => share.shareCode !== createdShare.shareCode),
    ]);
    setSelectedShareCode(createdShare.shareCode);
    setTitleNote('');

    try {
      const url = new URL(`/?share=${encodeURIComponent(createdShare.shareCode)}`, window.location.origin).toString();
      const qr = await QRCode.toDataURL(url, { width: 256, margin: 2, errorCorrectionLevel: 'M' });
      setQrDataUrl(qr);
      setMessage('Share link and QR code are ready.');
    } catch (err) {
      setQrDataUrl('');
      setError(`The link was created, but its QR code could not be generated: ${friendlyFirebaseError(err)}`);
    } finally {
      setCreating(false);
    }
  }

  async function showShareCode(share: LabShareLinkRecord) {
    setSelectedShareCode(share.shareCode);
    setQrDataUrl('');
    setError('');
    setMessage('');
    try {
      const url = new URL(`/?share=${encodeURIComponent(share.shareCode)}`, window.location.origin).toString();
      setQrDataUrl(await QRCode.toDataURL(url, { width: 256, margin: 2, errorCorrectionLevel: 'M' }));
    } catch (err) {
      setError(`Unable to generate this QR code: ${friendlyFirebaseError(err)}`);
    }
  }

  async function copyShareUrl() {
    if (!shareUrl) return;
    setError('');
    setMessage('');
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard access is unavailable. Select and copy the link instead.');
      }
      await navigator.clipboard.writeText(shareUrl);
      setMessage('Share link copied.');
    } catch (err) {
      setError(friendlyFirebaseError(err));
    }
  }

  async function changeShareStatus(share: LabShareLinkRecord) {
    setBusyShareCode(share.shareCode);
    setError('');
    setMessage('');
    try {
      await toggleLabShareActive(share.shareCode, !share.active);
      setShares((current) => current.map((item) =>
        item.shareCode === share.shareCode ? { ...item, active: !share.active } : item,
      ));
      setMessage(share.active ? 'Share link paused.' : 'Share link activated.');
    } catch (err) {
      setError(`Unable to update share link: ${friendlyFirebaseError(err)}`);
    } finally {
      setBusyShareCode(null);
    }
  }

  async function deleteShare(share: LabShareLinkRecord) {
    const confirmed = window.confirm(
      `Delete "${share.experimentNumber}. ${share.experimentTitle}"? This will permanently remove this lab link and QR code.`,
    );
    if (!confirmed) return;

    setBusyShareCode(share.shareCode);
    setError('');
    setMessage('');
    try {
      await deleteLabShare(share.shareCode);
      setShares((current) => current.filter((item) => item.shareCode !== share.shareCode));
      if (selectedShareCode === share.shareCode) {
        setSelectedShareCode('');
        setQrDataUrl('');
      }
      setMessage('Lab share link deleted.');
    } catch (err) {
      setError(`Unable to delete lab share: ${friendlyFirebaseError(err)}`);
    } finally {
      setBusyShareCode(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">Share an Experiment</h2>
        <p className="mt-1 text-sm text-white/50">
          Create a link or QR code for students. The link opens this experiment and can be limited to one division.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void handleCreateShare();
          }}
          className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-5"
        >
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-white/50">
              Experiment
            </span>
            <select
              value={selectedExpId}
              onChange={(event) => {
                const experiment = EXPERIMENTS.find((item) => item.id === event.target.value);
                if (experiment) setSelectedExpId(experiment.id);
              }}
              className="w-full rounded-xl border border-white/15 bg-[#0a1628] px-3 py-3 text-sm text-white outline-none focus:border-[#00d4ff]"
            >
              {EXPERIMENTS.map((experiment) => (
                <option key={experiment.id} value={experiment.id}>
                  {experiment.number}. {experiment.title}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-white/50">
              Student division
            </span>
            <select
              value={restrictedSection}
              onChange={(event) => {
                const value = event.target.value;
                if (value === 'ALL') setRestrictedSection('ALL');
                else if (SECTIONS.includes(value as SectionCode)) setRestrictedSection(value as SectionCode);
              }}
              className="w-full rounded-xl border border-white/15 bg-[#0a1628] px-3 py-3 text-sm text-white outline-none focus:border-[#00d4ff]"
            >
              <option value="ALL">All divisions</option>
              {SECTIONS.map((section) => (
                <option key={section} value={section}>Division {section}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-white/50">
              Optional note
            </span>
            <input
              value={titleNote}
              onChange={(event) => setTitleNote(event.target.value.slice(0, 160))}
              maxLength={160}
              placeholder="For example: Division B — Thursday lab"
              className="w-full rounded-xl border border-white/15 bg-[#0a1628] px-3 py-3 text-sm text-white placeholder:text-white/30 outline-none focus:border-[#00d4ff]"
            />
          </label>

          <button
            type="submit"
            disabled={creating}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00d4ff] px-4 py-3 text-sm font-bold text-[#0a1628] transition-colors hover:bg-[#6be6ff] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <QrCode className="h-4 w-4" />}
            {creating ? 'Creating link…' : 'Create link and QR code'}
          </button>
        </form>

        <section className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-white">Your share links</h3>
            <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs text-white/50">
              {shares.length}
            </span>
          </div>

          {loadingShares ? (
            <div className="flex items-center gap-2 py-6 text-sm text-white/50">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading share links…
            </div>
          ) : shares.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/15 px-4 py-6 text-center text-sm text-white/40">
              No share links yet. Choose an experiment and create one.
            </p>
          ) : (
            <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {shares.map((share) => (
                <div
                  key={share.shareCode}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-3 ${
                    selectedShareCode === share.shareCode
                      ? 'border-[#00d4ff]/40 bg-[#00d4ff]/5'
                      : 'border-white/10 bg-black/10'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void showShareCode(share)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="block truncate text-sm font-medium text-white">
                      {share.experimentNumber}. {share.experimentTitle}
                    </span>
                    <span className="mt-1 block text-xs text-white/45">
                      {share.restrictedSection === 'ALL' ? 'All divisions' : `Division ${share.restrictedSection}`}
                      {share.titleNote ? ` · ${share.titleNote}` : ''}
                    </span>
                    <span className={`mt-1 inline-block text-xs ${share.active ? 'text-green-300' : 'text-amber-300'}`}>
                      {share.active ? 'Active' : 'Paused'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void changeShareStatus(share)}
                    disabled={busyShareCode === share.shareCode}
                    aria-label={share.active ? 'Pause share link' : 'Activate share link'}
                    title={share.active ? 'Pause link' : 'Activate link'}
                    className="shrink-0 rounded-lg border border-white/15 p-2 text-white/60 transition-colors hover:border-[#00d4ff]/50 hover:text-[#00d4ff] disabled:opacity-50"
                  >
                    {busyShareCode === share.shareCode
                      ? <Loader2 className="h-4 w-4 animate-spin" />
                      : <Power className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteShare(share)}
                    disabled={busyShareCode === share.shareCode}
                    aria-label={`Delete ${share.experimentNumber}. ${share.experimentTitle} lab link`}
                    title="Delete lab"
                    className="shrink-0 rounded-lg border border-white/15 p-2 text-white/60 transition-colors hover:border-red-400/50 hover:bg-red-500/10 hover:text-red-300 disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {selectedShare && (
            <div className="mt-5 border-t border-white/10 pt-5">
              <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                <div className="shrink-0 rounded-xl bg-white p-2">
                  {qrDataUrl ? (
                    <img src={qrDataUrl} alt={`QR code for ${selectedShare.experimentTitle}`} className="h-40 w-40" />
                  ) : (
                    <div className="flex h-40 w-40 items-center justify-center text-xs text-slate-500">
                      <Loader2 className="h-5 w-5 animate-spin" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-white/50">Student link</p>
                  <p className="break-all rounded-lg border border-white/10 bg-black/20 p-3 font-mono text-xs text-[#00d4ff]">
                    {shareUrl}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void copyShareUrl()}
                      className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10"
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy link
                    </button>
                    {qrDataUrl && (
                      <a
                        href={qrDataUrl}
                        download={`pccoer-${selectedShare.shareCode}-qr.png`}
                        className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10"
                      >
                        <QrCode className="h-3.5 w-3.5" /> Download QR
                      </a>
                    )}
                    <a
                      href={shareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10"
                    >
                      <Link2 className="h-3.5 w-3.5" /> Open link
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</p>}
      {message && <p role="status" className="rounded-xl border border-green-400/30 bg-green-500/10 px-4 py-3 text-sm text-green-200">{message}</p>}
    </div>
  );
}

// ─── Tab: Register Student ────────────────────────────────────────────────────

function RegisterTab() {
  const [manualName, setManualName] = useState('');
  const [manualErp, setManualErp] = useState('');
  const [manualSection, setManualSection] = useState<SectionCode>('A');
  const [manualLoading, setManualLoading] = useState(false);
  const [manualMessage, setManualMessage] = useState('');
  const [manualError, setManualError] = useState('');

  const [division, setDivision] = useState<SectionCode | ''>('');
  const [rows, setRows] = useState<Array<ParsedStudentRosterEntry & { saved?: boolean; error?: string }>>([]);
  const [parsing, setParsing] = useState(false);
  const [savingRows, setSavingRows] = useState(false);
  const [importError, setImportError] = useState('');
  const [importSummary, setImportSummary] = useState('');

  const erpCounts = rows.reduce<Record<string, number>>((counts, row) => {
    counts[row.erp] = (counts[row.erp] ?? 0) + 1;
    return counts;
  }, {});
  const duplicateErps = new Set(
    Object.entries(erpCounts).filter(([, count]) => count > 1).map(([erp]) => erp),
  );

  async function handlePdfSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setRows([]);
    setImportError('');
    setImportSummary('');
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setImportError('Choose a PDF file.');
      return;
    }

    setParsing(true);
    try {
      const entries = await extractStudentRosterFromPdf(file);
      setRows(entries);
    } catch (err) {
      setImportError(friendlyFirebaseError(err));
    } finally {
      setParsing(false);
    }
  }

  function updateName(index: number, studentName: string) {
    setRows((current) =>
      current.map((row, rowIndex) =>
        rowIndex === index ? { ...row, studentName, error: undefined } : row,
      ),
    );
    setImportSummary('');
  }

  async function saveImportedRows() {
    if (!division) {
      setImportError('Select the class division for this roster before saving.');
      return;
    }
    const invalidRow = rows.find((row) => !row.saved && !row.studentName.trim());
    if (invalidRow) {
      setImportError(`Enter a name for ${invalidRow.erp} before importing.`);
      return;
    }
    if (duplicateErps.size > 0) {
      setImportError('The PDF contains duplicate PRNs. Correct the duplicate rows before importing.');
      return;
    }

    const pending = rows.filter((row) => !row.saved);
    if (pending.length === 0) return;
    const selectedDivision = division;
    setSavingRows(true);
    setImportError('');
    setImportSummary('');
    let imported = 0;
    let failed = 0;

    for (let start = 0; start < pending.length; start += 5) {
      const group = pending.slice(start, start + 5);
      const results: Array<{ erp: string; saved: boolean; error?: string }> = await Promise.all(
        group.map(async (row) => {
          const parsed = parseErp(row.erp);
          if (!parsed.valid) return { erp: row.erp, saved: false, error: 'Invalid ERP / PRN format.' };
          try {
            await addSingleStudentToRoster({
              department: parsed.department,
              batchYear: parsed.batchYear,
              rollNo: parsed.rollNo,
              section: selectedDivision,
              studentName: row.studentName.trim(),
            });
            return { erp: row.erp, saved: true };
          } catch (err) {
            return { erp: row.erp, saved: false, error: friendlyFirebaseError(err) };
          }
        }),
      );
      for (const result of results) {
        if (result.saved) imported += 1;
        else failed += 1;
      }
      setRows((current) =>
        current.map((row) => {
          const result = results.find((item) => item.erp === row.erp);
          return result ? { ...row, saved: result.saved, error: result.error } : row;
        }),
      );
      setImportSummary(`Imported ${imported} of ${pending.length}; ${failed} need attention.`);
    }
    setSavingRows(false);
  }

  async function handleManualSubmit(event: React.FormEvent) {
    event.preventDefault();
    setManualLoading(true);
    setManualMessage('');
    setManualError('');
    if (!manualName.trim()) {
      setManualError('Enter the student name.');
      setManualLoading(false);
      return;
    }
    const parsed = parseErp(manualErp);
    if (!parsed.valid) {
      setManualError('Enter a valid PRN, for example CO26PCR0340.');
      setManualLoading(false);
      return;
    }
    try {
      await addSingleStudentToRoster({
        department: parsed.department,
        batchYear: parsed.batchYear,
        rollNo: parsed.rollNo,
        section: manualSection,
        studentName: manualName.trim(),
      });
      setManualMessage(`Registered ${parsed.erp}. The initial password is the ERP / PRN.`);
      setManualName('');
      setManualErp('');
    } catch (err) {
      setManualError(friendlyFirebaseError(err));
    } finally {
      setManualLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <section className="space-y-5 rounded-2xl border border-white/10 bg-white/5 p-6">
        <div>
          <h3 className="text-base font-semibold text-white">Import Students from PDF</h3>
          <p className="mt-1 text-xs text-white/50">
            Select the class division, upload a searchable roll-call PDF, review the extracted names, then import.
            The PDF is processed locally in your browser.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
          <div>
            <label htmlFor="roster-section" className="mb-1.5 block text-xs uppercase tracking-wider text-white/50">
              Class Division
            </label>
            <select
              id="roster-section"
              value={division}
              onChange={(event) => setDivision(event.target.value as SectionCode | '')}
              disabled={parsing || savingRows || rows.some((row) => row.saved)}
              className="w-full rounded-xl border border-white/20 bg-[#0d1f3c] px-4 py-2.5 text-sm text-white focus:border-[#00d4ff] focus:outline-none"
            >
              <option value="">Select a division…</option>
              {SECTIONS.map((value) => <option key={value} value={value}>Division {value}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="roster-pdf" className="mb-1.5 block text-xs uppercase tracking-wider text-white/50">
              Roll-Call PDF
            </label>
            <input
              id="roster-pdf"
              type="file"
              accept="application/pdf,.pdf"
              onChange={handlePdfSelected}
              disabled={parsing || savingRows}
              className="block w-full rounded-xl border border-white/20 bg-white/5 px-4 py-2 text-sm text-white file:mr-3 file:rounded-lg file:border-0 file:bg-[#00d4ff] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#0a1628] disabled:opacity-50"
            />
            <p className="mt-1.5 text-[11px] text-white/35">Searchable/text-based PDFs only; scanned images need OCR.</p>
          </div>
        </div>

        {parsing && (
          <p className="flex items-center gap-2 text-sm text-[#00d4ff]">
            <Loader2 className="h-4 w-4 animate-spin" /> Reading PDF…
          </p>
        )}
        {importError && <p role="alert" className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">{importError}</p>}
        {importSummary && <p role="status" className="text-sm text-green-300">{importSummary}</p>}
        {duplicateErps.size > 0 && (
          <p role="alert" className="text-sm text-amber-300">
            Duplicate PRNs found: {Array.from(duplicateErps).join(', ')}. Remove or correct duplicate rows before saving.
          </p>
        )}

        {rows.length > 0 && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-medium text-white">
                Review {rows.length} extracted student{rows.length === 1 ? '' : 's'}
                {division ? ` — assigned to Division ${division}` : ' — select a division before saving'}
              </p>
              <button
                type="button"
                onClick={saveImportedRows}
                disabled={!division || savingRows || duplicateErps.size > 0 || rows.every((row) => row.saved)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#00d4ff] px-4 py-2 text-sm font-semibold text-[#0a1628] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {savingRows ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
                {savingRows ? 'Importing…' : 'Save Students'}
              </button>
            </div>
            <div className="max-h-[28rem] overflow-auto rounded-xl border border-white/10">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-[#0d1f3c] text-left text-xs uppercase tracking-wider text-white/45">
                  <tr>
                    <th className="px-4 py-3">PRN / ERP</th>
                    <th className="px-4 py-3">Student Name (editable)</th>
                    <th className="px-4 py-3">Result</th>
                    <th className="px-4 py-3"><span className="sr-only">Remove</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={`${row.erp}-${index}`} className="border-t border-white/5">
                      <td className="whitespace-nowrap px-4 py-2 font-mono text-xs text-[#00d4ff]">{row.erp}</td>
                      <td className="min-w-64 px-4 py-2">
                        <input
                          aria-label={`Student name for ${row.erp}`}
                          value={row.studentName}
                          onChange={(event) => updateName(index, event.target.value)}
                          disabled={row.saved || savingRows}
                          maxLength={120}
                          className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white disabled:opacity-60"
                        />
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-xs">
                        {row.saved ? <span className="text-green-300">Saved</span> : row.error ? <span className="text-red-300">{row.error}</span> : <span className="text-white/35">Ready</span>}
                      </td>
                      <td className="px-4 py-2 text-right">
                        <button
                          type="button"
                          aria-label={`Remove ${row.erp} from import`}
                          onClick={() => setRows((current) => current.filter((_, rowIndex) => rowIndex !== index))}
                          disabled={row.saved || savingRows}
                          className="rounded-lg p-2 text-white/40 hover:bg-red-500/10 hover:text-red-300 disabled:opacity-30"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <form onSubmit={handleManualSubmit} className="space-y-5 rounded-2xl border border-white/10 bg-white/5 p-6">
        <div>
          <h3 className="text-base font-semibold text-white">Register One Student</h3>
          <p className="mt-1 text-xs text-white/50">For individual additions, the initial password is the student’s ERP / PRN.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="manual-student-name" className="mb-1.5 block text-xs uppercase tracking-wider text-white/50">Full Name</label>
            <input id="manual-student-name" required maxLength={120} value={manualName} onChange={(event) => setManualName(event.target.value)} className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm text-white focus:border-[#00d4ff] focus:outline-none" />
          </div>
          <div>
            <label htmlFor="manual-student-erp" className="mb-1.5 block text-xs uppercase tracking-wider text-white/50">ERP / PRN</label>
            <input id="manual-student-erp" required value={manualErp} onChange={(event) => setManualErp(event.target.value.toUpperCase())} placeholder="CO26PCR0340" className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 font-mono text-sm text-white placeholder-white/30 focus:border-[#00d4ff] focus:outline-none" />
          </div>
          <div>
            <label htmlFor="manual-student-section" className="mb-1.5 block text-xs uppercase tracking-wider text-white/50">Division</label>
            <select id="manual-student-section" value={manualSection} onChange={(event) => setManualSection(event.target.value as SectionCode)} className="w-full rounded-xl border border-white/20 bg-[#0d1f3c] px-4 py-2.5 text-sm text-white focus:border-[#00d4ff] focus:outline-none">
              {SECTIONS.map((value) => <option key={value} value={value}>Division {value}</option>)}
            </select>
          </div>
        </div>
        {manualError && <p role="alert" className="text-sm text-red-300">{manualError}</p>}
        {manualMessage && <p role="status" className="text-sm text-green-300">{manualMessage}</p>}
        <button type="submit" disabled={manualLoading} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#ffd700] to-[#e6b800] px-5 py-2.5 text-sm font-semibold text-[#0a1628] disabled:opacity-50">
          {manualLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
          Register Student
        </button>
      </form>
    </div>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────

export function TeacherDashboard({ onLogout, adminUid }: { onLogout: () => void; adminUid: string }) {
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [activities, setActivities] = useState<ActivityDoc[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<StudentProfile | null>(null);
  const [editingStudent, setEditingStudent] = useState<StudentProfile | null>(null);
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

  // Telemetry across the whole roster — read from the same source the lab writes
  // (students/{erp}/experiments + students/{erp}/actions). Refreshes on roster
  // changes and on a light interval so freshly recorded observations appear.
  useEffect(() => {
    if (students.length === 0) {
      setActivities([]);
      return;
    }
    let cancelled = false;
    const erps = students.map((s) => s.erpNumber);
    const load = async () => {
      const { experiments, actions } = await fetchStudentsTelemetry(erps);
      if (!cancelled) setActivities(toActivityDocs(experiments, actions));
    };
    void load();
    const interval = window.setInterval(load, 30000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [students]);

  // Live telemetry for the selected student (detail side panel)
  useEffect(() => {
    if (!selectedStudent) {
      setStudentActivities([]);
      panelOpenRef.current = false;
      return;
    }
    panelOpenRef.current = true;
    const unsub = subscribeStudentTelemetry(
      selectedStudent.erpNumber,
      ({ experiments, actions }) => {
        setStudentActivities(toActivityDocs(experiments, actions));
      },
      (err) => {
        setDataError(`Unable to load this student's activity: ${friendlyFirebaseError(err)}`);
      },
    );
    return unsub;
  }, [selectedStudent]);

  const TAB_CONFIG: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'students', label: 'Students', icon: <Users className="w-4 h-4" /> },
    { id: 'experiments', label: 'Experiments', icon: <FlaskConical className="w-4 h-4" /> },
    { id: 'share', label: 'Share Lab', icon: <QrCode className="w-4 h-4" /> },
    { id: 'register', label: 'Register Student', icon: <UserPlus className="w-4 h-4" /> },
  ];

  function applyStudentUpdate(updatedStudent: StudentProfile) {
    setStudents((current) =>
      current.map((student) =>
        student.erpNumber === updatedStudent.erpNumber ? updatedStudent : student,
      ),
    );
    setSelectedStudent((current) =>
      current?.erpNumber === updatedStudent.erpNumber ? updatedStudent : current,
    );
  }

  async function deleteStudent(student: StudentProfile) {
    await removeStudentFromRoster(student.erpNumber);
    setStudents((current) =>
      current.filter((entry) => entry.erpNumber !== student.erpNumber),
    );
    setSelectedStudent((current) =>
      current?.erpNumber === student.erpNumber ? null : current,
    );
    setEditingStudent((current) =>
      current?.erpNumber === student.erpNumber ? null : current,
    );
    setStudentActivities([]);
  }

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
        {activeTab === 'share' && <ShareLabTab adminUid={adminUid} />}
        {activeTab === 'register' && <RegisterTab />}
      </main>

      {/* Student detail side panel */}
      <StudentDetailPanel
        student={selectedStudent}
        activities={studentActivities}
        onClose={() => setSelectedStudent(null)}
        onEdit={() => selectedStudent && setEditingStudent(selectedStudent)}
        onStudentUpdated={applyStudentUpdate}
        onDelete={deleteStudent}
      />
      {editingStudent && (
        <EditStudentDialog
          student={editingStudent}
          onClose={() => setEditingStudent(null)}
          onSaved={(updatedStudent) => {
            applyStudentUpdate(updatedStudent);
            setEditingStudent(null);
          }}
        />
      )}
    </div>
  );
}
