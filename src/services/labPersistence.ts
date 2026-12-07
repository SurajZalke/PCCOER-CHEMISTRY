import { User } from 'firebase/auth';
import { sha256 } from '@noble/hashes/sha256';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  type DocumentData,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  type Query,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getExperimentMeta } from '../data/experiments';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  COLORIMETER_FLASKS,
  calculateExp1Hardness,
  computeColorimeterReadings,
  computeElectroplatingStats,
  computeExp2Ph,
  computeExp3Ph,
  computeExp5Conductance,
  getExp2Endpoints,
  SAMPLE_PRESETS,
} from '../simulation/chemistryEngine';
import { ExperimentId, LabAction, SimulationState } from '../types/lab';
import {
  AuthSession,
  ExpStatsSummary,
  LabActionCategory,
  LabActionMethod,
  LabShareLinkRecord,
  SectionCode,
  StudentActionLogRecord,
  StudentDossier,
  StudentExperimentProgressRecord,
  StudentRosterRecord,
  StudentSessionVaultRecord,
} from '../types/portal';
import { buildErp, isValidSection, parseErp } from '../utils/erp';

const CRED_SALT_PREFIX = 'PCCOER_CHEM_V1';
const TEACHER_REG_SALT_PREFIX = 'PCCOER_FACULTY_GATE_V1';

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function clampStr(val: string, maxLen: number): string {
  return val.length <= maxLen ? val : val.slice(0, maxLen - 1) + '…';
}

