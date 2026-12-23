import type { GeofenceResult, LeaderAttendanceRow } from '@/services/types';

/** One roll, as far as the attendance of the leader who took it is concerned. */
export interface LeaderRoll {
  leaderId: string | null;
  leaderName: string;
  unitName: string;
  schoolName: string;
  /** The day the roll is for, YYYY-MM-DD. */
  sessionDate: string;
  submittedAt: string;
  geofenceResult: GeofenceResult;
  locationMocked: boolean | null;
}

const istDay = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/**
 * A roll proves the leader was at the school only if it was sent from inside
 * the school area, with a real location, on the day it is for. A roll sent a
 * day late says where the leader was that later day.
 */
export function provesPresence(roll: Pick<LeaderRoll, 'geofenceResult' | 'locationMocked' | 'submittedAt' | 'sessionDate'>) {
  return roll.geofenceResult === 'inside' && roll.locationMocked !== true && istDay(roll.submittedAt) === roll.sessionDate;
}

/**
 * Days each leader took a roll. A day with several rolls (a coordinator with
 * several units) counts once, as "at school" if any of them proves it.
 * Leaders in `expected` without a roll are listed with zero days.
 */
export function summariseLeaders(rolls: LeaderRoll[], expected: { id: string; name: string }[]): LeaderAttendanceRow[] {
  const leaders = new Map<
    string,
    { name: string; units: Set<string>; schools: Set<string>; days: Map<string, boolean> }
  >();
  for (const l of expected) leaders.set(l.id, { name: l.name, units: new Set(), schools: new Set(), days: new Map() });
  for (const r of rolls) {
    // A deleted account keeps only the name saved with the roll.
    const key = r.leaderId ?? `name:${r.leaderName}`;
    const leader = leaders.get(key) ?? {
      name: r.leaderName || 'Unnamed user',
      units: new Set<string>(),
      schools: new Set<string>(),
      days: new Map<string, boolean>(),
    };
    if (r.unitName) leader.units.add(r.unitName);
    if (r.schoolName) leader.schools.add(r.schoolName);
    leader.days.set(r.sessionDate, leader.days.get(r.sessionDate) === true || provesPresence(r));
    leaders.set(key, leader);
  }
  return [...leaders]
    .map(([id, l]) => {
      const atSchool = [...l.days.values()].filter(Boolean).length;
      return {
        id,
        fullName: l.name,
        unitName: [...l.units].sort().join(', '),
        schoolName: [...l.schools].sort().join(', '),
        daysAtSchool: atSchool,
        daysToCheck: l.days.size - atSchool,
        lastRollDate: [...l.days.keys()].sort().at(-1) ?? null,
      };
    })
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}
