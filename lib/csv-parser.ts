import Papa from 'papaparse';
import { v4 as uuidv4 } from 'uuid';
import type { ParsedConnection, ParseResult } from './types';
export { extractCountry } from './location';

// LinkedIn exports use varying column names — map them all
const COLUMN_ALIASES: Record<string, string> = {
  'first name': 'firstName',
  'firstname': 'firstName',
  'last name': 'lastName',
  'lastname': 'lastName',
  'email address': 'emailAddress',
  'email': 'emailAddress',
  'company': 'company',
  'organization': 'company',
  'employer': 'company',
  'position': 'position',
  'title': 'position',
  'job title': 'position',
  'role': 'position',
  'connected on': 'connectedOn',
  'connection date': 'connectedOn',
  'url': 'url',
  'profile url': 'url',
  'linkedin url': 'url',
  'location': 'location',
  'geography': 'location',
  'region': 'location',
};


const RECENT_GRAD_TITLE_PATTERNS = [
  /\b(student|intern|internship|graduate student|phd (student|candidate)|mba student|research assistant|teaching assistant|trainee|apprentice)\b/i,
];

const RECENT_GRAD_COMPANY_PATTERNS = [
  /\b(university|college|school|institute of technology|polytechnic|academia)\b/i,
];

const CAREER_BREAK_PATTERNS = [
  /\b(career break|sabbatical|on leave|parental leave|gap year|not working|unemployed|job search|open to work|seeking opportunities|between roles)\b/i,
];

function parseDate(raw: string): Date | null {
  if (!raw || !raw.trim()) return null;
  const s = raw.trim();

  // ISO: 2023-04-15
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const d = new Date(s + 'T00:00:00Z');
    return isNaN(d.getTime()) ? null : d;
  }
  // LinkedIn default: "15 Apr 2023" or "Apr 15, 2023"
  const d = new Date(s);
  if (!isNaN(d.getTime())) return d;

  return null;
}

function detectRecentGrad(position: string, company: string, email: string, connectedOn: Date | null): boolean {
  if (email.toLowerCase().includes('.edu')) return true;
  if (RECENT_GRAD_TITLE_PATTERNS.some(p => p.test(position))) return true;
  if (RECENT_GRAD_COMPANY_PATTERNS.some(p => p.test(company))) {
    // Only flag as grad if connected within last 3 years
    if (!connectedOn) return true;
    const yearsSince = (Date.now() - connectedOn.getTime()) / (365.25 * 24 * 3600 * 1000);
    if (yearsSince <= 3) return true;
  }
  return false;
}

function buildColumnMap(headers: string[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const h of headers) {
    const key = h.toLowerCase().trim().replace(/\s+/g, ' ');
    const mapped = COLUMN_ALIASES[key];
    if (mapped) map[h] = mapped;
  }
  return map;
}

function dedupKey(firstName: string, lastName: string, company: string, position: string): string {
  return [firstName, lastName, company, position]
    .map(s => s.toLowerCase().trim())
    .join('|');
}

export function parseLinkedInCSV(csvContent: string): ParseResult {
  const parseIssues: string[] = [];

  // LinkedIn prepends metadata rows — skip until we find the header row
  const lines = csvContent.split(/\r?\n/);
  let headerIdx = 0;
  for (let i = 0; i < Math.min(15, lines.length); i++) {
    if (/first\s*name/i.test(lines[i])) {
      headerIdx = i;
      break;
    }
  }
  const cleanedCsv = lines.slice(headerIdx).join('\n');

  const { data, errors } = Papa.parse<Record<string, string>>(cleanedCsv, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h: string) => h.trim(),
  });

  if (errors.length > 0) {
    parseIssues.push(
      `CSV parse warnings: ${errors.slice(0, 3).map((e: { message: string }) => e.message).join('; ')}`
    );
  }

  if (data.length === 0) {
    return {
      connections: [],
      totalRows: 0,
      skippedRows: 0,
      duplicatesRemoved: 0,
      parseIssues: ['No rows found. Make sure you uploaded a LinkedIn Connections CSV export.'],
      isThinNetwork: true,
      isLargeNetwork: false,
    };
  }

  const colMap = buildColumnMap(Object.keys(data[0] || {}));
  const totalRows = data.length;
  let skippedRows = 0;
  let duplicatesRemoved = 0;
  const seen = new Set<string>();
  const connections: ParsedConnection[] = [];

  for (const row of data) {
    // Map raw columns to normalized field names
    const get = (field: string): string => {
      const origHeader = Object.entries(colMap).find(([, v]) => v === field)?.[0];
      return origHeader ? (row[origHeader] || '').trim() : '';
    };

    const firstName = get('firstName');
    const lastName = get('lastName');
    const company = get('company');
    const position = get('position');
    const email = get('emailAddress');
    const connectedOnRaw = get('connectedOn');
    const locationRaw = get('location') || null;

    // Skip completely empty rows
    if (!firstName && !lastName && !company && !position) {
      skippedRows++;
      continue;
    }

    const rowIssues: string[] = [];
    if (!company) rowIssues.push('Missing company');
    if (!position) rowIssues.push('Missing position');
    if (!firstName && !lastName) rowIssues.push('Missing name');

    // Skip career-break entries (no useful signal for gap analysis)
    if (CAREER_BREAK_PATTERNS.some(p => p.test(`${position} ${company}`))) {
      skippedRows++;
      continue;
    }

    // Deduplicate
    const key = dedupKey(firstName, lastName, company, position);
    if (seen.has(key)) {
      duplicatesRemoved++;
      continue;
    }
    seen.add(key);

    const connectedOn = parseDate(connectedOnRaw);

    const connection: ParsedConnection = {
      id: uuidv4(),
      firstName,
      lastName,
      fullName: `${firstName} ${lastName}`.trim() || company,
      email,
      company,
      position,
      location: locationRaw,
      connectedOn,
      connectedOnRaw,
      isRecentGrad: detectRecentGrad(position, company, email, connectedOn),
      parseIssues: rowIssues,
    };

    connections.push(connection);
  }

  if (connections.length === 0 && totalRows > 0) {
    parseIssues.push('All rows were skipped. Check that the CSV has First Name, Last Name, Company, and Position columns.');
  }

  return {
    connections,
    totalRows,
    skippedRows,
    duplicatesRemoved,
    parseIssues,
    isThinNetwork: connections.length < 50,
    isLargeNetwork: connections.length > 2000,
  };
}