async function sha256Bytes(input: string): Promise<Uint8Array> {
  const encoded = new TextEncoder().encode(input);
  if (globalThis.crypto?.subtle) {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
    return new Uint8Array(digest);
  }
  return sha256(encoded);
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = await sha256Bytes(input);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256Base64(input: string): Promise<string> {
  const bytes = await sha256Bytes(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export async function computeErpCredHash(erp: string, password: string): Promise<string> {
  return sha256Hex(`${CRED_SALT_PREFIX}:${erp.trim().toUpperCase()}:${password}`);
}

export function generateStudentKey(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function generateSyncNonce(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function generateShareCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

function parseRosterDoc(data: Record<string, unknown>): StudentRosterRecord {
  return {
    erp: String(data.erp ?? ''),
    department: String(data.department ?? 'CO'),
    batchYear: String(data.batchYear ?? '26'),
    instituteCode: 'PCR',
    rollNo: String(data.rollNo ?? '0000'),
    section: (isValidSection(data.section) ? data.section : 'A') as SectionCode,
    studentName: String(data.studentName ?? 'Student'),
    studentKey: String(data.studentKey ?? ''),
    authCredHash: String(data.authCredHash ?? ''),
    usingDefaultPassword: Boolean(data.usingDefaultPassword ?? true),
    experimentsCompleted: Number(data.experimentsCompleted ?? 0),
    totalActions: Number(data.totalActions ?? 0),
    totalReadings: Number(data.totalReadings ?? 0),
    handsOnActions: Number(data.handsOnActions ?? 0),
    consoleActions: Number(data.consoleActions ?? 0),
    lastExperimentId: String(data.lastExperimentId ?? ''),
    lastActivitySummary: String(data.lastActivitySummary ?? ''),
    lastSyncNonce: String(data.lastSyncNonce ?? ''),
    lastSyncProof: String(data.lastSyncProof ?? ''),
    createdAtMs: toMs(data.createdAt),
    updatedAtMs: toMs(data.updatedAt),
  };
}

function parseSessionVaultDoc(data: Record<string, unknown>, fallbackKey: string, fallbackErp: string): StudentSessionVaultRecord {
  return {
    studentKey: String(data.studentKey ?? fallbackKey),
    erp: String(data.erp ?? fallbackErp),
    completedExperimentIds: Array.isArray(data.completedExperimentIds)
      ? (data.completedExperimentIds as ExperimentId[])
      : [],
    observationsByExp:
      data.observationsByExp && typeof data.observationsByExp === 'object'
        ? (data.observationsByExp as Record<string, Array<{ id: string; values: Record<string, string | number> }>>)
        : {},
    statsByExp:
      data.statsByExp && typeof data.statsByExp === 'object'
        ? (data.statsByExp as Record<string, ExpStatsSummary>)
        : {},
    updatedAtMs: toMs(data.updatedAt),
  };
}

function parseLabShareDoc(data: Record<string, unknown>): LabShareLinkRecord {
  const sec = String(data.restrictedSection ?? 'ALL');
  return {
    shareCode: String(data.shareCode ?? ''),
    experimentId: String(data.experimentId ?? 'exp1_hardness') as ExperimentId,
    experimentNumber: String(data.experimentNumber ?? 'Exp. 01'),
    experimentTitle: String(data.experimentTitle ?? ''),
    restrictedSection: (sec === 'ALL' || isValidSection(sec) ? sec : 'ALL') as 'ALL' | SectionCode,
    titleNote: String(data.titleNote ?? ''),
    active: Boolean(data.active ?? true),
    createdByUid: String(data.createdByUid ?? ''),
    createdAtMs: toMs(data.createdAt),
  };
}

function parseExperimentDoc(data: Record<string, unknown>): StudentExperimentProgressRecord {
  return {
    erp: String(data.erp ?? ''),
    ownerUid: String(data.ownerUid ?? ''),
    experimentId: String(data.experimentId ?? 'exp1_hardness') as ExperimentId,
    experimentNumber: String(data.experimentNumber ?? 'Exp. 01'),
    experimentTitle: String(data.experimentTitle ?? ''),
    status: (data.status === 'completed' || data.status === 'in_progress'
      ? data.status
      : 'not_started') as StudentExperimentProgressRecord['status'],
    durationSec: Number(data.durationSec ?? 0),
    dragDropCount: Number(data.dragDropCount ?? 0),
    pipetteTransfersCount: Number(data.pipetteTransfersCount ?? 0),
    buttonClicksCount: Number(data.buttonClicksCount ?? 0),
    samplePresetLabel: String(data.samplePresetLabel ?? ''),
    resultSummary: String(data.resultSummary ?? ''),
    apparatusSummary: String(data.apparatusSummary ?? ''),
    keyMetrics: (data.keyMetrics && typeof data.keyMetrics === 'object'
      ? data.keyMetrics
      : {}) as Record<string, string | number>,
    observations: Array.isArray(data.observations)
      ? (data.observations as Array<{ id: string; values: Record<string, string | number> }>)
      : [],
    startedAtMs: toMs(data.startedAt),
    updatedAtMs: toMs(data.updatedAt),
  };
}

function parseActionDoc(id: string, data: Record<string, unknown>): StudentActionLogRecord {
  return {
    id,
    erp: String(data.erp ?? ''),
    ownerUid: String(data.ownerUid ?? ''),
    experimentId: String(data.experimentId ?? 'exp1_hardness') as ExperimentId,
    experimentNumber: String(data.experimentNumber ?? 'Exp. 01'),
    actionType: (data.actionType ?? 'console_button') as LabActionCategory,
    method: (data.method === '3d_bench' ? '3d_bench' : 'console_ui') as LabActionMethod,
    summary: String(data.summary ?? ''),
    details: String(data.details ?? ''),
    createdAtMs: toMs(data.createdAt),
  };
}

const TEACHER_SECRET_DIGEST = 'b97529a3cb957ac5a2d62e0e545b40410c426e3febb028f7cf9250ac32458fb5';

export async function computeTeacherSecretHash(secretCode: string): Promise<string> {
  return sha256Hex(`${TEACHER_REG_SALT_PREFIX}:${secretCode.trim()}`);
}

export async function verifyTeacherSecretCode(secretCode: string): Promise<boolean> {
  const hash = await computeTeacherSecretHash(secretCode);
  return hash === TEACHER_SECRET_DIGEST;
}

export async function verifyExistingTeacher(user: User): Promise<{
  isAdmin: boolean;
  department: string;
  name: string;
  subject: string;
  divisions: SectionCode[];
  needsProfileCompletion: boolean;
}> {
  const adminRef = doc(db, 'admins', user.uid);
  try {
    const snap = await getDoc(adminRef);
    if (!snap.exists()) {
      return {
        isAdmin: false,
        department: '',
        name: '',
        subject: '',
        divisions: [],
        needsProfileCompletion: false,
      };
    }
    const data = snap.data() as Record<string, unknown>;
    const rawDivs = Array.isArray(data.divisions) ? data.divisions.filter(isValidSection) : [];
    const subject = String(data.subject ?? '').trim();
    const name = String(data.name ?? user.displayName ?? 'Faculty').trim();
    return {
      isAdmin: true,
      department: String(data.department ?? 'CO'),
      name,
      subject,
      divisions: rawDivs,
      needsProfileCompletion: !subject || rawDivs.length === 0,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `admins/${user.uid}`);
  }
}

export async function registerNewTeacherWithProfile(params: {
  user: User;
  name: string;
  subject: string;
  divisions: SectionCode[];
  department: string;
  secretCode: string;
}): Promise<{
  uid: string;
  name: string;
  subject: string;
  divisions: SectionCode[];
  department: string;
}> {
  const cleanName = clampStr(params.name.trim(), 120);
  const cleanSubject = clampStr(params.subject.trim(), 120);
  const cleanDivs = Array.from(new Set(params.divisions.filter(isValidSection)));
  const cleanDept = clampStr(params.department.trim() || 'CO', 32);

  if (!cleanName || !cleanSubject || cleanDivs.length === 0) {
    throw new Error('Please enter your name, subject, and at least one division.');
  }

  const adminRef = doc(db, 'admins', params.user.uid);
  const existing = await getDoc(adminRef);
  if (existing.exists()) {
    throw new Error('A teacher profile is already registered for this Google account. Use Teacher Sign-In instead.');
  }

  const verifiedCodeHash = await computeTeacherSecretHash(params.secretCode);
  try {
    await setDoc(adminRef, {
      uid: params.user.uid,
      name: cleanName,
      subject: cleanSubject,
      divisions: cleanDivs,
      department: cleanDept,
      role: 'admin',
      verifiedCodeHash,
      createdAt: serverTimestamp(),
    });
    return {
      uid: params.user.uid,
      name: cleanName,
      subject: cleanSubject,
      divisions: cleanDivs,
      department: cleanDept,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
    if (msg.includes('permission')) {
      throw new Error('Invalid teacher registration secret code. Access was not granted.');
    }
    handleFirestoreError(err, OperationType.CREATE, `admins/${params.user.uid}`);
  }
}

export async function updateTeacherProfile(params: {
  uid: string;
  name: string;
  subject: string;
  divisions: SectionCode[];
  department: string;
  secretCodeIfLegacy?: string;
}): Promise<{ name: string; subject: string; divisions: SectionCode[]; department: string }> {
  const cleanName = clampStr(params.name.trim(), 120);
  const cleanSubject = clampStr(params.subject.trim(), 120);
  const cleanDivs = Array.from(new Set(params.divisions.filter(isValidSection)));
  const cleanDept = clampStr(params.department.trim() || 'CO', 32);

  if (!cleanName || !cleanSubject || cleanDivs.length === 0) {
    throw new Error('Enter your full name, subject taught, and at least one division.');
  }

  const adminRef = doc(db, 'admins', params.uid);
  try {
    const snap = await getDoc(adminRef);
    if (!snap.exists()) {
      throw new Error('Teacher profile record does not exist.');
    }
    const data = snap.data() as Record<string, unknown>;
    let verifiedCodeHash = typeof data.verifiedCodeHash === 'string' ? data.verifiedCodeHash : '';
    if (!verifiedCodeHash) {
      if (!params.secretCodeIfLegacy?.trim()) {
        throw new Error('Enter the teacher registration secret code to complete your profile setup.');
      }
      verifiedCodeHash = await computeTeacherSecretHash(params.secretCodeIfLegacy);
    }

    await updateDoc(adminRef, {
      name: cleanName,
      subject: cleanSubject,
      divisions: cleanDivs,
      department: cleanDept,
      verifiedCodeHash,
    });
    return {
      name: cleanName,
      subject: cleanSubject,
      divisions: cleanDivs,
      department: cleanDept,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
    if (msg.includes('permission')) {
      throw new Error('Invalid teacher registration secret code.');
    }
    if (err instanceof Error && (err.message.includes('Enter your') || err.message.includes('secret code'))) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `admins/${params.uid}`);
  }
}

export async function loginStudentWithErpPassword(
  erpInput: string,
  passwordInput: string,
): Promise<{ session: AuthSession; vault: StudentSessionVaultRecord }> {
  const parsed = parseErp(erpInput);
  if (!parsed.valid) {
    throw new Error('Invalid ERP number or password.');
  }

  const trimmedPass = passwordInput.trim();
  if (!trimmedPass) {
    throw new Error('Please enter both your ERP number and password.');
  }

  const primaryHash = await computeErpCredHash(parsed.erp, trimmedPass);
  let snap = await getDoc(doc(db, 'erpAuth', primaryHash));

  if (!snap.exists() && trimmedPass.toUpperCase() === parsed.erp && trimmedPass !== parsed.erp) {
    const normalizedDefaultHash = await computeErpCredHash(parsed.erp, parsed.erp);
    snap = await getDoc(doc(db, 'erpAuth', normalizedDefaultHash));
  }

  if (!snap.exists()) {
    throw new Error('Invalid ERP number or password. Contact your instructor if you need assistance.');
  }

  const cred = snap.data() as Record<string, unknown>;
  const studentKey = String(cred.studentKey ?? '');
  const erp = String(cred.erp ?? parsed.erp);
  const section = (isValidSection(cred.section) ? cred.section : 'A') as SectionCode;
  const studentName = String(cred.studentName ?? `Roll ${parsed.rollNo}`);

  if (!studentKey || studentKey.length < 32) {
    throw new Error('Account access is not active yet. Contact your instructor.');
  }

  let vault: StudentSessionVaultRecord = {
    studentKey,
    erp,
    completedExperimentIds: [],
    observationsByExp: {},
    statsByExp: {},
    updatedAtMs: Date.now(),
  };

  try {
    const vaultSnap = await getDoc(doc(db, 'erpSessions', studentKey));
    if (vaultSnap.exists()) {
      vault = parseSessionVaultDoc(vaultSnap.data() as Record<string, unknown>, studentKey, erp);
    }
  } catch {
    // Non-fatal: start with empty resume vault
  }

  return {
    session: {
      role: 'student',
      uid: studentKey,
      email: '',
      displayName: studentName,
      erp,
      department: String(cred.department ?? parsed.department),
      batchYear: String(cred.batchYear ?? parsed.batchYear),
      section,
      rollNo: String(cred.rollNo ?? parsed.rollNo),
      studentKey,
      usingDefaultPassword: Boolean(cred.usingDefaultPassword ?? true),
    },
    vault,
  };
}

export async function restoreStudentSessionVault(
  studentKey: string,
  erp: string,
): Promise<StudentSessionVaultRecord> {
  const empty: StudentSessionVaultRecord = {
    studentKey,
    erp,
    completedExperimentIds: [],
    observationsByExp: {},
    statsByExp: {},
    updatedAtMs: Date.now(),
  };
  try {
    const vaultSnap = await getDoc(doc(db, 'erpSessions', studentKey));
    if (vaultSnap.exists()) {
      return parseSessionVaultDoc(vaultSnap.data() as Record<string, unknown>, studentKey, erp);
    }
  } catch {
    // Ignore missing vault
  }
  return empty;
}

export function subscribeStudentsRoster(
  onUpdate: (students: StudentRosterRecord[]) => void,
  onError: (err: Error) => void,
): () => void {
  const q = query(collection(db, 'students'), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => parseRosterDoc(d.data() as Record<string, unknown>));
      list.sort((a, b) => a.section.localeCompare(b.section) || a.rollNo.localeCompare(b.rollNo));
      onUpdate(list);
    },
    (err) => {
      onError(err);
    },
  );
}

async function provisionStudentCredentialsAndVault(params: {
  erp: string;
  department: string;
  batchYear: string;
  rollNo: string;
  section: SectionCode;
  studentName: string;
  studentKey: string;
  credHash: string;
  usingDefaultPassword: boolean;
  experimentsCompleted?: number;
  totalActions?: number;
  totalReadings?: number;
  handsOnActions?: number;
  consoleActions?: number;
  lastExperimentId?: string;
  lastActivitySummary?: string;
  vaultObservations?: Record<string, Array<{ id: string; values: Record<string, string | number> }>>;
  vaultStats?: Record<string, ExpStatsSummary>;
  completedExperimentIds?: ExperimentId[];
}): Promise<void> {
  const studentRef = doc(db, 'students', params.erp);
  await setDoc(studentRef, {
    erp: params.erp,
    department: params.department,
    batchYear: params.batchYear,
    instituteCode: 'PCR',
    rollNo: params.rollNo,
    section: params.section,
    studentName: params.studentName,
    studentKey: params.studentKey,
    authCredHash: params.credHash,
    usingDefaultPassword: params.usingDefaultPassword,
    experimentsCompleted: params.experimentsCompleted ?? 0,
    totalActions: params.totalActions ?? 0,
    totalReadings: params.totalReadings ?? 0,
    handsOnActions: params.handsOnActions ?? 0,
    consoleActions: params.consoleActions ?? 0,
    lastExperimentId: params.lastExperimentId ?? '',
    lastActivitySummary: params.lastActivitySummary ?? 'Registered by Teacher Admin (default password = ERP)',
    lastSyncNonce: '',
    lastSyncProof: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await setDoc(doc(db, 'erpAuth', params.credHash), {
    credHash: params.credHash,
    erp: params.erp,
    department: params.department,
    batchYear: params.batchYear,
    rollNo: params.rollNo,
    section: params.section,
    studentName: params.studentName,
    studentKey: params.studentKey,
    usingDefaultPassword: params.usingDefaultPassword,
    updatedAt: serverTimestamp(),
  });

  await setDoc(doc(db, 'erpSessions', params.studentKey), {
    studentKey: params.studentKey,
    erp: params.erp,
    completedExperimentIds: params.completedExperimentIds ?? [],
    observationsByExp: params.vaultObservations ?? {},
    statsByExp: params.vaultStats ?? {},
    updatedAt: serverTimestamp(),
  });
}

export async function addSingleStudentToRoster(params: {
  department: string;
  batchYear: string;
  rollNo: string;
  section: SectionCode;
  studentName: string;
  initialPassword?: string;
}): Promise<StudentRosterRecord> {
  const erp = buildErp({
    department: params.department,
    batchYear: params.batchYear,
    rollNo: params.rollNo,
  });
  const parsed = parseErp(erp);
  if (!parsed.valid) {
    throw new Error('Roll number must be 1 to 4 digits (e.g. 0340).');
  }
  const ref = doc(db, 'students', parsed.erp);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      throw new Error(`Student ERP ${parsed.erp} is already in the roster.`);
    }
    const cleanName = clampStr(params.studentName.trim() || `Student ${parsed.rollNo}`, 120);
    const password = params.initialPassword?.trim() || parsed.erp;
    const usingDefaultPassword = password === parsed.erp;
    const studentKey = generateStudentKey();
    const credHash = await computeErpCredHash(parsed.erp, password);

    await provisionStudentCredentialsAndVault({
      erp: parsed.erp,
      department: parsed.department,
      batchYear: parsed.batchYear,
      rollNo: parsed.rollNo,
      section: params.section,
      studentName: cleanName,
      studentKey,
      credHash,
      usingDefaultPassword,
      lastActivitySummary: 'Registered by Teacher',
    });

    return {
      erp: parsed.erp,
      department: parsed.department,
      batchYear: parsed.batchYear,
      instituteCode: 'PCR',
      rollNo: parsed.rollNo,
      section: params.section,
      studentName: cleanName,
      studentKey,
      authCredHash: credHash,
      usingDefaultPassword,
      experimentsCompleted: 0,
      totalActions: 0,
      totalReadings: 0,
      handsOnActions: 0,
      consoleActions: 0,
      lastExperimentId: '',
      lastActivitySummary: 'Registered by Teacher',
      lastSyncNonce: '',
      lastSyncProof: '',
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
  } catch (err) {
    if (err instanceof Error && err.message.includes('already in the roster')) throw err;
    handleFirestoreError(err, OperationType.CREATE, `students/${parsed.erp}`);
  }
}

export async function updateStudentDetailsByTeacher(params: {
  erp: string;
  studentName: string;
  section: SectionCode;
}): Promise<StudentRosterRecord> {
  const parsed = parseErp(params.erp);
  if (!parsed.valid) throw new Error('Invalid student ERP identifier.');
  if (!isValidSection(params.section)) throw new Error('Select a valid division.');
  const studentName = clampStr(params.studentName.trim(), 120);
  if (!studentName) throw new Error('Student name is required.');

  const studentRef = doc(db, 'students', parsed.erp);
  const studentSnapshot = await getDoc(studentRef).catch((err) =>
    handleFirestoreError(err, OperationType.UPDATE, `students/${parsed.erp}`),
  );
  if (!studentSnapshot.exists()) {
    throw new Error(`Student ${parsed.erp} was not found in the roster.`);
  }

  const existing = parseRosterDoc(studentSnapshot.data() as Record<string, unknown>);
  if (!existing.authCredHash) {
    throw new Error(`Student ${parsed.erp} has no linked credential record.`);
  }

  const credentialRef = doc(db, 'erpAuth', existing.authCredHash);
  const credentialSnapshot = await getDoc(credentialRef).catch((err) =>
    handleFirestoreError(err, OperationType.UPDATE, `erpAuth/${existing.authCredHash}`),
  );
  if (!credentialSnapshot.exists()) {
    throw new Error(`Student ${parsed.erp} has no linked credential record.`);
  }

  const batch = writeBatch(db);
  batch.update(studentRef, {
    studentName,
    section: params.section,
    updatedAt: serverTimestamp(),
  });
  batch.update(credentialRef, {
    studentName,
    section: params.section,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `students/${parsed.erp}`);
  }

  return {
    ...existing,
    studentName,
    section: params.section,
    updatedAtMs: Date.now(),
  };
}

export async function addBatchStudentsToRoster(params: {
  department: string;
  batchYear: string;
  section: SectionCode;
  startRoll: number;
  endRoll: number;
}): Promise<number> {
  const from = Math.max(1, Math.min(9999, Math.floor(params.startRoll)));
  const to = Math.max(from, Math.min(9999, Math.floor(params.endRoll)));
  if (to - from + 1 > 30) {
    throw new Error('Bulk add supports up to 30 roll numbers at once.');
  }
  let created = 0;
  for (let r = from; r <= to; r++) {
    const erp = buildErp({
      department: params.department,
      batchYear: params.batchYear,
      rollNo: r,
    });
    const parsed = parseErp(erp);
    if (!parsed.valid) continue;
    const ref = doc(db, 'students', parsed.erp);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        const studentKey = generateStudentKey();
        const credHash = await computeErpCredHash(parsed.erp, parsed.erp);
        await provisionStudentCredentialsAndVault({
          erp: parsed.erp,
          department: parsed.department,
          batchYear: parsed.batchYear,
          rollNo: parsed.rollNo,
          section: params.section,
          studentName: `${parsed.department}-${params.section} Roll ${parsed.rollNo}`,
          studentKey,
          credHash,
          usingDefaultPassword: true,
          lastActivitySummary: 'Added via division roster range',
        });
        created++;
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `students/${parsed.erp}`);
    }
  }
  return created;
}

export async function updateStudentPasswordByTeacher(params: {
  erp: string;
  newPassword?: string;
}): Promise<{ usingDefaultPassword: boolean }> {
  const parsed = parseErp(params.erp);
  if (!parsed.valid) {
    throw new Error('Invalid student ERP identifier.');
  }

  const ref = doc(db, 'students', parsed.erp);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error(`Student ${parsed.erp} was not found in the roster.`);
    }
    const existing = parseRosterDoc(snap.data() as Record<string, unknown>);
    const finalPassword = params.newPassword?.trim() || parsed.erp;
    const usingDefaultPassword = finalPassword === parsed.erp;
    const studentKey =
      existing.studentKey && existing.studentKey.length >= 32 ? existing.studentKey : generateStudentKey();
    const oldHash = existing.authCredHash;
    const newHash = await computeErpCredHash(parsed.erp, finalPassword);

    if (oldHash && oldHash !== newHash) {
      try {
        await deleteDoc(doc(db, 'erpAuth', oldHash));
      } catch {
        // Ignore if old credential doc didn't exist
      }
    }

    await setDoc(doc(db, 'erpAuth', newHash), {
      credHash: newHash,
      erp: existing.erp,
      department: existing.department,
      batchYear: existing.batchYear,
      rollNo: existing.rollNo,
      section: existing.section,
      studentName: existing.studentName,
      studentKey,
      usingDefaultPassword,
      updatedAt: serverTimestamp(),
    });

    await updateDoc(ref, {
      studentKey,
      authCredHash: newHash,
      usingDefaultPassword,
      lastSyncNonce: existing.lastSyncNonce || '',
      lastSyncProof: existing.lastSyncProof || '',
      updatedAt: serverTimestamp(),
    });

    // Ensure session vault exists for studentKey
    const vaultSnap = await getDoc(doc(db, 'erpSessions', studentKey));
    if (!vaultSnap.exists()) {
      await setDoc(doc(db, 'erpSessions', studentKey), {
        studentKey,
        erp: existing.erp,
        completedExperimentIds: [],
        observationsByExp: {},
        statsByExp: {},
        updatedAt: serverTimestamp(),
      });
    }

    return { usingDefaultPassword };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `students/${parsed.erp}`);
  }
}

