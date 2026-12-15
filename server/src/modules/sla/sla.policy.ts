export type PriorityKey = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

// Hours allowed for the first response and for the resolution
export const SLA_HOURS: Record<PriorityKey, { response: number; resolution: number }> = {
  CRITICAL: { response: 4, resolution: 24 },
  HIGH: { response: 24, resolution: 96 },
  MEDIUM: { response: 48, resolution: 120 },
  LOW: { response: 72, resolution: 168 },
};

const HOUR_MS = 60 * 60 * 1000;

function hoursFor(priority: string) {
  // Works whether your enum values are stored as HIGH, high or High.
  const key = priority.toUpperCase() as PriorityKey;
  return SLA_HOURS[key] ?? SLA_HOURS.MEDIUM;
}

export function dueTimes(priority: string, createdAt: Date) {
  const hours = hoursFor(priority);
  return {
    responseDueAt: new Date(createdAt.getTime() + hours.response * HOUR_MS),
    resolutionDueAt: new Date(createdAt.getTime() + hours.resolution * HOUR_MS),
  };
}