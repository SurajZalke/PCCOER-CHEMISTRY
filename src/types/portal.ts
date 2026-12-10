import { ExperimentId } from './lab';

export type DepartmentCode = 'CO' | 'IT' | 'AI' | 'EC';
export type SectionCode = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J';
export type ThemeMode = 'light' | 'dark';
export type UserRole = 'student' | 'admin';
export type PortalView = 'lab' | 'manual' | 'teacher_dashboard' | 'student_dashboard';

export interface StudentProfile {
  erpNumber: string;
  name: string;
  section: string;
  rollNumber: string;
  year: string;
  email: string;
  createdAt?: unknown;
  lastLogin?: unknown;
  usingDefaultPassword?: boolean;
}

export interface AuthSession {
  role: UserRole;
  uid: string;
  email: string;
  displayName: string;
  erp?: string;
  department?: string;
  batchYear?: string;
  section?: SectionCode;
  rollNo?: string;
  studentKey?: string;
  usingDefaultPassword?: boolean;
  subject?: string;
  divisions?: SectionCode[];
  needsProfileCompletion?: boolean;
}

export interface StudentRosterRecord {
  erp: string;
  department: string;
  batchYear: string;
  instituteCode: 'PCR';
  rollNo: string;
  section: SectionCode;
  studentName: string;
  studentKey: string;
  authCredHash: string;
  usingDefaultPassword: boolean;
  experimentsCompleted: number;
  totalActions: number;
  totalReadings: number;
  handsOnActions: number;
  consoleActions: number;
  lastExperimentId: string;
  lastActivitySummary: string;
  lastSyncNonce: string;
  lastSyncProof: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ExpStatsSummary {
  status: 'not_started' | 'in_progress' | 'completed';
  readings: number;
  handsOn: number;
  console: number;
  durationSec: number;
  dragDropCount: number;
  pipetteTransfersCount: number;
  buttonClicksCount: number;
}

export interface StudentSessionVaultRecord {
  studentKey: string;
  erp: string;
  completedExperimentIds: ExperimentId[];
  observationsByExp: Record<string, Array<{ id: string; values: Record<string, string | number> }>>;
  statsByExp: Record<string, ExpStatsSummary>;
  updatedAtMs: number;
}

export interface LabShareLinkRecord {
  shareCode: string;
  experimentId: ExperimentId;
  experimentNumber: string;
  experimentTitle: string;
  restrictedSection: 'ALL' | SectionCode;
  titleNote: string;
  active: boolean;
  createdByUid: string;
  createdAtMs: number;
}

export interface StudentExperimentProgressRecord {
  erp: string;
  ownerUid: string;
  experimentId: ExperimentId;
  experimentNumber: string;
  experimentTitle: string;
  status: 'not_started' | 'in_progress' | 'completed';
  durationSec: number;
  dragDropCount: number;
  pipetteTransfersCount: number;
  buttonClicksCount: number;
  samplePresetLabel: string;
  resultSummary: string;
  apparatusSummary: string;
  keyMetrics: Record<string, string | number>;
  observations: Array<{ id: string; values: Record<string, string | number> }>;
  startedAtMs: number;
  updatedAtMs: number;
}

export type LabActionMethod = '3d_bench' | 'console_ui';
export type LabActionCategory =
  | 'drag_drop'
  | 'pipette'
  | 'valve_control'
  | 'instrument'
  | 'reading_recorded'
  | 'console_button';

export interface StudentActionLogRecord {
  id: string;
  erp: string;
  ownerUid: string;
  experimentId: ExperimentId;
  experimentNumber: string;
  actionType: LabActionCategory;
  method: LabActionMethod;
  summary: string;
  details: string;
  createdAtMs: number;
}

export interface StudentDossier {
  roster: StudentRosterRecord;
  email: string | null;
  experiments: StudentExperimentProgressRecord[];
  actions: StudentActionLogRecord[];
}