async function deleteQueryInBatches(baseQuery: Query<DocumentData>): Promise<void> {
  while (true) {
    const snapshot = await getDocs(query(baseQuery, limit(450)));
    if (snapshot.empty) return;
    const batch = writeBatch(db);
    snapshot.docs.forEach((entry) => batch.delete(entry.ref));
    await batch.commit();
  }
}

export async function removeStudentFromRoster(erp: string): Promise<void> {
  const parsed = parseErp(erp);
  if (!parsed.valid) throw new Error('Invalid student ERP identifier.');

  const studentRef = doc(db, 'students', parsed.erp);
  const snap = await getDoc(studentRef).catch((err) =>
    handleFirestoreError(err, OperationType.DELETE, `students/${parsed.erp}`),
  );
  if (snap.exists()) {
    const data = snap.data() as Record<string, unknown>;
    const credentialHash = String(data.authCredHash ?? '');
    const studentKey = String(data.studentKey ?? '');
    const batch = writeBatch(db);
    batch.delete(studentRef);
    if (/^[a-f0-9]{64}$/i.test(credentialHash)) {
      batch.delete(doc(db, 'erpAuth', credentialHash));
    }
    if (/^[a-f0-9]{32,64}$/i.test(studentKey)) {
      batch.delete(doc(db, 'erpSessions', studentKey));
    }
    await batch.commit().catch((err) =>
      handleFirestoreError(err, OperationType.DELETE, `students/${parsed.erp}`),
    );
  }

  const cleanupQueries = [
    query(collection(db, 'students', parsed.erp, 'experiments')),
    query(collection(db, 'students', parsed.erp, 'actions')),
    query(collection(db, 'studentActivity'), where('erpNumber', '==', parsed.erp)),
    query(collection(db, 'studentActivity'), where('erp', '==', parsed.erp)),
  ];
  const failures: string[] = [];
  for (const cleanupQuery of cleanupQueries) {
    try {
      await deleteQueryInBatches(cleanupQuery);
    } catch (err) {
      failures.push(err instanceof Error ? err.message : String(err));
    }
  }
  if (failures.length > 0) {
    handleFirestoreError(
      new Error(
        `Roster/login removed, but some student lab history could not be deleted: ${failures.join('; ')}`,
      ),
      OperationType.DELETE,
      `students/${parsed.erp}`,
    );
  }
}

