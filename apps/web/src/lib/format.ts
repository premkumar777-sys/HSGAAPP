import type { Unit } from '@/services/types';

export function wingLabel(wing: Unit['wing']): string {
  return wing === 'scouts' ? 'Scouts' : wing === 'guides' ? 'Guides' : '—';
}
