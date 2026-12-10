import { collection, onSnapshot, Timestamp } from 'firebase/firestore';
import {
  Activity,
  Beaker,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Database,
  ExternalLink,
  FileUp,
  FlaskConical,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Pencil,
  Power,
  QrCode,
  Save,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { Fragment, useEffect, useState } from 'react';
import { EXPERIMENTS } from '../data/experiments';
import { db } from '../firebase';
import {
  addBatchStudentsToRoster,
  addSingleStudentToRoster,
  createLabShareLink,
  deleteLabShare,
  fetchStudentsTelemetry,
  removeStudentFromRoster,
  seedSampleComputerRoster,
  subscribeLabShares,
  subscribeStudentTelemetry,
  toggleLabShareActive,
  updateStudentDetailsByTeacher,
  updateStudentPasswordByTeacher,
  updateTeacherProfile,
} from '../services/labPersistence';
import type {
  AuthSession,
  LabShareLinkRecord,
  SectionCode,
  StudentActionLogRecord,
  StudentExperimentProgressRecord,
  StudentProfile,
} from '../types/portal';
import {
  DEFAULT_BATCH_YEAR,
  DEPARTMENTS,
  parseErp,
  SECTIONS,
  TEACHER_SUBJECTS,
} from '../utils/erp';
import { extractStudentRosterFromPdf, type ParsedStudentRosterEntry } from '../utils/studentRosterPdf';

interface TeacherDashboardProps {
  teacherSession: AuthSession;
  onUpdateTeacherSession: (partial: Partial<AuthSession>) => void;
  onOpenLabBench: () => void;
  onOpenManual: () => void;
  adminUid: string;
}

interface ActivityDoc {
  id: string;
  erpNumber: string;
  experimentId: string;
  action: string;
  method?: string;
  summary?: string;
  details: Record<string, unknown>;
  timestamp: Timestamp | null;
}

type TabId = 'overview' | 'students' | 'experiments' | 'share' | 'register';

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
    const code = String((err as { code: string }).code);
    if (code === 'auth/weak-password') return 'Password must be at least 6 characters.';
    if (code === 'auth/network-request-failed') return 'Network error. Check your internet connection.';
    if (code === 'permission-denied' || code === 'firestore/permission-denied') {
      return 'Firestore access was denied. Sign in with an administrator account and verify database rules.';
    }
  }
  const msg = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  if (msg.toLowerCase().includes('permission')) {
    return 'Firestore access was denied. Sign in with an administrator account and verify database rules.';
  }
  return msg || 'Unknown error';
}

function normalizeStudentProfile(id: string, data: Record<string, unknown>): StudentProfile {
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
    section: typeof data.section === 'string' ? data.section : 'A',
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
    lastLogin: data.updatedAt ?? data.lastLogin,
    usingDefaultPassword: Boolean(data.usingDefaultPassword ?? true),
  };
}

function expShortTitle(id: string): string {
  return EXPERIMENTS.find((e) => e.id === id)?.shortTitle ?? id;
}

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
        method: 'console_ui',
        summary: `Recorded observation #${idx + 1}`,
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
      method: act.method,
      summary: act.summary,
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

function actionTagClass(action: string): string {
  switch (action) {
    case 'recorded_observation':
    case 'reading_recorded':
      return 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300';
    case 'pipette':
    case 'drag_drop':
      return 'border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300';
    case 'valve_control':
    case 'instrument':
      return 'border-indigo-300 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300';
    default:
      return 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300';
  }
}

