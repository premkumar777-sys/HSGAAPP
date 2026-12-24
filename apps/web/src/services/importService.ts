import type { ExistingRecords, ImportPlan, PlannedJob } from '@/lib/schoolSheet';

import { EMPTY_SCHOOL_PROFILE, orgService } from './orgService';
import type { CreateUserPayload } from './types';
import { userAdminService } from './userAdminService';

export interface NewLogin {
  email: string;
  name: string;
  jobs: string;
  temporaryPassword: string;
}

export interface ImportResult {
  districts: number;
  schools: number;
  units: number;
  /** New logins, with the password each person needs once. */
  logins: NewLogin[];
  /** Roles given to people who already had a login. */
  roles: number;
  failures: string[];
}

/** How many requests at a time: quick, without crowding the server. */
const AT_ONCE = 4;

async function each<T>(items: T[], work: (item: T) => Promise<void>): Promise<void> {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: Math.min(AT_ONCE, queue.length) }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) await work(item);
    }),
  );
}

const why = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong.');

/**
 * Adds what a checked sheet asks for, with the same server functions as the
 * Schools, Units and Users pages, so every rule and the audit log apply. One
 * failure does not stop the rest: it is reported, and what depends on it is
 * left out. Uploading the file again adds only what is still missing.
 */
export const importService = {
  async existing(organisationId: string): Promise<ExistingRecords> {
    const [districts, schools, units, users] = await Promise.all([
      orgService.getDistricts(),
      orgService.getSchools(),
      orgService.getUnits(),
      userAdminService.listUsers(organisationId),
    ]);
    return {
      districts,
      schools,
      units,
      assignments: users.map((u) => ({ ...u, displayName: u.displayName ?? '' })),
    };
  },

  /** How many steps `run` will take, for the progress bar. */
  steps(plan: ImportPlan): number {
    return (
      plan.districts.filter((d) => !d.id).length +
      plan.schools.filter((s) => !s.id).length +
      plan.units.filter((u) => !u.id).length +
      plan.people.filter((p) => p.jobs.some((j) => !j.done)).length
    );
  },

  async run(organisationId: string, plan: ImportPlan, approve: boolean, onStep: () => void): Promise<ImportResult> {
    const result: ImportResult = { districts: 0, schools: 0, units: 0, logins: [], roles: 0, failures: [] };
    const districtIds = new Map(plan.districts.flatMap((d) => (d.id ? [[d.key, d.id] as const] : [])));
    const schoolIds = new Map(plan.schools.flatMap((s) => (s.id ? [[s.key, s.id] as const] : [])));
    const unitIds = new Map(plan.units.flatMap((u) => (u.id ? [[u.key, u.id] as const] : [])));

    await each(plan.districts.filter((d) => !d.id), async (d) => {
      try {
        districtIds.set(d.key, await orgService.createDistrict(organisationId, d.name, d.code));
        result.districts += 1;
      } catch (err) {
        result.failures.push(`District ${d.name}: ${why(err)}`);
      }
      onStep();
    });

    await each(plan.schools.filter((s) => !s.id), async (s) => {
      const districtId = districtIds.get(s.district);
      try {
        if (!districtId) throw new Error('its district could not be added.');
        const id = await orgService.createSchool(organisationId, districtId, {
          ...EMPTY_SCHOOL_PROFILE,
          name: s.name,
          code: s.code,
          udise_code: s.udise,
          address: s.address,
          pin_code: s.pin,
          latitude: s.latitude,
          longitude: s.longitude,
          coordinator_name: s.coordinator,
        });
        schoolIds.set(s.key, id);
        result.schools += 1;
        if (approve) await orgService.approveSchool(id);
      } catch (err) {
        result.failures.push(schoolIds.has(s.key) ? `School ${s.name} was added but not approved: ${why(err)}` : `School ${s.name}: ${why(err)}`);
      }
      onStep();
    });

    await each(plan.units.filter((u) => !u.id), async (u) => {
      const schoolId = schoolIds.get(u.school);
      const school = plan.schools.find((s) => s.key === u.school)?.name ?? '';
      try {
        if (!schoolId) throw new Error('its school could not be added.');
        unitIds.set(u.key, await orgService.createUnit(schoolId, u.name, u.code, u.wing));
        result.units += 1;
      } catch (err) {
        result.failures.push(`${u.name}, ${school}: ${why(err)}`);
      }
      onStep();
    });

    const roleFor = (job: PlannedJob): Omit<CreateUserPayload, 'email' | 'displayName'> => {
      const [districtId, schoolId, unitId] = [
        job.district ? districtIds.get(job.district) : undefined,
        job.school ? schoolIds.get(job.school) : undefined,
        job.unit ? unitIds.get(job.unit) : undefined,
      ];
      if ((job.district && !districtId) || (job.school && !schoolId) || (job.unit && !unitId)) {
        throw new Error('the school or unit could not be added.');
      }
      return { roleCode: job.role, organisationId, districtId, schoolId, unitId };
    };

    await each(plan.people.filter((p) => p.jobs.some((j) => !j.done)), async (p) => {
      let userId = p.userId;
      const given: string[] = [];
      let password: string | null = null;
      for (const job of p.jobs.filter((j) => !j.done)) {
        try {
          const role = roleFor(job);
          if (userId) {
            await userAdminService.assignRole(userId, role);
            if (!password) result.roles += 1;
          } else {
            const created = await userAdminService.createUser({ email: p.email, displayName: p.name, ...role });
            userId = created.userId;
            password = created.temporaryPassword;
          }
          given.push(job.label);
        } catch (err) {
          result.failures.push(`${p.name} (${job.label}): ${why(err)}`);
        }
      }
      if (password) result.logins.push({ email: p.email, name: p.name, jobs: given.join('; '), temporaryPassword: password });
      onStep();
    });

    result.logins.sort((a, b) => a.jobs.localeCompare(b.jobs));
    return result;
  },
};
