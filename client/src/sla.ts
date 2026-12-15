import type { SlaFlag, SlaInfo } from './api';

export const flagLabel: Record<SlaFlag, string> = {
  ON_TRACK: 'On track',
  AT_RISK: 'At risk',
  BREACHED: 'Breached',
  MET: 'Met',
};

const SEVERITY: SlaFlag[] = ['BREACHED', 'AT_RISK', 'ON_TRACK', 'MET'];

// The worst of the two timers, for the list column.
export function worstFlag(sla: SlaInfo): SlaFlag {
  return SEVERITY.find((f) => sla.response.flag === f || sla.resolution.flag === f) ?? 'ON_TRACK';
}