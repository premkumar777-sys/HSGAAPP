import type { RoleCode, UnitWing } from '@/services/types';

import type { SheetRows } from './xlsxRead';

/**
 * Turns the filled "HSGA-schools-and-leaders" sheet into a list of what to
 * add, and what is wrong with it. Nothing here talks to the server, and what
 * is already in the system is left as it is, so the same file can be uploaded
 * again (for example after the internet dropped).
 */

export interface SheetProblem {
  sheet: string;
  row: number;
  text: string;
  /** An error must be put right in the file; a warning is only to look at. */
  level: 'error' | 'warning';
}

export interface PlannedDistrict {
  key: string;
  name: string;
  code: string;
  id: string | null;
}

export interface PlannedSchool {
  key: string;
  district: string;
  name: string;
  code: string;
  udise: string;
  address: string;
  pin: string;
  latitude: string;
  longitude: string;
  coordinator: string;
  id: string | null;
}

export interface PlannedUnit {
  key: string;
  school: string;
  name: string;
  code: string;
  wing: UnitWing;
  id: string | null;
}

export interface PlannedJob {
  role: RoleCode;
  /** Keys of where it is; empty for a state-level role. */
  district: string | null;
  school: string | null;
  unit: string | null;
  /** In words, e.g. "Scout Master, Scout Troop 1, ZP High School". */
  label: string;
  done: boolean;
}

export interface PlannedPerson {
  email: string;
  name: string;
  userId: string | null;
  jobs: PlannedJob[];
}

export interface ImportPlan {
  districts: PlannedDistrict[];
  schools: PlannedSchool[];
  units: PlannedUnit[];
  people: PlannedPerson[];
  problems: SheetProblem[];
}

/** What the system has now. */
export interface ExistingRecords {
  districts: { id: string; name: string; code: string }[];
  schools: { id: string; districtId: string; name: string; code: string }[];
  units: { id: string; schoolId: string; name: string; code: string; wing: UnitWing | null }[];
  assignments: { userId: string; email: string; displayName: string; roleCode: RoleCode; scopeLabel: string }[];
}

export class SheetFormatError extends Error {}

const SCHOOL_HEADINGS = [
  'District', 'School name', 'School code', 'UDISE code', 'Address', 'PIN code', 'Latitude', 'Longitude', 'Name', 'Email',
  'Scout unit name', 'Scout Master name', 'Scout Master email', 'Guide unit name', 'Guide Captain name', 'Guide Captain email',
];
const OFFICIAL_HEADINGS = ['Role', 'Name', 'Email', 'District'];
const HEADING_ROW = 1;

/** Telangana's districts and the short code each gets when it is added. */
const DISTRICT_CODES: Record<string, string> = {
  Adilabad: 'ADB', 'Bhadradri Kothagudem': 'BDK', Hanumakonda: 'HNK', Hyderabad: 'HYD', Jagtial: 'JGL', Jangaon: 'JNG',
  'Jayashankar Bhupalpally': 'JBP', 'Jogulamba Gadwal': 'GDW', Kamareddy: 'KMR', Karimnagar: 'KRM', Khammam: 'KHM',
  'Kumuram Bheem Asifabad': 'ASF', Mahabubabad: 'MHB', Mahabubnagar: 'MBN', Mancherial: 'MNC', Medak: 'MDK',
  'Medchal–Malkajgiri': 'MDL', Mulugu: 'MLG', Nagarkurnool: 'NGK', Nalgonda: 'NLG', Narayanpet: 'NRP', Nirmal: 'NRM',
  Nizamabad: 'NZB', Peddapalli: 'PDP', 'Rajanna Sircilla': 'SRC', 'Ranga Reddy': 'RR', Sangareddy: 'SRD', Siddipet: 'SDP',
  Suryapet: 'SRP', Vikarabad: 'VKB', Wanaparthy: 'WNP', Warangal: 'WGL', 'Yadadri Bhuvanagiri': 'YDB',
};

const OFFICIAL_ROLES: Record<string, RoleCode> = {
  'state official': 'state_official',
  'district official': 'district_official',
  secretary: 'secretary',
  treasurer: 'treasurer',
};

