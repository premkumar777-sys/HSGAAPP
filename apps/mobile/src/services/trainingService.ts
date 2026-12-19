/**
 * Syllabus progress and badge assessments (PRD §12–13).
 *
 * Unit leaders record a member's progress and badge results here; the
 * district verifies and the state approves on the web portal. Row-level
 * security limits what is returned; every change goes through a database
 * function that enforces the workflow and writes the audit trail.
 */
import { supabase } from '@/lib/supabase';

export const REQUIREMENT_CATEGORIES = {
  scouting_knowledge: 'Scouting knowledge',
  knots_lashings: 'Knots and lashings',
  first_aid: 'First aid',
  pioneering: 'Pioneering',
  fire_cooking: 'Fire and cooking',
  estimation: 'Estimation',
  mapping: 'Mapping',
  signalling: 'Signalling',
  hikes: 'Hikes',
  projects: 'Projects',
  exercise_yoga: 'Exercise and yoga',
  proficiency_badges: 'Proficiency badges',
  other: 'Other',
} as const;
export type RequirementCategory = keyof typeof REQUIREMENT_CATEGORIES;

export type ProgressStatus = 'in_training' | 'submitted' | 'verified' | 'approved' | 'rework';
export type MemberBadgeStatus = 'not_passed' | 'submitted' | 'verified' | 'issued' | 'rework';

export interface TrainingRequirement {
  id: string;
  category: RequirementCategory;
  title: string;
  description: string | null;
  mandatory: boolean;
  requiresApproval: boolean;
}

export interface TrainingLevel {
  id: string;
  name: string;
  durationMonths: number | null;
  /** Requirements in use, in order. */
  requirements: TrainingRequirement[];
}

export interface RequirementProgress {
  id: string;
  requirementId: string;
  status: ProgressStatus;
  completedOn: string | null;
  assessorName: string | null;
  score: number | null;
  notes: string | null;
  verifiedByName: string | null;
  decisionNote: string | null;
}

export interface Badge {
  id: string;
  name: string;
  requiresApproval: boolean;
}

export interface MemberBadge {
  id: string;
  badgeId: string;
  badgeName: string;
  status: MemberBadgeStatus;
  assessedOn: string;
  examinerName: string;
  evidenceNote: string | null;
  badgeNumber: string | null;
  issuedOn: string | null;
  decisionNote: string | null;
}

export interface MemberTraining {
  levels: TrainingLevel[];
  progress: Map<string, RequirementProgress>;
  badges: MemberBadge[];
  /** Badges in use, by name. */
  badgeList: Badge[];
}

/** Per member: the level they are working on and how far through it they are. */
export interface MemberLevelSummary {
  levelName: string | null;
  done: number;
  total: number;
  /** Items waiting for verification or approval. */
  pending: number;
  rework: number;
}

export interface ProgressInput {
  status: 'in_training' | 'submitted';
  completedOn: string | null;
  assessorName: string;
  score: number | null;
  notes: string;
}

export interface BadgeAssessmentInput {
  badgeId: string;
  assessedOn: string;
  examinerName: string;
  result: 'pass' | 'fail';
  evidenceNote: string;
}

export class TrainingError extends Error {}

const LOAD_ERROR = 'Unable to load training records. Check your connection and try again.';

/** Complete: verified, or approved where the requirement needs approval. */
export function isComplete(requirement: TrainingRequirement, progress: RequirementProgress | undefined): boolean {
  if (!progress) return false;
  return requirement.requiresApproval
    ? progress.status === 'approved'
    : progress.status === 'verified' || progress.status === 'approved';
}

/** The leader may still change it: not yet verified. */
export function isEditable(progress: RequirementProgress | undefined): boolean {
  return !progress || ['in_training', 'submitted', 'rework'].includes(progress.status);
}

function saveError(error: { code?: string; message?: string }, fallback: string): TrainingError {
  if (error.code === '42501') return new TrainingError('You are not allowed to record training for this member.');
  // Workflow checks raise plain-language messages.
  if (error.code === '22023' && error.message) return new TrainingError(error.message);
  if (error.code === '23514') {
    if (error.message?.includes('score')) return new TrainingError('The score must be between 0 and 100.');
    return new TrainingError('Some details are too long or not valid. Check them and try again.');
  }
  if (error.code === '22008' || error.code === '22007') return new TrainingError('Enter the date as YYYY-MM-DD.');
  return new TrainingError(fallback);
}

const num = (v: number | string | null) => (v === null ? null : Number(v));

export interface ITrainingService {
  getSyllabus(): Promise<TrainingLevel[]>;
  /** Level summary for each member id given, for the member list. */
  getSummaries(memberIds: string[]): Promise<Map<string, MemberLevelSummary>>;
  getMemberTraining(memberId: string): Promise<MemberTraining>;
  recordProgress(memberId: string, requirementId: string, input: ProgressInput): Promise<void>;
  recordBadgeAssessment(memberId: string, input: BadgeAssessmentInput): Promise<void>;
}

class SupabaseTrainingService implements ITrainingService {
  async getSyllabus(): Promise<TrainingLevel[]> {
    const [levels, requirements] = await Promise.all([
      supabase.from('training_levels').select('id, name, duration_months').eq('active', true).order('sequence'),
      supabase
        .from('training_requirements')
        .select('id, level_id, category, title, description, mandatory, requires_approval')
        .eq('active', true)
        .order('sequence'),
    ]);
    if (levels.error || requirements.error) throw new TrainingError(LOAD_ERROR);
    return levels.data.map((l) => ({
      id: l.id,
      name: l.name,
      durationMonths: l.duration_months,
      requirements: requirements.data
        .filter((r) => r.level_id === l.id)
        .map((r) => ({
          id: r.id,
          category: r.category as RequirementCategory,
          title: r.title,
          description: r.description,
          mandatory: r.mandatory,
          requiresApproval: r.requires_approval,
        })),
    }));
  }