function DetailTable({ details }: { details: Record<string, unknown> }) {
  const entries = Object.entries(details);
  if (entries.length === 0) {
    return <p className="text-xs text-slate-400 dark:text-slate-500 italic">No recorded details.</p>;
  }
  return (
    <table className="w-full text-xs border-collapse">
      <thead>
        <tr className="border-b border-slate-200 dark:border-slate-800">
          <th className="text-left py-1.5 px-2 text-slate-500 dark:text-slate-400 font-mono uppercase text-[10px] w-2/5">
            Parameter
          </th>
          <th className="text-left py-1.5 px-2 text-slate-500 dark:text-slate-400 font-mono uppercase text-[10px]">
            Value
          </th>
        </tr>
      </thead>
      <tbody>
        {entries.map(([k, v]) => (
          <tr key={k} className="border-b border-slate-100 dark:border-slate-800/80">
            <td className="py-1.5 px-2 font-mono text-sky-700 dark:text-sky-400 align-top">{k}</td>
            <td className="py-1.5 px-2 font-mono tabular-nums text-slate-800 dark:text-slate-200 break-all">
              {typeof v === 'object' ? JSON.stringify(v) : String(v ?? '')}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ─── Faculty Profile Editor Modal ─────────────────────────────────────────────

interface FacultyProfileModalProps {
  session: AuthSession;
  onClose: () => void;
  onSaved: (updated: Partial<AuthSession>) => void;
}

function FacultyProfileModal({ session, onClose, onSaved }: FacultyProfileModalProps) {
  const [name, setName] = useState(session.displayName || '');
  const [subject, setSubject] = useState(session.subject || TEACHER_SUBJECTS[0]);
  const [department, setDepartment] = useState(session.department || 'CO');
  const [divisions, setDivisions] = useState<SectionCode[]>(
    session.divisions && session.divisions.length > 0 ? session.divisions : ['A'],
  );
  const [secretCodeIfLegacy, setSecretCodeIfLegacy] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const toggleDiv = (div: SectionCode) => {
    setError('');
    setDivisions((prev) =>
      prev.includes(div) ? (prev.length > 1 ? prev.filter((d) => d !== div) : prev) : [...prev, div],
    );
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const updated = await updateTeacherProfile({
        uid: session.uid,
        name,
        subject,
        divisions,
        department,
        secretCodeIfLegacy: secretCodeIfLegacy.trim() || undefined,
      });
      onSaved({
        displayName: updated.name,
        subject: updated.subject,
        divisions: updated.divisions,
        department: updated.department,
        needsProfileCompletion: false,
      });
    } catch (err) {
      setError(friendlyFirebaseError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-faculty-title"
        onSubmit={handleSubmit}
        className="w-full max-w-lg space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h2 id="edit-faculty-title" className="text-base font-bold text-slate-900 dark:text-white">
              Faculty Profile &amp; Divisions
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{session.email}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close faculty editor"
            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Faculty Name</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Department</span>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              <option value="Applied Sciences">Applied Sciences</option>
              {DEPARTMENTS.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.code} — {d.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Subject Taught</span>
          <input
            type="text"
            required
            list="faculty-edit-subjects"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600"
          />
          <datalist id="faculty-edit-subjects">
            {TEACHER_SUBJECTS.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </label>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700 dark:text-slate-300">Divisions Taught (A–J)</span>
            <span className="font-mono text-sky-700 dark:text-sky-400">{divisions.join(', ')}</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {SECTIONS.map((div) => {
              const selected = divisions.includes(div);
              return (
                <button
                  key={div}
                  type="button"
                  onClick={() => toggleDiv(div)}
                  className={`py-1.5 rounded-md text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-sky-700 border-sky-700 text-white'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Div {div}
                </button>
              );
            })}
          </div>
        </div>

        {session.needsProfileCompletion && (
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Faculty Registration Code (if updating legacy profile)
            </span>
            <input
              type="password"
              value={secretCodeIfLegacy}
              onChange={(e) => setSecretCodeIfLegacy(e.target.value)}
              placeholder="Enter department code if prompted"
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </label>
        )}

        {error && (
          <p role="alert" className="rounded-md border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>Save Profile</span>
          </button>
        </div>
      </form>
    </div>
  );
}

// ─── Student Detail Slide-Over Panel ──────────────────────────────────────────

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

  const [newPassword, setNewPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');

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
    setNewPassword('');
    setPasswordMessage('');
    setPasswordError('');
    setConfirmDelete(false);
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

  async function handleUpdatePassword(resetToDefault: boolean) {
    if (!student) return;
    if (!resetToDefault && newPassword.trim().length < 6) {
      setPasswordError('Custom password must be at least 6 characters.');
      return;
    }
    setPasswordSaving(true);
    setPasswordError('');
    setPasswordMessage('');
    try {
      const res = await updateStudentPasswordByTeacher({
        erp: student.erpNumber,
        newPassword: resetToDefault ? undefined : newPassword.trim(),
      });
      onStudentUpdated({ ...student, usingDefaultPassword: res.usingDefaultPassword });
      setNewPassword('');
      setPasswordMessage(
        res.usingDefaultPassword
          ? 'Reset student credentials to initial faculty assignment.'
          : 'Custom student password updated.',
      );
    } catch (err) {
      setPasswordError(friendlyFirebaseError(err));
    } finally {
      setPasswordSaving(false);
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
      <div
        className={`fixed inset-0 bg-slate-950/50 backdrop-blur-xs z-40 transition-opacity duration-200 ${
          isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
      />

      <div
        className={`fixed top-0 right-0 h-full w-full max-w-[500px] bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 z-50 flex flex-col transition-transform duration-200 shadow-2xl ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {student && (
          <>
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                  {student.name || student.erpNumber}
                </h2>
                <p className="text-xs font-mono text-sky-700 dark:text-sky-400 mt-0.5">
                  {student.erpNumber.toUpperCase()} · Division {student.section} · Roll {student.rollNumber || '—'}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onEdit}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit</span>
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
                  className="p-1.5 rounded-md border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close student details"
                  className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto lab-scroll px-6 py-5 space-y-6">
              {/* 01 Profile Summary */}
              <section className="space-y-2.5">
                <h3 className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
                  01 · Student Profile
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: 'ERP Identifier', value: student.erpNumber.toUpperCase(), mono: true },
                    { label: 'Batch Year', value: student.year ? `20${student.year}` : '—', mono: true },
                    { label: 'Last Synced', value: fmt(student.lastLogin as Timestamp | null), mono: false },
                    {
                      label: 'Password Status',
                      value: student.usingDefaultPassword ? 'Faculty Initial' : 'Custom Password',
                      mono: false,
                    },
                  ].map(({ label, value, mono }) => (
                    <div
                      key={label}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3"
                    >
                      <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-slate-400 mb-1">
                        {label}
                      </div>
                      <div className={`text-xs font-semibold text-slate-900 dark:text-white break-all ${mono ? 'font-mono' : ''}`}>
                        {value || '—'}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 02 Division & Password Management */}
              <section className="space-y-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4">
                <h3 className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
                  02 · Division &amp; Access Management
                </h3>
                <div className="space-y-1.5">
                  <label htmlFor="student-division" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Reassign Division (A–J)
                  </label>
                  <div className="flex gap-2">
                    <select
                      id="student-division"
                      value={selectedSection}
                      onChange={(e) => {
                        setSelectedSection(e.target.value as SectionCode);
                        setSectionMessage('');
                        setSectionError('');
                      }}
                      disabled={sectionSaving}
                      className="min-w-0 flex-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                    >
                      {SECTIONS.map((sec) => (
                        <option key={sec} value={sec}>
                          Division {sec}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={changeStudentSection}
                      disabled={sectionSaving || selectedSection === student.section}
                      className="rounded-md bg-sky-700 hover:bg-sky-800 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
                    >
                      {sectionSaving ? 'Saving…' : 'Update'}
                    </button>
                  </div>
                  {sectionError && <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{sectionError}</p>}
                  {sectionMessage && <p role="status" className="text-xs text-emerald-700 dark:text-emerald-400">{sectionMessage}</p>}
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
                  <label htmlFor="student-custom-pw" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Credential Action (Set Custom or Reset Initial)
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="student-custom-pw"
                      type="password"
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        setPasswordError('');
                        setPasswordMessage('');
                      }}
                      placeholder="New password (min 6 chars)"
                      className="min-w-0 flex-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      disabled={passwordSaving}
                      onClick={() => void handleUpdatePassword(false)}
                      className="rounded-md bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer whitespace-nowrap"
                    >
                      Set Custom
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={passwordSaving}
                    onClick={() => void handleUpdatePassword(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline cursor-pointer disabled:opacity-40"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Reset to Initial Assignment</span>
                  </button>
                  {passwordError && <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{passwordError}</p>}
                  {passwordMessage && <p role="status" className="text-xs text-emerald-700 dark:text-emerald-400">{passwordMessage}</p>}
                </div>
              </section>

              {/* 03 Experiment Progress */}
              <section className="space-y-2.5">
                <h3 className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
                  03 · Experiment Progress
                </h3>
                <div className="space-y-2">
                  {EXPERIMENTS.map((exp) => {
                    const count = activities.filter(
                      (a) => a.experimentId === exp.id && a.action === 'recorded_observation',
                    ).length;
                    const pct = Math.min((count / 4) * 100, 100);
                    const label = count >= 2 ? 'Completed' : count === 1 ? 'In Progress' : 'Not Started';
                    const cls =
                      count >= 2
                        ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                        : count === 1
                        ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400';
                    return (
                      <div
                        key={exp.id}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                            {exp.number} · {exp.shortTitle}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {count} obs
                            </span>
                            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${cls}`}>
                              {label}
                            </span>
                          </div>
                        </div>
                        <div className="h-1.5 rounded-sm bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-sky-600 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 04 Observation Records Accordion */}
              <section className="space-y-2.5">
                <h3 className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
                  04 · Observation Readings
                </h3>
                {EXPERIMENTS.every(
                  (exp) =>
                    activities.filter((a) => a.experimentId === exp.id && a.action === 'recorded_observation')
                      .length === 0,
                ) ? (
                  <p className="text-xs text-slate-400 dark:text-slate-500">No readings recorded yet.</p>
                ) : (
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
                          className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() => toggleObs(exp.id)}
                            className="w-full flex items-center justify-between px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          >
                            <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                              {exp.number} · {exp.shortTitle}
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums">
                                {expObs.length} rows
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                              )}
                            </div>
                          </button>
                          {isExpanded && (
                            <div className="p-3 space-y-2.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
                              {expObs.map((obs) => (
                                <div
                                  key={obs.id}
                                  className="rounded-md border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 p-2.5 overflow-x-auto"
                                >
                                  <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500 mb-1.5">
                                    {fmt(obs.timestamp)}
                                  </div>
                                  <DetailTable details={obs.details} />
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* 05 Bench & Console Action Log */}
              <section className="space-y-2.5">
                <h3 className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
                  05 · Bench &amp; Console Timeline ({activities.length})
                </h3>
                {activities.length === 0 ? (
                  <p className="text-xs text-slate-400 dark:text-slate-500">No actions recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {activities.slice(0, 60).map((act) => (
                      <div
                        key={act.id}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 px-3.5 py-2.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded border ${actionTagClass(act.action)}`}>
                            {act.action}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
                            {fmt(act.timestamp)}
                          </span>
                        </div>
                        <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                          {act.summary || expShortTitle(act.experimentId)}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                          {expShortTitle(act.experimentId)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </div>

      {confirmDelete && student && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/75 p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-student-title"
            className="w-full max-w-md space-y-4 rounded-xl border border-rose-300 dark:border-rose-900 bg-white dark:bg-slate-900 p-6 shadow-2xl"
          >
            <div>
              <h2 id="delete-student-title" className="text-base font-bold text-rose-700 dark:text-rose-300">
                Permanently Delete Student?
              </h2>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                This removes the roster/login, session vault, experiments, and action history for{' '}
                <strong>{student.name || student.erpNumber}</strong>. This action cannot be undone.
              </p>
            </div>
            <label htmlFor="confirm-delete-erp" className="block text-xs text-slate-600 dark:text-slate-400">
              Type <span className="font-mono font-semibold text-slate-900 dark:text-white">{student.erpNumber.toUpperCase()}</span> to confirm:
            </label>
            <input
              id="confirm-delete-erp"
              autoFocus
              value={deleteConfirmation}
              onChange={(e) => setDeleteConfirmation(e.target.value)}
              disabled={deleteSaving}
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
            {deleteError && <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{deleteError}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                disabled={deleteSaving}
                className="rounded-md border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={deleteSelectedStudent}
                disabled={deleteSaving || deleteConfirmation.trim().toUpperCase() !== student.erpNumber.toUpperCase()}
                className="inline-flex items-center gap-1.5 rounded-md bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
              >
                {deleteSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                <span>Delete Permanently</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ─── Edit Student Dialog ──────────────────────────────────────────────────────

function EditStudentDialog({
  student,
  onClose,
  onSaved,
}: {
  student: StudentProfile;
  onClose: () => void;
  onSaved: (student: StudentProfile) => void;
}) {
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
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-student-title"
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h2 id="edit-student-title" className="text-base font-bold text-slate-900 dark:text-white">
              Edit Student Details
            </h2>
            <p className="mt-0.5 font-mono text-xs text-sky-700 dark:text-sky-400">
              {student.erpNumber.toUpperCase()}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit form"
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-1">
          <label htmlFor="edit-student-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Student Name
          </label>
          <input
            id="edit-student-name"
            autoFocus
            required
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="edit-student-section" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Division (A–J)
          </label>
          <select
            id="edit-student-section"
            value={section}
            onChange={(e) => setSection(e.target.value as SectionCode)}
            className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600"
          >
            {SECTIONS.map((value) => (
              <option key={value} value={value}>
                Division {value}
              </option>
            ))}
          </select>
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          ERP number is immutable because it links directly to student telemetry records.
        </p>
        {error && (
          <p role="alert" className="rounded-md border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-md border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || !name.trim()}
            className="inline-flex items-center gap-1.5 rounded-md bg-sky-700 hover:bg-sky-800 px-4 py-2 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>Save Changes</span>
          </button>
        </div>
      </form>
    </div>
  );
}

// ─── Tab 01: Overview & Faculty Profile ───────────────────────────────────────

function OverviewTab({
  teacherSession,
  students,
  activities,
  onEditProfile,
  onSelectDivision,
  onSeedSampleRoster,
}: {
  teacherSession: AuthSession;
  students: StudentProfile[];
  activities: ActivityDoc[];
  onEditProfile: () => void;
  onSelectDivision: (div: SectionCode) => void;
  onSeedSampleRoster: () => Promise<void>;
}) {
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState('');

  const activeToday = students.filter((s) => isToday(s.lastLogin)).length;
  const totalObs = activities.filter((a) => a.action === 'recorded_observation').length;

  const sectionStats = SECTIONS.map((sec) => {
    const inSec = students.filter((s) => s.section === sec);
    const activeTodaySec = inSec.filter((s) => isToday(s.lastLogin)).length;
    return { sec, count: inSec.length, activeToday: activeTodaySec };
  });

  const expObsCounts = EXPERIMENTS.map((exp) => ({
    exp,
    count: activities.filter(
      (a) => a.experimentId === exp.id && a.action === 'recorded_observation',
    ).length,
  }));

  const sorted = [...activities]
    .filter((a) => a.timestamp !== null)
    .sort((x, y) => (y.timestamp?.toMillis() ?? 0) - (x.timestamp?.toMillis() ?? 0))
    .slice(0, 12);

  async function handleSeed() {
    setSeeding(true);
    setSeedMessage('');
    try {
      await onSeedSampleRoster();
      setSeedMessage('Sample division students added or verified.');
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="space-y-7">
      {/* Section 01: Faculty Profile */}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
            01 · Faculty Profile &amp; Teaching Assignment
          </h2>
          {students.length === 0 && (
            <button
              type="button"
              onClick={() => void handleSeed()}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
            >
              {seeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />}
              <span>Populate Sample Roster</span>
            </button>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {teacherSession.displayName || 'Faculty Administrator'}
              </h3>
              <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                · {teacherSession.subject || 'Subject Not Assigned'}
              </span>
            </div>
            <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
              Department: {teacherSession.department || 'Applied Sciences'} · Assigned Divisions:{' '}
              {teacherSession.divisions && teacherSession.divisions.length > 0
                ? teacherSession.divisions.join(', ')
                : 'All (A–J)'}
              {teacherSession.email ? ` · ${teacherSession.email}` : ''}
            </div>
            {seedMessage && (
              <p className="text-xs text-emerald-700 dark:text-emerald-400 pt-1">{seedMessage}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onEditProfile}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer shrink-0"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Edit Faculty Profile</span>
          </button>
        </div>
      </section>

      {/* Section 02: Telemetry KPI Grid */}
      <section className="space-y-2.5">
        <h2 className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
          02 · Laboratory Assessment Metrics
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Registered Students', value: students.length, Icon: Users },
            { label: 'Active Today', value: activeToday, Icon: Activity },
            { label: 'Total Lab Actions', value: activities.length, Icon: Clock },
            { label: 'Captured Readings', value: totalObs, Icon: Beaker },
          ].map(({ label, value, Icon }) => (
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

      {/* Section 03: Divisions A–J Coverage */}
      <section className="space-y-2.5">
        <h2 className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
          03 · Divisions A–J Coverage Matrix
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2.5">
          {sectionStats.map(({ sec, count, activeToday: at }) => {
            const isAssigned = teacherSession.divisions?.includes(sec);
            return (
              <button
                key={sec}
                type="button"
                onClick={() => onSelectDivision(sec)}
                className={`text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                  isAssigned
                    ? 'border-sky-300 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/30 hover:border-sky-500'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-400 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-mono font-bold text-sky-800 dark:text-sky-300">
                    Div {sec}
                  </span>
                  {isAssigned && <UserCheck className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />}
                </div>
                <div className="mt-1.5 text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                  {count}
                </div>
                <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                  {at} active
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 04: Practical Completion Matrix */}
      <section className="space-y-2.5">
        <h2 className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
          04 · Practical Observation Volume (Exp 01–10)
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {expObsCounts.map(({ exp, count }) => (
            <div
              key={exp.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 space-y-1"
            >
              <div className="text-[11px] font-mono font-semibold text-sky-700 dark:text-sky-400">
                {exp.number}
              </div>
              <div className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                {exp.shortTitle}
              </div>
              <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                {count}
                <span className="ml-1.5 text-[11px] font-normal text-slate-500 dark:text-slate-400">obs</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 05: Recent Lab Telemetry */}
      <section className="space-y-2.5">
        <h2 className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
          05 · Recent Student Activity Stream
        </h2>
        {sorted.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No student lab activity recorded yet. Share a practical link or wait for student bench sessions.
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-mono uppercase tracking-wider">
                    <th className="px-4 py-2.5 text-left">ERP No</th>
                    <th className="px-4 py-2.5 text-left">Experiment</th>
                    <th className="px-4 py-2.5 text-left">Action</th>
                    <th className="px-4 py-2.5 text-left">Summary</th>
                    <th className="px-4 py-2.5 text-left">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sorted.map((act) => (
                    <tr key={act.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-2.5 font-mono font-semibold text-sky-700 dark:text-sky-400 whitespace-nowrap">
                        {act.erpNumber}
                      </td>
                      <td className="px-4 py-2.5 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {expShortTitle(act.experimentId)}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded border text-[10px] font-mono font-semibold ${actionTagClass(act.action)}`}>
                          {act.action}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300 max-w-xs truncate">
                        {act.summary || '—'}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {fmt(act.timestamp)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

// ─── Tab 02: Students Roster (Divisions A–J) ──────────────────────────────────

function StudentsTab({
  students,
  activities,
  initialDivision,
  onViewStudent,
}: {
  students: StudentProfile[];
  activities: ActivityDoc[];
  initialDivision: 'All' | SectionCode;
  onViewStudent: (s: StudentProfile) => void;
}) {
  const [sectionFilter, setSectionFilter] = useState<'All' | SectionCode>(initialDivision);
  const [search, setSearch] = useState('');

  useEffect(() => {
    setSectionFilter(initialDivision);
  }, [initialDivision]);

  const filtered = students.filter((s) => {
    const matchSec = sectionFilter === 'All' || s.section === sectionFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q || s.erpNumber.toLowerCase().includes(q) || (s.name ?? '').toLowerCase().includes(q);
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['All', ...SECTIONS] as Array<'All' | SectionCode>).map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => setSectionFilter(sec)}
              className={`px-3 py-1.5 rounded-md text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                sectionFilter === sec
                  ? 'bg-sky-700 border-sky-700 text-white'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {sec === 'All' ? 'All Divisions' : `Div ${sec}`}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by ERP or student name…"
            className="pl-8 pr-3 py-1.5 rounded-md bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600 text-xs w-full"
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="text-sm font-bold text-slate-900 dark:text-white">
            Student Roster ({filtered.length})
          </span>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            Click Inspect to review full dossier &amp; manage credentials
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-mono uppercase tracking-wider">
                <th className="px-4 py-3 text-left">ERP No</th>
                <th className="px-4 py-3 text-left">Student Name</th>
                <th className="px-4 py-3 text-left">Division</th>
                <th className="px-4 py-3 text-left">Roll No</th>
                <th className="px-4 py-3 text-left">Last Synced</th>
                <th className="px-4 py-3 text-left">Exps Done</th>
                <th className="px-4 py-3 text-left">Actions Logged</th>
                <th className="px-4 py-3 text-left">Credential</th>
                <th className="px-4 py-3 text-right">Dossier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-10 text-center text-slate-400 dark:text-slate-500">
                    {students.length === 0
                      ? 'No students registered yet. Add students in the Register & Import tab.'
                      : 'No students match this division/search filter.'}
                  </td>
                </tr>
              ) : (
                filtered.map((student) => (
                  <tr key={student.erpNumber} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-3 font-mono font-semibold text-sky-700 dark:text-sky-400 whitespace-nowrap">
                      {student.erpNumber.toUpperCase()}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                      {student.name || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-block px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-mono font-semibold text-slate-700 dark:text-slate-200">
                        Div {student.section || '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {student.rollNumber || '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {fmt(lastActivityTime(student.erpNumber) ?? (student.lastLogin as Timestamp | null))}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {distinctExpsDone(student.erpNumber)} / 10
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                      {activitiesForErp(student.erpNumber).length}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded border text-[11px] font-medium ${
                          student.usingDefaultPassword
                            ? 'border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                            : 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                        }`}
                      >
                        {student.usingDefaultPassword ? 'Faculty Initial' : 'Custom Set'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onViewStudent(student)}
                        className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-sky-500 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── Tab 03: Experiments & Observations ───────────────────────────────────────

function ExperimentsTab({
  students,
  activities,
}: {
  students: StudentProfile[];
  activities: ActivityDoc[];
}) {
  const [selectedExpIdx, setSelectedExpIdx] = useState(0);
  const [expandedStudent, setExpandedStudent] = useState<string | null>(null);
  const exp = EXPERIMENTS[selectedExpIdx];

  const expActivities = activities.filter((a) => a.experimentId === exp.id);
  const expObs = expActivities.filter((a) => a.action === 'recorded_observation');

  const studentRows = students.map((s) => {
    const obsForStudent = expObs.filter((a) => a.erpNumber === s.erpNumber);
    const lastTs = expActivities
      .filter((a) => a.erpNumber === s.erpNumber && a.timestamp)
      .map((a) => a.timestamp as Timestamp)
      .reduce<Timestamp | null>((best, t) => (!best || t.toMillis() > best.toMillis() ? t : best), null);
    return { student: s, obsCount: obsForStudent.length, lastTs, obsRecords: obsForStudent };
  });

  const started = studentRows.filter((r) => r.obsCount > 0).length;
  const totalObs = studentRows.reduce((s, r) => s + r.obsCount, 0);
  const avgObs = started > 0 ? (totalObs / started).toFixed(1) : '0';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {EXPERIMENTS.map((e, i) => (
          <button
            key={e.id}
            type="button"
            onClick={() => {
              setSelectedExpIdx(i);
              setExpandedStudent(null);
            }}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
              selectedExpIdx === i
                ? 'bg-sky-700 border-sky-700 text-white'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {e.number} · {e.shortTitle}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-4 max-w-2xl">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3">
          <div className="text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
            Students Attempted
          </div>
          <div className="text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
            {started}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3">
          <div className="text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
            Total Observations
          </div>
          <div className="text-xl font-bold tabular-nums text-sky-700 dark:text-sky-400 mt-0.5">
            {totalObs}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3">
          <div className="text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
            Avg Obs / Student
          </div>
          <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
            {avgObs}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <span className="text-sm font-bold text-slate-900 dark:text-white">
            {exp.number} · {exp.title}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-mono uppercase tracking-wider">
                <th className="px-4 py-3 text-left">ERP No</th>
                <th className="px-4 py-3 text-left">Student Name</th>
                <th className="px-4 py-3 text-left">Division</th>
                <th className="px-4 py-3 text-left">Observations</th>
                <th className="px-4 py-3 text-left">Last Activity</th>
                <th className="px-4 py-3 text-left">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {studentRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-400 dark:text-slate-500">
                    No registered students to display.
                  </td>
                </tr>
              ) : (
                studentRows.map(({ student, obsCount, lastTs }) => {
                  const statusCls =
                    obsCount >= 2
                      ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                      : obsCount === 1
                      ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400';
                  const statusLabel =
                    obsCount >= 2 ? 'Completed' : obsCount === 1 ? 'In Progress' : 'Not Started';
                  const isExpanded = expandedStudent === student.erpNumber;
                  return (
                    <Fragment key={student.erpNumber}>
                      <tr
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 cursor-pointer"
                        onClick={() => setExpandedStudent(isExpanded ? null : student.erpNumber)}
                      >
                        <td className="px-4 py-3 font-mono font-semibold text-sky-700 dark:text-sky-400">
                          {student.erpNumber}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                          {student.name || '—'}
                        </td>
                        <td className="px-4 py-3 font-mono">Div {student.section}</td>
                        <td className="px-4 py-3 font-mono tabular-nums font-semibold">{obsCount}</td>
                        <td className="px-4 py-3 font-mono text-slate-500 dark:text-slate-400">
                          {fmt(lastTs)}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${statusCls}`}>
                            {statusLabel}
                          </span>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-slate-50/60 dark:bg-slate-800/30">
                          <td colSpan={6} className="px-5 py-4">
                            {expObs.filter((a) => a.erpNumber === student.erpNumber).length === 0 ? (
                              <p className="text-xs text-slate-400 dark:text-slate-500">
                                No observation readings logged yet.
                              </p>
                            ) : (
                              <div className="space-y-2.5">
                                {expObs
                                  .filter((a) => a.erpNumber === student.erpNumber)
                                  .map((obs) => (
                                    <div
                                      key={obs.id}
                                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3"
                                    >
                                      <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500 mb-1.5">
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
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── Tab 04: Share Lab Link & QR ──────────────────────────────────────────────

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
  const [confirmDeleteCode, setConfirmDeleteCode] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(
    () =>
      subscribeLabShares(
        (nextShares) => {
          setShares(nextShares);
          setLoadingShares(false);
        },
        (err) => {
          setError(`Unable to load share links: ${friendlyFirebaseError(err)}`);
          setLoadingShares(false);
        },
      ),
    [],
  );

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
      setMessage('Practical share link and QR code generated.');
    } catch (err) {
      setQrDataUrl('');
      setError(`Link created, but QR code could not be rendered: ${friendlyFirebaseError(err)}`);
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
      setError(`Unable to generate QR code: ${friendlyFirebaseError(err)}`);
    }
  }

  async function copyShareUrl() {
    if (!shareUrl) return;
    setError('');
    setMessage('');
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard access unavailable. Copy the URL from the box.');
      }
      await navigator.clipboard.writeText(shareUrl);
      setMessage('Practical share URL copied.');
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
      setShares((current) =>
        current.map((item) =>
          item.shareCode === share.shareCode ? { ...item, active: !share.active } : item,
        ),
      );
      setMessage(share.active ? 'Share link paused.' : 'Share link activated.');
    } catch (err) {
      setError(`Unable to update share link: ${friendlyFirebaseError(err)}`);
    } finally {
      setBusyShareCode(null);
    }
  }

  async function deleteShare(share: LabShareLinkRecord) {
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
      setConfirmDeleteCode(null);
      setMessage('Lab share link deleted.');
    } catch (err) {
      setError(`Unable to delete lab share: ${friendlyFirebaseError(err)}`);
    } finally {
      setBusyShareCode(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        {/* Left: Generator Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleCreateShare();
          }}
          className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
        >
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Create Locked Practical Link &amp; QR Code
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Students opening this URL sign in with their ERP and work exclusively on the assigned practical.
            </p>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Experiment
            </span>
            <select
              value={selectedExpId}
              onChange={(e) => {
                const experiment = EXPERIMENTS.find((item) => item.id === e.target.value);
                if (experiment) setSelectedExpId(experiment.id);
              }}
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              {EXPERIMENTS.map((experiment) => (
                <option key={experiment.id} value={experiment.id}>
                  {experiment.number}. {experiment.title}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Restrict Division
            </span>
            <select
              value={restrictedSection}
              onChange={(e) => {
                const value = e.target.value;
                if (value === 'ALL') setRestrictedSection('ALL');
                else if (SECTIONS.includes(value as SectionCode)) setRestrictedSection(value as SectionCode);
              }}
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              <option value="ALL">All Divisions (A–J)</option>
              {SECTIONS.map((section) => (
                <option key={section} value={section}>
                  Division {section} Only
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Batch / Slot Note (Optional)
            </span>
            <input
              value={titleNote}
              onChange={(e) => setTitleNote(e.target.value.slice(0, 160))}
              maxLength={160}
              placeholder="e.g. Division B — Thursday Afternoon Practical"
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </label>

          <button
            type="submit"
            disabled={creating}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-sky-700 hover:bg-sky-800 px-4 py-2.5 text-xs font-semibold text-white transition-colors disabled:opacity-50 cursor-pointer"
          >
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <QrCode className="h-4 w-4" />}
            <span>{creating ? 'Generating…' : 'Generate Share Link & QR Code'}</span>
          </button>
        </form>

        {/* Right: Existing Links & QR Display */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Active &amp; Archived Share Links ({shares.length})
            </h3>
          </div>

          {loadingShares ? (
            <div className="flex items-center gap-2 py-6 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading share links…
            </div>
          ) : shares.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No share links yet. Choose an experiment on the left to generate a link and QR code.
            </p>
          ) : (
            <div className="max-h-80 space-y-2 overflow-y-auto lab-scroll pr-1">
              {shares.map((share) => (
                <div
                  key={share.shareCode}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 ${
                    selectedShareCode === share.shareCode
                      ? 'border-sky-400 dark:border-sky-700 bg-sky-50/70 dark:bg-sky-950/30'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void showShareCode(share)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                      {share.experimentNumber}. {share.experimentTitle}
                    </div>
                    <div className="mt-0.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {share.restrictedSection === 'ALL' ? 'All divisions' : `Division ${share.restrictedSection}`}
                      {share.titleNote ? ` · ${share.titleNote}` : ''} ·{' '}
                      <span className={share.active ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-amber-700 dark:text-amber-400 font-semibold'}>
                        {share.active ? 'Active' : 'Paused'}
                      </span>
                    </div>
                  </button>

                  {confirmDeleteCode === share.shareCode ? (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void deleteShare(share)}
                        disabled={busyShareCode === share.shareCode}
                        className="px-2 py-1 rounded bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCode(null)}
                        className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void changeShareStatus(share)}
                        disabled={busyShareCode === share.shareCode}
                        aria-label={share.active ? 'Pause share link' : 'Activate share link'}
                        title={share.active ? 'Pause link' : 'Activate link'}
                        className="rounded-md border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:border-sky-500 hover:text-sky-700 dark:hover:text-sky-400 cursor-pointer disabled:opacity-40"
                      >
                        {busyShareCode === share.shareCode ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Power className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCode(share.shareCode)}
                        disabled={busyShareCode === share.shareCode}
                        aria-label={`Delete ${share.experimentNumber} link`}
                        title="Delete link"
                        className="rounded-md border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:border-rose-500 hover:text-rose-600 cursor-pointer disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {selectedShare && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                <div className="shrink-0 rounded-lg border border-slate-200 bg-white p-2">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`QR code for ${selectedShare.experimentTitle}`}
                      className="h-36 w-36"
                    />
                  ) : (
                    <div className="flex h-36 w-36 items-center justify-center text-xs text-slate-500">
                      <Loader2 className="h-5 w-5 animate-spin" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Classroom URL ({selectedShare.shareCode})
                  </div>
                  <p className="break-all rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-2.5 font-mono text-xs text-sky-800 dark:text-sky-300">
                    {shareUrl}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void copyShareUrl()}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy URL</span>
                    </button>
                    {qrDataUrl && (
                      <a
                        href={qrDataUrl}
                        download={`pccoer-${selectedShare.shareCode}-qr.png`}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        <span>Download QR</span>
                      </a>
                    )}
                    <a
                      href={shareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Open Preview</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs text-rose-800 dark:text-rose-200">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-200">
          {message}
        </p>
      )}
    </div>
  );
}

// ─── Tab 05: Register & Import Students ───────────────────────────────────────

function RegisterTab() {
  // Single student state
  const [manualName, setManualName] = useState('');
  const [manualErp, setManualErp] = useState('');
  const [manualSection, setManualSection] = useState<SectionCode>('A');
  const [manualLoading, setManualLoading] = useState(false);
  const [manualMessage, setManualMessage] = useState('');
  const [manualError, setManualError] = useState('');

  // Batch range state
  const [batchDept, setBatchDept] = useState('CO');
  const [batchYear, setBatchYear] = useState<string>(DEFAULT_BATCH_YEAR);
  const [batchSection, setBatchSection] = useState<SectionCode>('A');
  const [startRoll, setStartRoll] = useState('335');
  const [endRoll, setEndRoll] = useState('345');
  const [batchLoading, setBatchLoading] = useState(false);
  const [batchMessage, setBatchMessage] = useState('');
  const [batchError, setBatchError] = useState('');

  // PDF roster importer state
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
      setImportError('The PDF contains duplicate PRNs. Correct duplicate rows before importing.');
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
      setManualError('Enter a valid institute ERP number (Dept + Year + PCR + 4-digit Roll).');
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
      setManualMessage(`Registered ${parsed.erp} into Division ${manualSection}.`);
      setManualName('');
      setManualErp('');
    } catch (err) {
      setManualError(friendlyFirebaseError(err));
    } finally {
      setManualLoading(false);
    }
  }

  async function handleBatchSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBatchLoading(true);
    setBatchError('');
    setBatchMessage('');
    const from = Number(startRoll);
    const to = Number(endRoll);
    if (!Number.isFinite(from) || !Number.isFinite(to) || from < 1 || to < from) {
      setBatchError('Enter a valid ascending roll range.');
      setBatchLoading(false);
      return;
    }
    try {
      const count = await addBatchStudentsToRoster({
        department: batchDept,
        batchYear: batchYear,
        section: batchSection,
        startRoll: from,
        endRoll: to,
      });
      setBatchMessage(`Added ${count} new student slot(s) to Division ${batchSection}.`);
    } catch (err) {
      setBatchError(friendlyFirebaseError(err));
    } finally {
      setBatchLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Section 01: PDF Importer */}
      <section className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
            01 · Bulk Roll-Call Importer
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
            Import Students from Searchable PDF
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Select the division (A–J), choose a roll-call PDF, verify extracted names, then import.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
          <div>
            <label htmlFor="roster-section" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Class Division
            </label>
            <select
              id="roster-section"
              value={division}
              onChange={(e) => setDivision(e.target.value as SectionCode | '')}
              disabled={parsing || savingRows || rows.some((row) => row.saved)}
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
            >
              <option value="">Select a division…</option>
              {SECTIONS.map((value) => (
                <option key={value} value={value}>
                  Division {value}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="roster-pdf" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Roll-Call PDF File
            </label>
            <input
              id="roster-pdf"
              type="file"
              accept="application/pdf,.pdf"
              onChange={handlePdfSelected}
              disabled={parsing || savingRows}
              className="block w-full rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 file:mr-3 file:rounded file:border-0 file:bg-sky-700 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-white cursor-pointer"
            />
          </div>
        </div>

        {parsing && (
          <p className="flex items-center gap-2 text-xs text-sky-700 dark:text-sky-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Reading PDF…
          </p>
        )}
        {importError && (
          <p role="alert" className="rounded-md border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
            {importError}
          </p>
        )}
        {importSummary && (
          <p role="status" className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {importSummary}
          </p>
        )}
        {duplicateErps.size > 0 && (
          <p role="alert" className="text-xs text-amber-700 dark:text-amber-300">
            Duplicate ERPs detected: {Array.from(duplicateErps).join(', ')}. Remove duplicates before importing.
          </p>
        )}

        {rows.length > 0 && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Review {rows.length} extracted student{rows.length === 1 ? '' : 's'}
                {division ? ` — Division ${division}` : ''}
              </p>
              <button
                type="button"
                onClick={saveImportedRows}
                disabled={!division || savingRows || duplicateErps.size > 0 || rows.every((row) => row.saved)}
                className="inline-flex items-center gap-1.5 rounded-md bg-sky-700 hover:bg-sky-800 px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
              >
                {savingRows ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
                <span>{savingRows ? 'Importing…' : 'Save Extracted Students'}</span>
              </button>
            </div>
            <div className="max-h-96 overflow-auto rounded-lg border border-slate-200 dark:border-slate-800 lab-scroll">
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800 text-left font-mono uppercase text-[11px] text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-3.5 py-2.5">ERP No</th>
                    <th className="px-3.5 py-2.5">Student Name (editable)</th>
                    <th className="px-3.5 py-2.5">Status</th>
                    <th className="px-3.5 py-2.5 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map((row, index) => (
                    <tr key={`${row.erp}-${index}`}>
                      <td className="whitespace-nowrap px-3.5 py-2 font-mono font-semibold text-sky-700 dark:text-sky-400">
                        {row.erp}
                      </td>
                      <td className="min-w-60 px-3.5 py-2">
                        <input
                          aria-label={`Student name for ${row.erp}`}
                          value={row.studentName}
                          onChange={(e) => updateName(index, e.target.value)}
                          disabled={row.saved || savingRows}
                          maxLength={120}
                          className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs text-slate-900 dark:text-white disabled:opacity-60"
                        />
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2">
                        {row.saved ? (
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">Saved</span>
                        ) : row.error ? (
                          <span className="text-rose-600 dark:text-rose-400">{row.error}</span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">Ready</span>
                        )}
                      </td>
                      <td className="px-3.5 py-2 text-right">
                        <button
                          type="button"
                          aria-label={`Remove ${row.erp}`}
                          onClick={() => setRows((current) => current.filter((_, rowIndex) => rowIndex !== index))}
                          disabled={row.saved || savingRows}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Section 02: Single Student */}
        <form
          onSubmit={handleManualSubmit}
          className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
        >
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
              02 · Individual Registration
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
              Register Single Student
            </h3>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="manual-student-name" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Full Name
              </label>
              <input
                id="manual-student-name"
                required
                maxLength={120}
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="Student Full Name"
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="manual-student-erp" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  ERP Number
                </label>
                <input
                  id="manual-student-erp"
                  required
                  value={manualErp}
                  onChange={(e) => setManualErp(e.target.value.toUpperCase())}
                  placeholder="Dept+Yr+PCR+Roll"
                  className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>
              <div>
                <label htmlFor="manual-student-section" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Division
                </label>
                <select
                  id="manual-student-section"
                  value={manualSection}
                  onChange={(e) => setManualSection(e.target.value as SectionCode)}
                  className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                >
                  {SECTIONS.map((value) => (
                    <option key={value} value={value}>
                      Division {value}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {manualError && <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{manualError}</p>}
          {manualMessage && <p role="status" className="text-xs text-emerald-700 dark:text-emerald-400">{manualMessage}</p>}

          <button
            type="submit"
            disabled={manualLoading}
            className="inline-flex items-center gap-1.5 rounded-md bg-sky-700 hover:bg-sky-800 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
          >
            {manualLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />}
            <span>Register Student</span>
          </button>
        </form>

        {/* Section 03: Batch Range Registration */}
        <form
          onSubmit={handleBatchSubmit}
          className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
        >
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
              03 · Division Roll-Range Generator
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
              Batch Register Roll Range (Up to 30)
            </h3>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="batch-dept" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Department
              </label>
              <select
                id="batch-dept"
                value={batchDept}
                onChange={(e) => setBatchDept(e.target.value)}
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.code}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="batch-year" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Batch Year
              </label>
              <input
                id="batch-year"
                maxLength={2}
                value={batchYear}
                onChange={(e) => setBatchYear(e.target.value.replace(/\D/g, '').slice(0, 2))}
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 font-mono text-xs text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="batch-div" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Division
              </label>
              <select
                id="batch-div"
                value={batchSection}
                onChange={(e) => setBatchSection(e.target.value as SectionCode)}
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
              >
                {SECTIONS.map((value) => (
                  <option key={value} value={value}>
                    Div {value}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="batch-start" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Start Roll Number
              </label>
              <input
                id="batch-start"
                type="number"
                min={1}
                max={9999}
                value={startRoll}
                onChange={(e) => setStartRoll(e.target.value)}
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-xs text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="batch-end" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                End Roll Number
              </label>
              <input
                id="batch-end"
                type="number"
                min={1}
                max={9999}
                value={endRoll}
                onChange={(e) => setEndRoll(e.target.value)}
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {batchError && <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{batchError}</p>}
          {batchMessage && <p role="status" className="text-xs text-emerald-700 dark:text-emerald-400">{batchMessage}</p>}

          <button
            type="submit"
            disabled={batchLoading}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
          >
            {batchLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            <span>Generate Division Batch</span>
          </button>
        </form>
      </div>
    </div>
  );
}

// ─── Main Teacher Dashboard ───────────────────────────────────────────────────

export function TeacherDashboard({
  teacherSession,
  onUpdateTeacherSession,
  onOpenLabBench,
  onOpenManual,
  adminUid,
}: TeacherDashboardProps) {
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [divisionFilter, setDivisionFilter] = useState<'All' | SectionCode>('All');
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [activities, setActivities] = useState<ActivityDoc[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<StudentProfile | null>(null);
  const [editingStudent, setEditingStudent] = useState<StudentProfile | null>(null);
  const [editingProfile, setEditingProfile] = useState<boolean>(
    Boolean(teacherSession.needsProfileCompletion),
  );
  const [studentActivities, setStudentActivities] = useState<ActivityDoc[]>([]);
  const [dataError, setDataError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'students'),
      (snap) => {
        const list = snap.docs.map((d) => normalizeStudentProfile(d.id, d.data()));
        list.sort((a, b) => a.section.localeCompare(b.section) || a.rollNumber.localeCompare(b.rollNumber));
        setStudents(list);
      },
      (err) => {
        setDataError(`Unable to load students: ${friendlyFirebaseError(err)}`);
      },
    );
    return unsub;
  }, []);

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

  useEffect(() => {
    if (!selectedStudent) {
      setStudentActivities([]);
      return;
    }
    const unsub = subscribeStudentTelemetry(
      selectedStudent.erpNumber,
      ({ experiments, actions }) => {
        setStudentActivities(toActivityDocs(experiments, actions));
      },
      (err) => {
        setDataError(`Unable to load student activity: ${friendlyFirebaseError(err)}`);
      },
    );
    return unsub;
  }, [selectedStudent]);

  const TAB_CONFIG: Array<{ id: TabId; label: string; Icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: '01 · Overview', Icon: LayoutDashboard },
    { id: 'students', label: '02 · Divisions Roster', Icon: Users },
    { id: 'experiments', label: '03 · Experiments', Icon: FlaskConical },
    { id: 'share', label: '04 · Share Links & QR', Icon: QrCode },
    { id: 'register', label: '05 · Register & Import', Icon: UserPlus },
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
    setStudents((current) => current.filter((entry) => entry.erpNumber !== student.erpNumber));
    setSelectedStudent((current) => (current?.erpNumber === student.erpNumber ? null : current));
    setEditingStudent((current) => (current?.erpNumber === student.erpNumber ? null : current));
    setStudentActivities([]);
  }

  return (
    <main className="flex-1 min-h-0 overflow-y-auto lab-scroll bg-slate-50 dark:bg-slate-950">
      <div className="max-w-7xl mx-auto px-5 py-6 space-y-6 animate-fade-in-up">
        {/* Workspace Section Toolbar */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-md">
            {TAB_CONFIG.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenManual}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
              <span>Lab Manual</span>
            </button>
            <button
              type="button"
              onClick={onOpenLabBench}
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-700 hover:bg-sky-800 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>3D Lab Bench</span>
            </button>
          </div>
        </div>

        {dataError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs text-rose-800 dark:text-rose-200"
          >
            {dataError}
          </div>
        )}

        {activeTab === 'overview' && (
          <OverviewTab
            teacherSession={teacherSession}
            students={students}
            activities={activities}
            onEditProfile={() => setEditingProfile(true)}
            onSelectDivision={(div) => {
              setDivisionFilter(div);
              setActiveTab('students');
            }}
            onSeedSampleRoster={async () => {
              await seedSampleComputerRoster();
            }}
          />
        )}

        {activeTab === 'students' && (
          <StudentsTab
            students={students}
            activities={activities}
            initialDivision={divisionFilter}
            onViewStudent={(s) => setSelectedStudent(s)}
          />
        )}

        {activeTab === 'experiments' && (
          <ExperimentsTab students={students} activities={activities} />
        )}

        {activeTab === 'share' && <ShareLabTab adminUid={adminUid} />}

        {activeTab === 'register' && <RegisterTab />}
      </div>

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

      {editingProfile && (
        <FacultyProfileModal
          session={teacherSession}
          onClose={() => setEditingProfile(false)}
          onSaved={(partial) => {
            onUpdateTeacherSession(partial);
            setEditingProfile(false);
          }}
        />
      )}
    </main>
  );
}