export async function fetchStudentDossier(roster: StudentRosterRecord): Promise<StudentDossier> {
  let experiments: StudentExperimentProgressRecord[] = [];
  try {
    const expSnap = await getDocs(query(collection(db, 'students', roster.erp, 'experiments'), limit(20)));
    experiments = expSnap.docs.map((d) => parseExperimentDoc(d.data() as Record<string, unknown>));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `students/${roster.erp}/experiments`);
  }

  let actions: StudentActionLogRecord[] = [];
  try {
    const actSnap = await getDocs(
      query(collection(db, 'students', roster.erp, 'actions'), orderBy('createdAt', 'desc'), limit(80)),
    );
    actions = actSnap.docs.map((d) => parseActionDoc(d.id, d.data() as Record<string, unknown>));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `students/${roster.erp}/actions`);
  }

  return { roster, email: null, experiments, actions };
}

/**
 * Live subscription to a single student's telemetry so the Teacher Dashboard
 * can render observation tables from the same source the student app writes to
 * (students/{erp}/experiments + students/{erp}/actions).
 */
export function subscribeStudentTelemetry(
  erp: string,
  onUpdate: (payload: {
    experiments: StudentExperimentProgressRecord[];
    actions: StudentActionLogRecord[];
  }) => void,
  onError: (err: Error) => void,
): () => void {
  let experiments: StudentExperimentProgressRecord[] = [];
  let actions: StudentActionLogRecord[] = [];
  const emit = () => onUpdate({ experiments, actions });

  const unsubExperiments = onSnapshot(
    query(collection(db, 'students', erp, 'experiments'), limit(20)),
    (snap) => {
      experiments = snap.docs.map((d) => parseExperimentDoc(d.data() as Record<string, unknown>));
      emit();
    },
    onError,
  );

  const unsubActions = onSnapshot(
    query(collection(db, 'students', erp, 'actions'), orderBy('createdAt', 'desc'), limit(200)),
    (snap) => {
      actions = snap.docs.map((d) => parseActionDoc(d.id, d.data() as Record<string, unknown>));
      emit();
    },
    onError,
  );

  return () => {
    unsubExperiments();
    unsubActions();
  };
}

/** Batch-load telemetry across the whole roster for the Overview / Experiments tabs. */
export async function fetchStudentsTelemetry(erps: string[]): Promise<{
  experiments: StudentExperimentProgressRecord[];
  actions: StudentActionLogRecord[];
}> {
  const experiments: StudentExperimentProgressRecord[] = [];
  const actions: StudentActionLogRecord[] = [];
  for (const erp of erps) {
    try {
      const expSnap = await getDocs(query(collection(db, 'students', erp, 'experiments'), limit(20)));
      expSnap.docs.forEach((d) => experiments.push(parseExperimentDoc(d.data() as Record<string, unknown>)));
    } catch {
      // Skip students whose telemetry cannot be read
    }
    try {
      const actSnap = await getDocs(
        query(collection(db, 'students', erp, 'actions'), orderBy('createdAt', 'desc'), limit(200)),
      );
      actSnap.docs.forEach((d) => actions.push(parseActionDoc(d.id, d.data() as Record<string, unknown>)));
    } catch {
      // Skip students whose action log cannot be read
    }
  }
  return { experiments, actions };
}

