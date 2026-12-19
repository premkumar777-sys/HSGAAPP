import { friendlyDbError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

import type {
  Badge,
  MemberBadge,
  MemberBadgeStatus,
  MemberTraining,
  ProgressStatus,
  RequirementCategory,
  TrainingLevel,
  TrainingQueueItem,
  TrainingRequirement,
} from './types';

export interface LevelInput {
  code: string;
  name: string;
  sequence: number;
  durationMonths: number | null;
  description: string;
  active: boolean;
}

export interface RequirementInput {
  category: RequirementCategory;
  title: string;
  description: string;
  mandatory: boolean;
  requiresApproval: boolean;
  sequence: number;
  active: boolean;
}

export interface BadgeInput {
  code: string;
  name: string;
  description: string;
  requiresApproval: boolean;
  active: boolean;
}

export interface ITrainingService {
  /** Levels in order, each with its requirements (inactive ones included). */
  getSyllabus(): Promise<TrainingLevel[]>;
  getBadges(): Promise<Badge[]>;
  saveLevel(id: string | null, organisationId: string, input: LevelInput): Promise<string>;
  saveRequirement(id: string | null, levelId: string, input: RequirementInput): Promise<string>;
  saveBadge(id: string | null, organisationId: string, input: BadgeInput): Promise<string>;
  getMemberTraining(memberId: string): Promise<MemberTraining>;
  /** Submitted work the caller may verify, and verified work they may approve. */
  getQueue(): Promise<TrainingQueueItem[]>;
  decide(item: Pick<TrainingQueueItem, 'id' | 'kind'>, decision: string, note: string): Promise<string>;
}

const TRAINING_MESSAGES: Record<string, string> = {
  training_levels_code_unique: 'Another level already uses this code.',
  training_levels_code_format: 'The code must be capital letters, digits or _ (for example KOMAL_PAD).',
  training_requirements_title_length: 'The title must be 3 to 200 characters.',
  badges_code_unique: 'Another badge already uses this code.',
  badges_code_format: 'The code must be capital letters, digits or _ (for example FIRST_AID).',
};

function trainingError(error: { code?: string; message?: string }, fallback: string): string {
  for (const [constraint, message] of Object.entries(TRAINING_MESSAGES)) {
    if (error.message?.includes(constraint)) return message;
  }
  return friendlyDbError(error, fallback);
}

const text = (v: string | null | undefined) => v ?? '';
const num = (v: number | string | null | undefined) => (v === null || v === undefined ? null : Number(v));

/** Unit id → unit name for everything visible to the caller. */
async function unitNames(): Promise<Map<string, string>> {
  const { data, error } = await supabase.from('units').select('id, name');
  if (error) throw new Error('Unable to load units.');
  return new Map(data.map((u) => [u.id, u.name]));
}

/**
 * The syllabus and badge list are read by everyone in the organisation.
 * Progress is read with row-level security; every change goes through
 * database functions that enforce the workflow and write the audit trail.
 */
class SupabaseTrainingService implements ITrainingService {
  async getSyllabus(): Promise<TrainingLevel[]> {
    const [levels, requirements] = await Promise.all([
      supabase.from('training_levels').select('*').order('sequence'),
      supabase.from('training_requirements').select('*').order('sequence'),
    ]);
    if (levels.error || requirements.error) throw new Error('Unable to load the syllabus.');
    return levels.data.map((l) => ({
      id: l.id,
      organisationId: l.organisation_id,
      code: l.code,
      name: l.name,
      sequence: l.sequence,
      durationMonths: l.duration_months,
      description: text(l.description),
      active: l.active,
      requirements: requirements.data
        .filter((r) => r.level_id === l.id)
        .map(
          (r): TrainingRequirement => ({
            id: r.id,
            levelId: r.level_id,
            category: r.category as RequirementCategory,
            title: r.title,
            description: text(r.description),
            mandatory: r.mandatory,
            requiresApproval: r.requires_approval,
            sequence: r.sequence,
            active: r.active,
          }),
        ),
    }));
  }

  async getBadges(): Promise<Badge[]> {
    const { data, error } = await supabase.from('badges').select('*').order('name');
    if (error) throw new Error('Unable to load badges.');
    return data.map((b) => ({
      id: b.id,
      organisationId: b.organisation_id,
      code: b.code,
      name: b.name,
      description: text(b.description),
      requiresApproval: b.requires_approval,
      active: b.active,
    }));
  }

  async saveLevel(id: string | null, organisationId: string, input: LevelInput): Promise<string> {
    const { data, error } = await supabase.rpc('save_training_level', {
      p_id: id as string,
      p_organisation_id: organisationId,
      p_details: {
        code: input.code,
        name: input.name,
        sequence: input.sequence,
        duration_months: input.durationMonths,
        description: input.description,
        active: input.active,
      },
    });
    if (error) throw new Error(trainingError(error, 'Could not save the level.'));
    return data;
  }

  async saveRequirement(id: string | null, levelId: string, input: RequirementInput): Promise<string> {
    const { data, error } = await supabase.rpc('save_training_requirement', {
      p_id: id as string,
      p_level_id: levelId,
      p_details: {
        category: input.category,
        title: input.title,
        description: input.description,
        mandatory: input.mandatory,
        requires_approval: input.requiresApproval,
        sequence: input.sequence,
        active: input.active,
      },
    });
    if (error) throw new Error(trainingError(error, 'Could not save the requirement.'));
    return data;
  }

  async saveBadge(id: string | null, organisationId: string, input: BadgeInput): Promise<string> {
    const { data, error } = await supabase.rpc('save_badge', {
      p_id: id as string,
      p_organisation_id: organisationId,
      p_details: {
        code: input.code,
        name: input.name,
        description: input.description,
        requires_approval: input.requiresApproval,
        active: input.active,
      },
    });
    if (error) throw new Error(trainingError(error, 'Could not save the badge.'));
    return data;
  }

  async getMemberTraining(memberId: string): Promise<MemberTraining> {
    const [levels, progress, badges] = await Promise.all([
      this.getSyllabus(),
      supabase.from('member_requirement_progress').select('*').eq('member_id', memberId),
      supabase.from('member_badges').select('*, badges(name)').eq('member_id', memberId).order('assessed_on'),
    ]);
    if (progress.error || badges.error) throw new Error('Unable to load training records.');
    return {
      levels,
      progress: progress.data.map((p) => ({
        id: p.id,
        requirementId: p.requirement_id,
        status: p.status as ProgressStatus,
        completedOn: p.completed_on,
        assessorName: p.assessor_name,
        score: num(p.score),
        notes: p.notes,
        submittedByName: p.submitted_by_name,
        verifiedByName: p.verified_by_name,
        approvedByName: p.approved_by_name,
        decisionNote: p.decision_note,
      })),
      badges: badges.data.map(
        (b): MemberBadge => ({
          id: b.id,
          badgeId: b.badge_id,
          badgeName: b.badges?.name ?? '',
          status: b.status as MemberBadgeStatus,
          result: b.result as 'pass' | 'fail',
          assessedOn: b.assessed_on,
          examinerName: b.examiner_name,
          badgeNumber: b.badge_number,
          issuedOn: b.issued_on,
          decisionNote: b.decision_note,
        }),
      ),
    };
  }

  async getQueue(): Promise<TrainingQueueItem[]> {
    const [rows, names] = await Promise.all([supabase.rpc('training_queue'), unitNames()]);
    if (rows.error) throw new Error('Unable to load the verification queue.');
    return rows.data.map((r) => ({
      id: r.id,
      kind: r.kind as 'requirement' | 'badge',
      step: r.step as 'verify' | 'approve',
      memberId: r.member_id,
      memberCode: r.member_code,
      fullName: r.full_name,
      unitName: names.get(r.unit_id) ?? '',
      itemName: r.item_name,
      levelName: r.level_name ?? null,
      category: (r.category as RequirementCategory | null) ?? null,
      doneOn: r.done_on ?? null,
      assessorName: r.assessor_name ?? null,
      score: num(r.score),
      notes: r.notes ?? null,
      submittedByName: r.submitted_by_name ?? null,
      submittedAt: r.submitted_at ?? null,
      verifiedByName: r.verified_by_name ?? null,
      requiresApproval: r.requires_approval,
    }));
  }

  async decide(item: Pick<TrainingQueueItem, 'id' | 'kind'>, decision: string, note: string): Promise<string> {
    const { data, error } =
      item.kind === 'requirement'
        ? await supabase.rpc('decide_training_progress', { p_progress_id: item.id, p_decision: decision, p_note: note })
        : await supabase.rpc('decide_badge', { p_member_badge_id: item.id, p_decision: decision, p_note: note });
    if (error) throw new Error(trainingError(error, 'Could not save the decision.'));
    return data;
  }
}

export const trainingService: ITrainingService = new SupabaseTrainingService();