  async getSummaries(memberIds: string[]): Promise<Map<string, MemberLevelSummary>> {
    const result = new Map<string, MemberLevelSummary>();
    if (memberIds.length === 0) return result;
    const [levels, progress] = await Promise.all([
      this.getSyllabus(),
      supabase
        .from('member_requirement_progress')
        .select('id, member_id, requirement_id, status')
        .in('member_id', memberIds),
    ]);
    if (progress.error) throw new TrainingError(LOAD_ERROR);

    const byMember = new Map<string, Map<string, RequirementProgress>>();
    for (const p of progress.data) {
      const map = byMember.get(p.member_id) ?? new Map<string, RequirementProgress>();
      map.set(p.requirement_id, {
        id: p.id,
        requirementId: p.requirement_id,
        status: p.status as ProgressStatus,
        completedOn: null,
        assessorName: null,
        score: null,
        notes: null,
        verifiedByName: null,
        decisionNote: null,
      });
      byMember.set(p.member_id, map);
    }

    for (const memberId of memberIds) {
      const mine = byMember.get(memberId) ?? new Map<string, RequirementProgress>();
      // The current level is the first one whose mandatory requirements are not all complete.
      const current =
        levels.find((l) => {
          const mandatory = l.requirements.filter((r) => r.mandatory);
          return mandatory.length === 0 || mandatory.some((r) => !isComplete(r, mine.get(r.id)));
        }) ?? null;
      const mandatory = current?.requirements.filter((r) => r.mandatory) ?? [];
      const statuses = [...mine.values()].map((p) => p.status);
      result.set(memberId, {
        levelName: current?.name ?? null,
        done: mandatory.filter((r) => isComplete(r, mine.get(r.id))).length,
        total: mandatory.length,
        pending: statuses.filter((s) => s === 'submitted').length,
        rework: statuses.filter((s) => s === 'rework').length,
      });
    }
    return result;
  }

  async getMemberTraining(memberId: string): Promise<MemberTraining> {
    const [levels, progress, badges, badgeList] = await Promise.all([
      this.getSyllabus(),
      supabase
        .from('member_requirement_progress')
        .select('id, requirement_id, status, completed_on, assessor_name, score, notes, verified_by_name, decision_note')
        .eq('member_id', memberId),
      supabase
        .from('member_badges')
        .select(
          'id, badge_id, status, assessed_on, examiner_name, evidence_note, badge_number, issued_on, decision_note, badges(name)',
        )
        .eq('member_id', memberId)
        .order('assessed_on', { ascending: false }),
      supabase.from('badges').select('id, name, requires_approval').eq('active', true).order('name'),
    ]);
    if (progress.error || badges.error || badgeList.error) throw new TrainingError(LOAD_ERROR);
    return {
      levels,
      progress: new Map(
        progress.data.map((p) => [
          p.requirement_id,
          {
            id: p.id,
            requirementId: p.requirement_id,
            status: p.status as ProgressStatus,
            completedOn: p.completed_on,
            assessorName: p.assessor_name,
            score: num(p.score),
            notes: p.notes,
            verifiedByName: p.verified_by_name,
            decisionNote: p.decision_note,
          },
        ]),
      ),
      badges: badges.data.map((b) => ({
        id: b.id,
        badgeId: b.badge_id,
        badgeName: b.badges?.name ?? '',
        status: b.status as MemberBadgeStatus,
        assessedOn: b.assessed_on,
        examinerName: b.examiner_name,
        evidenceNote: b.evidence_note,
        badgeNumber: b.badge_number,
        issuedOn: b.issued_on,
        decisionNote: b.decision_note,
      })),
      badgeList: badgeList.data.map((b) => ({ id: b.id, name: b.name, requiresApproval: b.requires_approval })),
    };
  }

  async recordProgress(memberId: string, requirementId: string, input: ProgressInput): Promise<void> {
    const { error } = await supabase.rpc('record_training_progress', {
      p_member_id: memberId,
      p_requirement_id: requirementId,
      p_details: {
        status: input.status,
        completed_on: input.completedOn,
        assessor_name: input.assessorName,
        score: input.score,
        notes: input.notes,
      },
    });
    if (error) throw saveError(error, 'Could not save the progress. Try again.');
  }

  async recordBadgeAssessment(memberId: string, input: BadgeAssessmentInput): Promise<void> {
    const { error } = await supabase.rpc('record_badge_assessment', {
      p_member_id: memberId,
      p_badge_id: input.badgeId,
      p_details: {
        assessed_on: input.assessedOn,
        examiner_name: input.examinerName,
        result: input.result,
        evidence_note: input.evidenceNote,
      },
    });
    if (error) throw saveError(error, 'Could not save the badge assessment. Try again.');
  }
}

export const trainingService: ITrainingService = new SupabaseTrainingService();

/** Today in India Standard Time, as YYYY-MM-DD. */
export function todayIst(offsetDays = 0): string {
  const now = new Date(Date.now() + 5.5 * 3600 * 1000 + offsetDays * 86400 * 1000);
  return now.toISOString().slice(0, 10);
}

export function formatDay(value: string | null): string {
  if (!value) return '';
  const [y, m, d] = value.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
