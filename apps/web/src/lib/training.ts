import type { RequirementProgress, TrainingLevel, TrainingRequirement } from '@/services/types';

/** Whether a requirement is complete: verified, or approved where approval is needed. */
export function isComplete(requirement: TrainingRequirement, progress: RequirementProgress | undefined): boolean {
  if (!progress) return false;
  return requirement.requiresApproval ? progress.status === 'approved' : progress.status === 'verified' || progress.status === 'approved';
}

/** Whether every active mandatory requirement of the level is complete (the certificate rule, PRD §26). */
export function isLevelComplete(level: TrainingLevel, progressOf: Map<string, RequirementProgress>): boolean {
  const mandatory = level.requirements.filter((r) => r.active && r.mandatory);
  return mandatory.length > 0 && mandatory.every((r) => isComplete(r, progressOf.get(r.id)));
}
