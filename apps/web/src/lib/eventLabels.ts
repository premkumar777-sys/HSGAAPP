import type { EventKind, EventLevel, EventOpenTo, EventStatus } from '@/services/types';

export const KINDS: Record<EventKind, string> = {
  camp: 'Camp',
  rally: 'Rally',
  jamboree: 'Jamboree',
  hike: 'Hike',
  training_camp: 'Training camp',
  competition: 'Competition',
  service: 'Service project',
  other: 'Other',
};

export const OPEN_TO: Record<EventOpenTo, string> = { all: 'Scouts and Guides', scouts: 'Scouts only', guides: 'Guides only' };

export const STATUS: Record<EventStatus, { label: string; tone: 'success' | 'warning' | 'neutral' | 'danger' }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  submitted: { label: 'Waiting for approval', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  rejected: { label: 'Returned for changes', tone: 'warning' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  completed: { label: 'Completed', tone: 'success' },
};

/** Whose event it is: the state, a district or a school. */
export function where(e: { level: EventLevel; districtName: string | null; schoolName: string | null }) {
  if (e.level === 'state') return 'State level';
  if (e.level === 'district') return `${e.districtName ?? 'District'} district`;
  return e.schoolName ?? 'School';
}