/** For comparing names: capitals, extra spaces, dashes and full stops do not matter. */
const same = (text: string) =>
  text.toLowerCase().replace(/[‐-―−-]/g, ' ').replace(/[.,'’]/g, '').replace(/\s+/g, ' ').trim();
const KNOWN_DISTRICTS = new Map(Object.keys(DISTRICT_CODES).map((d) => [same(d), d]));
const EMAIL = /^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$/;

function checkHeadings(rows: SheetRows | undefined, expected: string[], sheet: string): SheetRows {
  const got = (rows?.[HEADING_ROW] ?? []).map((h) => same(h.replace(/\*/g, '').replace(/\(.*/, '')));
  if (!rows || expected.some((h, i) => got[i] !== same(h))) {
    throw new SheetFormatError(
      `The sheet “${sheet}” is missing or its headings were changed. Use the HSGA sheet as it is, without adding, moving or renaming columns.`,
    );
  }
  return rows;
}

/** The first of base-001, base-002, … (or base1, base2, …) that is free. */
function freeCode(taken: Set<string>, make: (n: number) => string): string {
  for (let n = 1; ; n += 1) {
    const code = make(n);
    if (!taken.has(code.toLowerCase())) {
      taken.add(code.toLowerCase());
      return code;
    }
  }
}

export function planImport(sheets: Map<string, SheetRows>, existing: ExistingRecords): ImportPlan {
  const schoolRows = checkHeadings(sheets.get('Schools'), SCHOOL_HEADINGS, 'Schools');
  const officialRows = checkHeadings(sheets.get('Officials'), OFFICIAL_HEADINGS, 'Officials');
  const problems: SheetProblem[] = [];
  const districts = new Map<string, PlannedDistrict>();
  const schools = new Map<string, PlannedSchool & { row: number }>();
  const units: PlannedUnit[] = [];
  const people = new Map<string, PlannedPerson & { place: string }>();
  const districtCodes = new Set(existing.districts.map((d) => d.code.toLowerCase()));
  /** School codes used in each district. */
  const schoolCodes = new Map<string, Set<string>>();

  const district = (typed: string): PlannedDistrict => {
    const key = same(typed);
    const known = districts.get(key);
    if (known) return known;
    const inSystem = existing.districts.find((d) => same(d.name) === key);
    const name = inSystem?.name ?? KNOWN_DISTRICTS.get(key) ?? typed;
    const letters = name.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) || 'D';
    const planned: PlannedDistrict = {
      key,
      name,
      id: inSystem?.id ?? null,
      code: inSystem?.code ?? freeCode(districtCodes, (n) => (n === 1 ? (DISTRICT_CODES[name] ?? letters) : `${letters}${n}`)),
    };
    districts.set(key, planned);
    schoolCodes.set(key, new Set(existing.schools.filter((s) => s.districtId === planned.id).map((s) => s.code.toLowerCase())));
    return planned;
  };

  /** Adds a job to the person with this email, or says what is wrong. */
  const person = (sheet: string, row: number, who: string, name: string, typedEmail: string, job: Omit<PlannedJob, 'done'>, scopeLabel: string) => {
    const place = `${sheet}, row ${row}`;
    const problem = (text: string, level: SheetProblem['level'] = 'error') => problems.push({ sheet, row, text, level });
    const email = typedEmail.replace(/^mailto:/i, '').toLowerCase();
    if (!name && !email) return;
    if (!name) return problem(`${who}: the name is missing.`);
    if (!email) return problem(`${who} ${name}: the email is missing. It is needed to sign in.`);
    if (!EMAIL.test(email)) return problem(`${who} ${name}: “${typedEmail}” is not a full email address.`);
    if (name.length < 2 || name.length > 100) return problem(`${who}: the name must have 2 to 100 letters.`);
    const mine = existing.assignments.filter((a) => a.email.toLowerCase() === email);
    let p = people.get(email);
    if (p && same(p.name) !== same(name)) {
      return problem(`${email} is written for both ${p.name} (${p.place}) and ${name}. Each person needs their own email.`);
    }
    if (!p) {
      p = { email, name, userId: mine[0]?.userId ?? null, jobs: [], place };
      people.set(email, p);
      if (mine[0] && same(mine[0].displayName) !== same(name)) {
        problem(`${email} already has a login, for ${mine[0].displayName}. It keeps that name.`, 'warning');
      }
    }
    if (p.jobs.some((j) => j.role === job.role && j.district === job.district && j.school === job.school && j.unit === job.unit)) return;
    p.jobs.push({ ...job, done: mine.some((a) => a.roleCode === job.role && same(a.scopeLabel) === same(scopeLabel)) });
  };

  // Schools ---------------------------------------------------------------------
  schoolRows.forEach((cells, index) => {
    const row = index + 1;
    if (index <= HEADING_ROW || !cells.some(Boolean) || /^example/i.test(cells[1] ?? '')) return;
    const v = SCHOOL_HEADINGS.map((_, i) => cells[i] ?? '');
    const [districtName, name, code, udise, address, pin, , , coordinator, coordinatorEmail] = v;
    let [, , , , , , latitude, longitude] = v;
    const problem = (text: string, level: SheetProblem['level'] = 'error') => problems.push({ sheet: 'Schools', row, text, level });
    if (!name) return problem('The school name is missing.');
    if (!districtName) return problem(`${name}: the district is missing.`);
    const d = district(districtName);
    if (!d.id && !KNOWN_DISTRICTS.has(d.key)) {
      problem(`“${districtName}” is not one of Telangana’s 33 districts. Check the spelling; it will be added as a new district.`, 'warning');
    }

    const key = `${d.key}|${same(name)}`;
    let school = schools.get(key);
    const again = Boolean(school);
    if (!school) {
      const inSystem = existing.schools.find((s) => s.districtId === d.id && d.id !== null && same(s.name) === same(name));
      // Both numbers pasted into the first box, as Google Maps copies them.
      const pasted = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/.exec(latitude);
      if (pasted && (!longitude || longitude === pasted[2])) [, latitude, longitude] = pasted;
      const codes = schoolCodes.get(d.key) ?? new Set<string>();
      if (!inSystem) {
        if (name.length > 200) problem('The school name is too long.');
        if (code && codes.has(code.toLowerCase())) problem(`${name}: the code ${code} is already used by another school in ${d.name}.`);
        if (code.length > 20) problem(`${name}: the school code can have up to 20 letters and numbers.`);
        if (udise && !/^\d{11}$/.test(udise)) problem(`${name}: the UDISE code must have 11 digits.`);
        if (pin && !/^[1-9]\d{5}$/.test(pin)) problem(`${name}: the PIN code must have 6 digits.`);
        if (!latitude && !longitude) {
          problem(`${name}: no latitude and longitude. The school is added, but check-ins there will not count until you enter them.`, 'warning');
        } else {
          const [lat, lon] = [latitude, longitude].map((x) => (x === '' ? NaN : Number(x)));
          if (lat >= 76 && lat <= 82 && lon >= 15 && lon <= 20.5) problem(`${name}: the latitude and longitude are swapped.`);
          else if (!(lat >= 15 && lat <= 20.5 && lon >= 76 && lon <= 82)) {
            problem(`${name}: check the latitude and longitude. In Telangana they are about 15 to 20 and 77 to 81.`);
          }
        }
        if (!coordinator && !coordinatorEmail) {
          problem(`${name}: no School Coordinator. Without one, the school cannot ask for uniforms or enter payments.`, 'warning');
        }
      }
      if (code) codes.add(code.toLowerCase());
      school = {
        key, row, district: d.key, name: inSystem?.name ?? name, udise, address, pin, latitude, longitude, coordinator,
        // Codes left empty are made after the whole file is read, so they never take one written further down.
        code: inSystem?.code ?? code,
        id: inSystem?.id ?? null,
      };
      schools.set(key, school);
    }
    const s = school;
    person('Schools', row, 'School Coordinator', coordinator, coordinatorEmail,
      { role: 'school_coordinator', district: d.key, school: key, unit: null, label: `School Coordinator, ${s.name}` }, s.name);

    let added = 0;
    const sections: [UnitWing, string, string, string, string, string][] = [
      ['scouts', 'Scout Troop', 'Scout Master', v[10], v[11], v[12]],
      ['guides', 'Guide Company', 'Guide Captain', v[13], v[14], v[15]],
    ];
    for (const [wing, kind, title, unitName, leader, email] of sections) {
      if (!unitName && !leader && !email) continue;
      added += 1;
      const inFile = units.filter((u) => u.school === key);
      const inSystem = existing.units.filter((u) => u.schoolId === s.id && s.id !== null);
      const nth = inFile.filter((u) => u.wing === wing).length;
      const finalName = unitName || `${kind} ${nth + 1}`;
      const old = inSystem.find((u) => same(u.name) === same(finalName));
      if (old && old.wing && old.wing !== wing) problem(`${s.name}: ${old.name} is already in the system for the other section.`);
      const clash = inFile.find((u) => same(u.name) === same(finalName));
      if (clash && clash.wing !== wing) problem(`${s.name}: “${finalName}” is written for both Scouts and Guides. Give them different names.`);
      const unitKey = `${key}|${same(finalName)}`;
      if (!clash) {
        units.push({
          key: unitKey, school: key, name: old?.name ?? finalName, wing, id: old?.id ?? null,
          code: old?.code ?? '',
        });
      }
      person('Schools', row, title, leader, email,
        { role: wing === 'scouts' ? 'scout_master' : 'guide_captain', district: d.key, school: key, unit: unitKey, label: `${title}, ${old?.name ?? finalName}, ${s.name}` },
        `${old?.name ?? finalName}, ${s.name}`);
    }
    if (again && added === 0) problem(`${name} is already in row ${s.row}. This row adds nothing new.`, 'warning');
  });
  for (const s of schools.values()) {
    if (!s.code) {
      const base = districts.get(s.district)?.code ?? 'SCH';
      s.code = freeCode(schoolCodes.get(s.district) ?? new Set(), (n) => `${base}-${String(n).padStart(3, '0')}`);
    }
    const taken = new Set(existing.units.filter((u) => u.schoolId === s.id && s.id !== null).map((u) => u.code.toLowerCase()));
    for (const u of units) {
      if (u.school === s.key && !u.code) u.code = freeCode(taken, (n) => `${s.code}-${u.wing === 'scouts' ? 'S' : 'G'}${n}`);
    }
  }

  // Officials ---------------------------------------------------------------------
  officialRows.forEach((cells, index) => {
    const row = index + 1;
    if (index <= HEADING_ROW || !cells.some(Boolean) || /^example/i.test(cells[1] ?? '')) return;
    const [role, name, email, districtName] = [0, 1, 2, 3].map((i) => cells[i] ?? '');
    const problem = (text: string) => problems.push({ sheet: 'Officials', row, text, level: 'error' });
    const code = OFFICIAL_ROLES[same(role)];
    if (!code) return problem(role ? `“${role}” is not a role in the list.` : 'The role is missing.');
    if (!name && !email) return problem('The name and email are missing.');
    if (code !== 'district_official') {
      return person('Officials', row, role, name, email, { role: code, district: null, school: null, unit: null, label: role }, 'Whole state');
    }
    if (!districtName) return problem(`${name || role}: write the district of this District Official.`);
    const d = district(districtName);
    person('Officials', row, role, name, email, { role: code, district: d.key, school: null, unit: null, label: `District Official, ${d.name}` }, `${d.name} district`);
  });

  if (schools.size === 0 && people.size === 0 && problems.length === 0) {
    throw new SheetFormatError('The sheet is empty. Row 3 is only an example and is skipped; start from row 4.');
  }
  return {
    districts: [...districts.values()],
    schools: [...schools.values()],
    units,
    people: [...people.values()],
    problems: problems.sort((a, b) => a.sheet.localeCompare(b.sheet) * -1 || a.row - b.row),
  };
}
