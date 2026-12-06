import { parseErp } from './erp';

export interface ParsedStudentRosterEntry {
  erp: string;
  studentName: string;
}

export function parseStudentRosterLines(lines: string[]): ParsedStudentRosterEntry[] {
  const entries: ParsedStudentRosterEntry[] = [];
  const erpPattern = /\b[A-Z]{2,4}\s*\d{2}\s*PCR\s*\d{4}\b/i;

  for (const line of lines) {
    const match = erpPattern.exec(line);
    if (!match) continue;

    const erp = match[0].replace(/\s+/g, '').toUpperCase();
    const parsedErp = parseErp(erp);
    if (!parsedErp.valid) continue;

    const studentName = line.slice(match.index + match[0].length).trim().replace(/\s+/g, ' ');
    if (!studentName || studentName.length > 120) continue;

    entries.push({ erp: parsedErp.erp, studentName });
  }

  if (entries.length === 0) {
    throw new Error(
      'No student rows were found. Use a searchable PDF with PRN numbers followed by student names.',
    );
  }
  return entries;
}
