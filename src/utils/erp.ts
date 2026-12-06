import { DepartmentCode, SectionCode } from '../types/portal';

export const INSTITUTE_CODE = 'PCR' as const;
export const DEFAULT_BATCH_YEAR = '26';

export const DEPARTMENTS: Array<{ code: DepartmentCode; name: string }> = [
  { code: 'CO', name: 'Computer Engineering' },
  { code: 'IT', name: 'Information Technology' },
  { code: 'AI', name: 'AI & Data Science' },
  { code: 'EC', name: 'Electronics & Telecom' },
];

export const SECTIONS: SectionCode[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];

export function isValidSection(val: unknown): val is SectionCode {
  return typeof val === 'string' && SECTIONS.includes(val as SectionCode);
}

export const TEACHER_SUBJECTS = [
  'Engineering Chemistry',
  'Applied Sciences & Humanities',
  'Environmental Engineering',
  'Engineering Materials & Metallurgy',
] as const;

export const ERP_REGEX = /^[A-Z]{2,4}[0-9]{2}PCR[0-9]{4}$/;

export function formatRollNo(raw: string | number): string {
  const digits = String(raw).replace(/\D/g, '');
  if (!digits) return '';
  return digits.slice(-4).padStart(4, '0');
}

export function buildErp(params: {
  department: string;
  batchYear: string;
  rollNo: string | number;
}): string {
  const dept = params.department.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) || 'CO';
  const batch = params.batchYear.replace(/\D/g, '').slice(-2).padStart(2, '0') || DEFAULT_BATCH_YEAR;
  const roll = formatRollNo(params.rollNo);
  if (!roll) return '';
  return `${dept}${batch}${INSTITUTE_CODE}${roll}`;
}

export interface ParsedErp {
  valid: boolean;
  erp: string;
  department: string;
  batchYear: string;
  instituteCode: string;
  rollNo: string;
}

export function parseErp(raw: string): ParsedErp {
  const erp = raw.trim().toUpperCase().replace(/\s+/g, '');
  const match = erp.match(/^([A-Z]{2,4})([0-9]{2})PCR([0-9]{4})$/);
  if (!match) {
    return {
      valid: false,
      erp,
      department: '',
      batchYear: '',
      instituteCode: INSTITUTE_CODE,
      rollNo: '',
    };
  }
  return {
    valid: true,
    erp,
    department: match[1],
    batchYear: match[2],
    instituteCode: INSTITUTE_CODE,
    rollNo: match[3],
  };
}

export function getDepartmentName(code: string): string {
  return DEPARTMENTS.find((d) => d.code === code)?.name ?? code;
}