export async function seedSampleComputerRoster(): Promise<number> {
  const samples = [
    {
      erp: 'CO26PCR0340',
      rollNo: '0340',
      section: 'A' as SectionCode,
      name: 'Aarav Kulkarni',
      completed: 2,
      actions: 14,
      readings: 8,
      handsOn: 10,
      console: 4,
      lastExp: 'exp3_ph_titration',
      lastSummary: 'Completed Exp. 01 (410 ppm) & ran 3D pH Titration',
      seedDetailed: true,
    },
    {
      erp: 'CO26PCR0338',
      rollNo: '0338',
      section: 'A' as SectionCode,
      name: 'Sneha Deshmukh',
      completed: 1,
      actions: 9,
      readings: 5,
      handsOn: 7,
      console: 2,
      lastExp: 'exp1_hardness',
      lastSummary: 'Completed EDTA Water Hardness (Std + Sample)',
      seedDetailed: false,
    },
    {
      erp: 'CO26PCR0339',
      rollNo: '0339',
      section: 'A' as SectionCode,
      name: 'Rohan Patil',
      completed: 0,
      actions: 5,
      readings: 3,
      handsOn: 2,
      console: 3,
      lastExp: 'exp4_colorimetry',
      lastSummary: 'Measured 620 nm CuSO4 Absorbance series',
      seedDetailed: false,
    },
    {
      erp: 'CO26PCR0341',
      rollNo: '0341',
      section: 'B' as SectionCode,
      name: 'Ananya Joshi',
      completed: 0,
      actions: 0,
      readings: 0,
      handsOn: 0,
      console: 0,
      lastExp: '',
      lastSummary: 'Roster slot assigned',
      seedDetailed: false,
    },
  ];

  let count = 0;
  for (const s of samples) {
    const ref = doc(db, 'students', s.erp);
    const snap = await getDoc(ref);
    const existingData = snap.exists() ? (snap.data() as Record<string, unknown>) : null;
    const hasErpAuth =
      existingData &&
      typeof existingData.studentKey === 'string' &&
      existingData.studentKey.length >= 32 &&
      typeof existingData.authCredHash === 'string' &&
      existingData.authCredHash.length === 64;

    if (hasErpAuth) continue;

    const studentKey = generateStudentKey();
    const credHash = await computeErpCredHash(s.erp, s.erp);

    const exp1Obs = [
      { id: 's1', values: { part: 'standardization', volume: 10.0 } },
      { id: 's2', values: { part: 'sample', volume: 4.1 } },
    ];
    const exp3Obs = [
      { id: 'p0', values: { volume: 0, ph: 1.05 } },
      { id: 'p1', values: { volume: 5, ph: 1.46 } },
      { id: 'p2', values: { volume: 8, ph: 2.10 } },
      { id: 'p3', values: { volume: 9, ph: 7.00 } },
      { id: 'p4', values: { volume: 10, ph: 11.88 } },
      { id: 'p5', values: { volume: 14, ph: 12.24 } },
    ];

    await provisionStudentCredentialsAndVault({
      erp: s.erp,
      department: 'CO',
      batchYear: '26',
      rollNo: s.rollNo,
      section: s.section,
      studentName: s.name,
      studentKey,
      credHash,
      usingDefaultPassword: true,
      experimentsCompleted: s.completed,
      totalActions: s.actions,
      totalReadings: s.readings,
      handsOnActions: s.handsOn,
      consoleActions: s.console,
      lastExperimentId: s.lastExp,
      lastActivitySummary: s.lastSummary,
      completedExperimentIds: s.seedDetailed ? ['exp1_hardness', 'exp3_ph_titration'] : [],
      vaultObservations: s.seedDetailed
        ? {
            exp1_hardness: exp1Obs,
            exp3_ph_titration: exp3Obs,
          }
        : {},
      vaultStats: s.seedDetailed
        ? {
            exp1_hardness: {
              status: 'completed',
              readings: 2,
              handsOn: 6,
              console: 2,
              durationSec: 215,
              dragDropCount: 4,
              pipetteTransfersCount: 2,
              buttonClicksCount: 2,
            },
            exp3_ph_titration: {
              status: 'completed',
              readings: 6,
              handsOn: 4,
              console: 2,
              durationSec: 185,
              dragDropCount: 3,
              pipetteTransfersCount: 1,
              buttonClicksCount: 2,
            },
          }
        : {},
    });
    count++;

    if (s.seedDetailed) {
      await setDoc(doc(db, 'students', s.erp, 'experiments', 'exp1_hardness'), {
        erp: s.erp,
        ownerUid: studentKey,
        experimentId: 'exp1_hardness',
        experimentNumber: 'Exp. 01',
        experimentTitle: 'Determination of Total Hardness of Water by EDTA Method',
        status: 'completed',
        durationSec: 215,
        dragDropCount: 4,
        pipetteTransfersCount: 2,
        buttonClicksCount: 2,
        samplePresetLabel: 'Sample A (PCCOER Standard)',
        resultSummary: 'M₂ (EDTA) = 0.0100 M · Total Hardness = 410.0 ppm CaCO₃',
        apparatusSummary:
          'Flask on Magnetic Stirrer · 10.00 mL sample transferred via 3D Pipette · Buffer + EBT added · Burette at 4.10 mL',
        keyMetrics: {
          'EDTA Molarity (M₂)': '0.0100 M',
          'Std ZnSO₄ Volume': '10.00 mL',
          'Hard Water Endpoint': '4.10 mL',
          'Total Hardness': '410.0 ppm',
        },
        observations: exp1Obs,
        startedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'students', s.erp, 'experiments', 'exp3_ph_titration'), {
        erp: s.erp,
        ownerUid: studentKey,
        experimentId: 'exp3_ph_titration',
        experimentNumber: 'Exp. 03',
        experimentTitle: 'Determination of Strength of Strong Acid HCl using pH Meter',
        status: 'completed',
        durationSec: 185,
        dragDropCount: 3,
        pipetteTransfersCount: 1,
        buttonClicksCount: 2,
        samplePresetLabel: 'Sample A (PCCOER Standard)',
        resultSummary: 'Equivalence V₁ = 9.00 mL NaOH · Strength = 3285 mg/L HCl (0.090 N)',
        apparatusSummary: 'pH Probe immersed & calibrated (ATC) · Stirrer 320 RPM · Burette NaOH added: 14.00 mL',
        keyMetrics: {
          'Equivalence Volume V₁': '9.00 mL',
          'HCl Normality': '0.090 N',
          'HCl Strength': '3285 mg/L',
          'Final Measured pH': '12.24',
        },
        observations: exp3Obs,
        startedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const sampleLogs: Array<{
        expId: ExperimentId;
        expNum: string;
        type: LabActionCategory;
        method: LabActionMethod;
        summary: string;
        details: string;
      }> = [
        {
          expId: 'exp1_hardness',
          expNum: 'Exp. 01',
          type: 'pipette',
          method: '3d_bench',
          summary: 'Drew 10.00 mL sample from stock beaker using 3D volumetric pipette',
          details: 'Source beaker 50.0 mL -> 40.0 mL',
        },
        {
          expId: 'exp1_hardness',
          expNum: 'Exp. 01',
          type: 'pipette',
          method: '3d_bench',
          summary: 'Dispensed 10.00 mL sample into conical flask on stirrer',
          details: 'Flask volume = 10.00 mL (Standardization)',
        },
        {
          expId: 'exp1_hardness',
          expNum: 'Exp. 01',
          type: 'drag_drop',
          method: '3d_bench',
          summary: 'Poured pH 10 Buffer & EBT Indicator bottles into conical flask',
          details: 'Solution turned Wine Red [Ca-EBT] complex',
        },
        {
          expId: 'exp1_hardness',
          expNum: 'Exp. 01',
          type: 'valve_control',
          method: '3d_bench',
          summary: 'Rotated 3D burette stopcock & titrated to Sky Blue endpoint (4.10 mL)',
          details: 'Part II Hard Water Sample A',
        },
        {
          expId: 'exp3_ph_titration',
          expNum: 'Exp. 03',
          type: 'instrument',
          method: '3d_bench',
          summary: 'Calibrated pH meter & immersed glass electrode into HCl beaker',
          details: 'ATC enabled at 25.0 °C',
        },
        {
          expId: 'exp3_ph_titration',
          expNum: 'Exp. 03',
          type: 'reading_recorded',
          method: 'console_ui',
          summary: 'Captured equivalence jump pH 7.00 at 9.00 mL NaOH',
          details: 'Computed strength: 3285 mg/L HCl',
        },
      ];

      for (const l of sampleLogs) {
        await addDoc(collection(db, 'students', s.erp, 'actions'), {
          erp: s.erp,
          ownerUid: studentKey,
          experimentId: l.expId,
          experimentNumber: l.expNum,
          actionType: l.type,
          method: l.method,
          summary: l.summary,
          details: l.details,
          createdAt: serverTimestamp(),
        });
      }
    }
  }
  return count;
}

// ---- Teacher Lab Share Links & QR Assignments ----

export async function createLabShareLink(params: {
  experimentId: ExperimentId;
  restrictedSection: 'ALL' | SectionCode;
  titleNote: string;
  adminUid: string;
}): Promise<LabShareLinkRecord> {
  const meta = getExperimentMeta(params.experimentId);
  const shareCode = generateShareCode();
  const note = clampStr(params.titleNote.trim(), 160);
  try {
    await setDoc(doc(db, 'labShares', shareCode), {
      shareCode,
      experimentId: params.experimentId,
      experimentNumber: meta.number,
      experimentTitle: clampStr(meta.title, 160),
      restrictedSection: params.restrictedSection,
      titleNote: note,
      active: true,
      createdByUid: params.adminUid,
      createdAt: serverTimestamp(),
    });
    return {
      shareCode,
      experimentId: params.experimentId,
      experimentNumber: meta.number,
      experimentTitle: meta.title,
      restrictedSection: params.restrictedSection,
      titleNote: note,
      active: true,
      createdByUid: params.adminUid,
      createdAtMs: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `labShares/${shareCode}`);
  }
}

export function subscribeLabShares(
  onUpdate: (shares: LabShareLinkRecord[]) => void,
  onError: (err: Error) => void,
): () => void {
  const q = query(collection(db, 'labShares'), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => parseLabShareDoc(d.data() as Record<string, unknown>));
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(list);
    },
    (err) => onError(err),
  );
}

export async function toggleLabShareActive(shareCode: string, active: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'labShares', shareCode), { active });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `labShares/${shareCode}`);
  }
}

export async function deleteLabShare(shareCode: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'labShares', shareCode));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `labShares/${shareCode}`);
  }
}

export async function fetchLabShareByCode(rawCode: string): Promise<LabShareLinkRecord | null> {
  const clean = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length < 6 || clean.length > 16) return null;
  try {
    const snap = await getDoc(doc(db, 'labShares', clean));
    if (!snap.exists()) return null;
    return parseLabShareDoc(snap.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

/**
 * Live subscription to a single lab share so the student lab can react the
 * moment the teacher pauses or deletes the shared lab link (lab is no more active).
 * Emits `null` when the share document has been deleted.
 */
export function subscribeLabShareByCode(
  rawCode: string,
  onUpdate: (share: LabShareLinkRecord | null) => void,
  onError: (err: Error) => void,
): () => void {
  const clean = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return onSnapshot(
    doc(db, 'labShares', clean),
    (snap) =>
      onUpdate(snap.exists() ? parseLabShareDoc(snap.data() as Record<string, unknown>) : null),
    onError,
  );
}

// ---- Telemetry & Apparatus Snapshots ----

export function buildExperimentTelemetrySnapshot(simState: SimulationState): {
  status: 'not_started' | 'in_progress' | 'completed';
  resultSummary: string;
  apparatusSummary: string;
  keyMetrics: Record<string, string | number>;
} {
  const id = simState.experimentId;
  const preset = SAMPLE_PRESETS[simState.samplePresetIndex] ?? SAMPLE_PRESETS[0];
  const obs = simState.observations[id] ?? [];

  if (id === 'exp1_hardness') {
    const calculation = calculateExp1Hardness(obs, simState.samplePresetIndex);
    const started = simState.sampleAdded || simState.bufferAdded || simState.indicatorAdded || simState.buretteVolumeAdded > 0 || obs.length > 0;
    const status =
      calculation.hardnessPpm !== null ? 'completed' : started ? 'in_progress' : 'not_started';
    const resultSummary =
      calculation.hardnessPpm !== null && calculation.edtaMolarity !== null
        ? `M₂ (EDTA) = ${calculation.edtaMolarity.toFixed(4)} M · Total Hardness = ${calculation.hardnessPpm.toFixed(1)} ppm CaCO₃`
        : calculation.edtaMolarity === null
          ? 'Pending valid Part I standardization endpoint'
          : `M₂ (EDTA) = ${calculation.edtaMolarity.toFixed(4)} M · Pending valid Part II sample endpoint`;

    return {
      status,
      resultSummary: clampStr(resultSummary, 240),
      apparatusSummary: clampStr(
        `Flask on ${simState.flaskStation} · Sample ${simState.flaskSampleVolumeMl.toFixed(1)} mL · Buffer ${simState.bufferAdded ? 'Yes' : 'No'} · EBT ${simState.indicatorAdded ? 'Yes' : 'No'} · Stirrer ${simState.stirrerRpm} RPM`,
        400,
      ),
      keyMetrics: {
        'Burette Added': `${simState.buretteVolumeAdded.toFixed(2)} mL`,
        'Pipetted Sample': `${simState.flaskSampleVolumeMl.toFixed(2)} mL`,
        'EDTA Molarity':
          calculation.edtaMolarity !== null ? `${calculation.edtaMolarity.toFixed(4)} M` : 'Pending standardization',
        'Total Hardness':
          calculation.hardnessPpm !== null ? `${calculation.hardnessPpm.toFixed(1)} ppm` : 'Pending sample endpoint',
      },
    };
  }

  if (id === 'exp2_alkalinity') {
    const { v1, v2 } = getExp2Endpoints(simState);
    const ph = computeExp2Ph(simState.buretteVolumeAdded, simState.samplePresetIndex);
    const pPpm = (v1 * 0.02 * 50 * 1000) / 10;
    const mPpm = (v2 * 0.02 * 50 * 1000) / 10;
    const started = simState.sampleAdded || simState.indicatorAdded || simState.buretteVolumeAdded > 0 || obs.length > 0;
    return {
      status: obs.length >= 2 ? 'completed' : started ? 'in_progress' : 'not_started',
      resultSummary: clampStr(`P = ${pPpm.toFixed(0)} ppm · M = ${mPpm.toFixed(0)} ppm CaCO₃ (pH ${ph.toFixed(2)})`, 240),
      apparatusSummary: clampStr(
        `Flask on ${simState.flaskStation} · HCl ${simState.buretteVolumeAdded.toFixed(2)} mL · Phenolphthalein ${simState.indicatorAdded ? 'Yes' : 'No'} · MO ${simState.secondIndicatorAdded ? 'Yes' : 'No'}`,
        400,
      ),
      keyMetrics: {
        'HCl Added': `${simState.buretteVolumeAdded.toFixed(2)} mL`,
        'Live pH': ph.toFixed(2),
        'P Alkalinity': `${pPpm.toFixed(0)} ppm`,
        'M Alkalinity': `${mPpm.toFixed(0)} ppm`,
      },
    };
  }

  if (id === 'exp3_ph_titration') {
    const ph = computeExp3Ph(simState.buretteVolumeAdded, simState.samplePresetIndex);
    const eqV = (preset.hclNormality * 30) / 0.3;
    const strengthMgL = (eqV / 30) * 0.3 * 36.5 * 1000;
    const started = simState.electrodeImmersed || simState.phCalibrated || simState.buretteVolumeAdded > 0 || obs.length > 0;
    return {
      status: obs.length >= 4 ? 'completed' : started ? 'in_progress' : 'not_started',
      resultSummary: clampStr(`Equivalence V₁ = ${eqV.toFixed(2)} mL · HCl Strength = ${strengthMgL.toFixed(0)} mg/L`, 240),
      apparatusSummary: clampStr(
        `Probe ${simState.electrodeImmersed ? 'Immersed' : 'In Air'} · ${simState.phCalibrated ? 'Calibrated' : 'Uncalibrated'} · NaOH ${simState.buretteVolumeAdded.toFixed(2)} mL`,
        400,
      ),
      keyMetrics: {
        'NaOH Added': `${simState.buretteVolumeAdded.toFixed(2)} mL`,
        'Measured pH': simState.electrodeImmersed ? ph.toFixed(2) : 'Probe Out',
        'Equivalence V₁': `${eqV.toFixed(2)} mL`,
        'HCl Strength': `${strengthMgL.toFixed(0)} mg/L`,
      },
    };
  }

  if (id === 'exp4_colorimetry') {
    const { absorbance, transmittance } = computeColorimeterReadings(simState);
    const flask = COLORIMETER_FLASKS[simState.selectedFlaskIndex] ?? COLORIMETER_FLASKS[0];
    const started = simState.transmittanceCalibrated || simState.selectedFlaskIndex > 0 || obs.length > 0;
    return {
      status: obs.length >= 4 ? 'completed' : started ? 'in_progress' : 'not_started',
      resultSummary: clampStr(
        `${flask.label} @ ${simState.selectedFilterNm} nm → Abs ${absorbance.toFixed(3)} (${transmittance.toFixed(1)} %T)`,
        240,
      ),
      apparatusSummary: clampStr(
        `Filter ${simState.selectedFilterNm} nm · Cuvette ${simState.cuvetteInserted ? 'Inserted' : 'Outside'} · 100%T Calibrated: ${simState.transmittanceCalibrated ? 'Yes' : 'No'}`,
        400,
      ),
      keyMetrics: {
        'Selected Filter': `${simState.selectedFilterNm} nm`,
        'Active Flask': flask.label,
        'Absorbance': absorbance.toFixed(3),
        'Transmittance': `${transmittance.toFixed(1)} %T`,
      },
    };
  }

  if (id === 'exp5_conductometry') {
    const cond = computeExp5Conductance(simState.buretteVolumeAdded, simState.samplePresetIndex);
    const started = simState.electrodeImmersed || simState.buretteVolumeAdded > 0 || obs.length > 0;
    return {
      status: obs.length >= 5 ? 'completed' : started ? 'in_progress' : 'not_started',
      resultSummary: clampStr(
        `Conductance ${cond.toFixed(2)} mS @ ${simState.buretteVolumeAdded.toFixed(1)} mL NaOH (Breaks V₁=${preset.condV1} mL, V₂=${preset.condV2} mL)`,
        240,
      ),
      apparatusSummary: clampStr(
        `Cell ${simState.electrodeImmersed ? 'Immersed' : 'Out'} · Stirrer ${simState.stirrerRpm} RPM · Burette ${simState.buretteVolumeAdded.toFixed(1)} mL`,
        400,
      ),
      keyMetrics: {
        'NaOH Added': `${simState.buretteVolumeAdded.toFixed(1)} mL`,
        'Conductance': `${cond.toFixed(2)} mS`,
        'HCl Break V₁': `${preset.condV1.toFixed(1)} mL`,
        'Total Break V₂': `${preset.condV2.toFixed(1)} mL`,
      },
    };
  }

  if (id === 'exp6_phenol_resin') {
    const started = simState.aceticAdded || simState.formalinAdded || simState.hclCatalystAdded || simState.reactionTimeSec > 0;
    return {
      status: simState.reactionTimeSec >= 270 ? 'completed' : started ? 'in_progress' : 'not_started',
      resultSummary: clampStr(
        `Temp ${simState.reactionTempC.toFixed(1)} °C · Bakelite Resin Yield ${simState.resinYieldGrams.toFixed(2)} g`,
        240,
      ),
      apparatusSummary: clampStr(
        `Beaker on ${simState.flaskStation} · Acetic ${simState.aceticAdded ? 'Yes' : 'No'} · Formalin ${simState.formalinAdded ? 'Yes' : 'No'} · HCl ${simState.hclCatalystAdded ? 'Yes' : 'No'}`,
        400,
      ),
      keyMetrics: {
        'Reaction Time': `${Math.round(simState.reactionTimeSec)} s`,
        'Peak Temp': `${simState.reactionTempC.toFixed(1)} °C`,
        'Resin Yield': `${simState.resinYieldGrams.toFixed(2)} g`,
        'Manual Stir Strokes': simState.manualStirCount,
      },
    };
  }

  if (id === 'exp7_chemsketch') {
    return {
      status: 'completed',
      resultSummary: clampStr(`Inspected 3D structure: ${simState.selectedMolecule} (${simState.molecularRepresentation})`, 240),
      apparatusSummary: clampStr(`Mode: ${simState.molecularRepresentation} · Molecule: ${simState.selectedMolecule}`, 400),
      keyMetrics: {
        'Molecule': simState.selectedMolecule,
        'Representation': simState.molecularRepresentation,
      },
    };
  }

  if (id === 'exp8_coal_proximate') {
    const started = simState.coalSampleAdded || simState.coalStage !== 'initial';
    return {
      status: simState.coalStage === 'complete' ? 'completed' : started ? 'in_progress' : 'not_started',
      resultSummary: clampStr(
        `Stage: ${simState.coalStage} · Crucible Mass ${simState.crucibleCurrentMassG.toFixed(4)} g @ ${Math.round(simState.chamberTempC)} °C`,
        240,
      ),
      apparatusSummary: clampStr(
        `Crucible in ${simState.crucibleLocation} · Lid ${simState.crucibleLidOn ? 'On' : 'Off'} · W3=${simState.coalMassW3 ?? '—'} W4=${simState.coalMassW4 ?? '—'} W5=${simState.coalMassW5 ?? '—'}`,
        400,
      ),
      keyMetrics: {
        'Crucible Mass': `${simState.crucibleCurrentMassG.toFixed(4)} g`,
        'Chamber Temp': `${Math.round(simState.chamberTempC)} °C`,
        'Thermal Stage': simState.coalStage,
      },
    };
  }

  if (id === 'exp9_electroplating') {
    const stats = computeElectroplatingStats(simState);
    const started = simState.platingPowerOn || simState.platingTimeMin > 0 || simState.cathodeOnScale;
    return {
      status: simState.platingTimeMin >= 20 ? 'completed' : started ? 'in_progress' : 'not_started',
      resultSummary: clampStr(
        `${simState.platingMetal === 'copper' ? 'Cu' : 'Zn'} Coated: +${(stats.depositedMassG * 1000).toFixed(1)} mg (${stats.thicknessUm.toFixed(1)} μm)`,
        240,
      ),
      apparatusSummary: clampStr(
        `Bath: ${simState.platingMetal} · ${simState.platingVoltageV.toFixed(1)} V · Cathode ${simState.cathodeOnScale ? 'On Balance' : 'In Bath'}`,
        400,
      ),
      keyMetrics: {
        'Metal Bath': simState.platingMetal,
        'DC Voltage': `${simState.platingVoltageV.toFixed(1)} V`,
        'Plating Mass Δm': `${(stats.depositedMassG * 1000).toFixed(1)} mg`,
        'Coating Thickness': `${stats.thicknessUm.toFixed(1)} μm`,
      },
    };
  }

  // exp10_quantum_dots
  const started = simState.tePrecursorAdded || simState.cdPrecursorAdded || simState.qdReactionTimeMin > 0;
  return {
    status: simState.qdUvLampOn && simState.cdPrecursorAdded ? 'completed' : started ? 'in_progress' : 'not_started',
    resultSummary: clampStr(
      `CdTe QD Size d = ${simState.qdParticleDiameterNm.toFixed(2)} nm · Emission λ_em = ${Math.round(simState.qdEmissionNm)} nm`,
      240,
    ),
    apparatusSummary: clampStr(
      `Step: ${simState.qdStep} · Horn ${simState.hornImmersed ? 'Immersed' : 'Lifted'} · UV ${simState.qdUvLampOn ? '365 nm ON' : 'OFF'}`,
      400,
    ),
    keyMetrics: {
      'Diameter': `${simState.qdParticleDiameterNm.toFixed(2)} nm`,
      'Emission λ': `${Math.round(simState.qdEmissionNm)} nm`,
      'Centrifuge RPM': simState.qdCentrifugeRpm,
    },
  };
}

export function describeThreeDLabAction(
  action: LabAction,
  prev: SimulationState,
): { actionType: LabActionCategory; method: LabActionMethod; summary: string; details: string } | null {
  if (action.type === 'place_flask_station') {
    return {
      actionType: 'drag_drop',
      method: '3d_bench',
      summary: `Moved reaction vessel onto ${action.station} station`,
      details: `Previous station: ${prev.flaskStation}`,
    };
  }
  if (action.type === 'place_source_beaker_station') {
    return {
      actionType: 'drag_drop',
      method: '3d_bench',
      summary: `Dragged stock beaker onto ${action.station} station`,
      details: `Stock volume remaining: ${prev.sourceBeakerVolumeMl.toFixed(1)} mL`,
    };
  }
  if (action.type === 'pipette_draw') {
    return {
      actionType: 'pipette',
      method: '3d_bench',
      summary: `Drew ${action.volumeMl.toFixed(2)} mL liquid into 3D volumetric pipette`,
      details: `Drawn directly from stock beaker`,
    };
  }
  if (action.type === 'pipette_dispense') {
    return {
      actionType: 'pipette',
      method: '3d_bench',
      summary: `Dispensed ${action.deltaDispensedMl.toFixed(2)} mL into conical flask`,
      details: `Pipette remaining: ${action.volumeMl.toFixed(2)} mL`,
    };
  }
  if (action.type === 'place_crucible') {
    return {
      actionType: 'drag_drop',
      method: '3d_bench',
      summary: `Transferred silica crucible to ${action.location}`,
      details: `Lid ${prev.crucibleLidOn ? 'closed' : 'open'} · Mass ${prev.crucibleCurrentMassG.toFixed(4)} g`,
    };
  }
  if (action.type === 'place_cathode') {
    return {
      actionType: 'drag_drop',
      method: '3d_bench',
      summary: action.onScale ? 'Placed iron cathode onto analytical balance' : 'Returned iron cathode into electrolytic bath',
      details: `Plating bath: ${prev.platingMetal}`,
    };
  }
  if (action.type === 'set_cathode_lifted') {
    return {
      actionType: 'drag_drop',
      method: '3d_bench',
      summary: action.lifted
        ? 'Lifted iron cathode out of the bath to inspect the plated layer'
        : 'Lowered iron cathode back into the plating bath',
      details: `Plating bath: ${prev.platingMetal}`,
    };
  }
  if (action.type === 'set_stopcock_angle') {
    return {
      actionType: 'valve_control',
      method: '3d_bench',
      summary: action.open
        ? `Opened 3D burette stopcock (${Math.round(action.angle * 100)}% aperture)`
        : `Closed 3D burette stopcock at ${prev.buretteVolumeAdded.toFixed(2)} mL`,
      details: `Burette reading: ${prev.buretteVolumeAdded.toFixed(2)} mL`,
    };
  }
  if (action.type === 'set_electrode_immersed') {
    if (action.immersed === prev.electrodeImmersed) return null;
    return {
      actionType: 'instrument',
      method: '3d_bench',
      summary: action.immersed ? 'Lowered probe electrode into beaker' : 'Lifted probe electrode out of beaker',
      details: `Burette volume: ${prev.buretteVolumeAdded.toFixed(2)} mL`,
    };
  }
  if (action.type === 'set_horn_immersed') {
    if (action.immersed === prev.hornImmersed) return null;
    return {
      actionType: 'instrument',
      method: '3d_bench',
      summary: action.immersed ? 'Immersed ultrasonic sonicator horn' : 'Lifted ultrasonic sonicator horn',
      details: `QD step: ${prev.qdStep}`,
    };
  }
  if (action.type === 'set_cuvette_inserted') {
    return {
      actionType: 'drag_drop',
      method: '3d_bench',
      summary: action.inserted ? 'Inserted optical cuvette into colorimeter slot' : 'Removed optical cuvette from colorimeter',
      details: `Filter ${prev.selectedFilterNm} nm`,
    };
  }
  if (action.type === 'stir_stroke') {
    return null;
  }
  if (action.type === 'trigger') {
    return {
      actionType: 'drag_drop',
      method: '3d_bench',
      summary: `Interacted with 3D apparatus: ${action.targetId.replace(/_/g, ' ')}`,
      details: `Experiment ${prev.experimentId}`,
    };
  }
  return null;
}

export async function syncStudentExperimentAndLog(params: {
  erp: string;
  studentKey: string;
  vault: StudentSessionVaultRecord;
  simState: SimulationState;
  durationSec: number;
  dragDropCount: number;
  pipetteTransfersCount: number;
  buttonClicksCount: number;
  logEntry?: {
    actionType: LabActionCategory;
    method: LabActionMethod;
    summary: string;
    details: string;
  } | null;
}): Promise<StudentSessionVaultRecord> {
  const { erp, studentKey, vault, simState, durationSec, dragDropCount, pipetteTransfersCount, buttonClicksCount, logEntry } =
    params;
  const meta = getExperimentMeta(simState.experimentId);
  const snap = buildExperimentTelemetrySnapshot(simState);
  const preset = SAMPLE_PRESETS[simState.samplePresetIndex] ?? SAMPLE_PRESETS[0];
  const obsList = (simState.observations[simState.experimentId] ?? []).slice(-50);

  const handsOnForExp = dragDropCount + pipetteTransfersCount;
  const alreadyCreated = Boolean(vault.statsByExp[simState.experimentId]);

  const expRef = doc(db, 'students', erp, 'experiments', simState.experimentId);
  const commonExpFields = {
    status: snap.status,
    durationSec: Math.min(86400, Math.max(0, Math.round(durationSec))),
    dragDropCount: Math.min(10000, dragDropCount),
    pipetteTransfersCount: Math.min(10000, pipetteTransfersCount),
    buttonClicksCount: Math.min(10000, buttonClicksCount),
    samplePresetLabel: clampStr(preset.label, 80),
    resultSummary: snap.resultSummary,
    apparatusSummary: snap.apparatusSummary,
    keyMetrics: snap.keyMetrics,
    observations: obsList,
    updatedAt: serverTimestamp(),
  };

  try {
    if (!alreadyCreated) {
      await setDoc(expRef, {
        erp,
        ownerUid: studentKey,
        experimentId: simState.experimentId,
        experimentNumber: meta.number,
        experimentTitle: clampStr(meta.title, 160),
        ...commonExpFields,
        startedAt: serverTimestamp(),
      });
    } else {
      try {
        await updateDoc(expRef, commonExpFields);
      } catch (updateErr) {
        const msg = updateErr instanceof Error ? updateErr.message.toLowerCase() : String(updateErr).toLowerCase();
        if (msg.includes('not-found') || msg.includes('no document')) {
          await setDoc(expRef, {
            erp,
            ownerUid: studentKey,
            experimentId: simState.experimentId,
            experimentNumber: meta.number,
            experimentTitle: clampStr(meta.title, 160),
            ...commonExpFields,
            startedAt: serverTimestamp(),
          });
        } else {
          throw updateErr;
        }
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `students/${erp}/experiments/${simState.experimentId}`);
  }

  if (logEntry) {
    try {
      await addDoc(collection(db, 'students', erp, 'actions'), {
        erp,
        ownerUid: studentKey,
        experimentId: simState.experimentId,
        experimentNumber: meta.number,
        actionType: logEntry.actionType,
        method: logEntry.method,
        summary: clampStr(logEntry.summary, 240),
        details: clampStr(logEntry.details, 320),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `students/${erp}/actions`);
    }
  }

  // Update in-memory & Firestore StudentSessionVault (never reads /students/{erp})
  const nextStatsByExp: Record<string, ExpStatsSummary> = {
    ...vault.statsByExp,
    [simState.experimentId]: {
      status: snap.status,
      readings: obsList.length,
      handsOn: handsOnForExp,
      console: buttonClicksCount,
      durationSec: Math.min(86400, Math.max(0, Math.round(durationSec))),
      dragDropCount: Math.min(10000, dragDropCount),
      pipetteTransfersCount: Math.min(10000, pipetteTransfersCount),
      buttonClicksCount: Math.min(10000, buttonClicksCount),
    },
  };

  const nextObsByExp = {
    ...vault.observationsByExp,
    [simState.experimentId]: obsList,
  };

  const nextCompletedIds = Object.entries(nextStatsByExp)
    .filter(([, st]) => st.status === 'completed')
    .map(([expId]) => expId as ExperimentId);

  const nextVault: StudentSessionVaultRecord = {
    studentKey,
    erp,
    completedExperimentIds: nextCompletedIds,
    observationsByExp: nextObsByExp,
    statsByExp: nextStatsByExp,
    updatedAtMs: Date.now(),
  };

  try {
    await setDoc(doc(db, 'erpSessions', studentKey), {
      studentKey,
      erp,
      completedExperimentIds: nextCompletedIds,
      observationsByExp: nextObsByExp,
      statsByExp: nextStatsByExp,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `erpSessions/${studentKey}`);
  }

  // Aggregate totals across vault and prove possession of studentKey via nonce + SHA-256 Base64
  let completed = 0;
  let readings = 0;
  let handsOn = 0;
  let consoleCount = 0;
  Object.values(nextStatsByExp).forEach((st) => {
    if (st.status === 'completed') completed++;
    readings += Number(st.readings ?? 0);
    handsOn += Number(st.handsOn ?? 0);
    consoleCount += Number(st.console ?? 0);
  });

  const nonce = generateSyncNonce();
  const proof = await sha256Base64(`${studentKey}:${nonce}`);

  try {
    await updateDoc(doc(db, 'students', erp), {
      experimentsCompleted: Math.min(10, completed),
      totalActions: handsOn + consoleCount,
      totalReadings: readings,
      handsOnActions: handsOn,
      consoleActions: consoleCount,
      lastExperimentId: simState.experimentId,
      lastActivitySummary: clampStr(logEntry?.summary || snap.resultSummary, 200),
      lastSyncNonce: nonce,
      lastSyncProof: proof,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `students/${erp}`);
  }

  return nextVault;
}
