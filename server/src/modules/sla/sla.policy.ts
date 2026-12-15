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

export type SlaFlag = 'ON_TRACK' | 'AT_RISK' | 'BREACHED' | 'MET';
export type TimerState = { flag: SlaFlag; dueAt: Date; completedAt: Date | null };

export type SlaTicket = {
  createdAt: Date | string;
  responseDueAt?: Date | string | null;
  resolutionDueAt?: Date | string | null;
  firstResponseAt?: Date | string | null;
  resolvedAt?: Date | string | null;
};

const AT_RISK_FRACTION = 0.25; // less than 25% of the total time left
const toMs = (d: Date | string) => new Date(d).getTime();

export function timerState(
  startedAt: Date | string,
  dueAt: Date | string,
  completedAt: Date | string | null,
  now: Date,
): TimerState {
  const due = toMs(dueAt);
  const total = due - toMs(startedAt);
  let flag: SlaFlag;

  if (completedAt) {
    flag = toMs(completedAt) <= due ? 'MET' : 'BREACHED'; // finished: on time, or late
  } else {
    const left = due - now.getTime();
    if (left < 0) flag = 'BREACHED';
    else if (left < total * AT_RISK_FRACTION) flag = 'AT_RISK';
    else flag = 'ON_TRACK';
  }

  return { flag, dueAt: new Date(dueAt), completedAt: completedAt ? new Date(completedAt) : null };
}

// Returns null for tickets created before SLAs existed (no due dates).
export function slaFor(ticket: SlaTicket, now: Date = new Date()) {
  if (!ticket.responseDueAt || !ticket.resolutionDueAt) return null;
  return {
    response: timerState(
      ticket.createdAt,
      ticket.responseDueAt,
      ticket.firstResponseAt ?? ticket.resolvedAt ?? null, // resolving also ends the response timer
      now,
    ),
    resolution: timerState(ticket.createdAt, ticket.resolutionDueAt, ticket.resolvedAt ?? null, now),
  };
}

// The rule for what counts as the first response.
export function countsAsFirstResponse(
  user: { id: string; role: string },
  ticket: { createdById: string; firstResponseAt?: Date | string | null },
  isInternal: boolean,
): boolean {
  return (
    user.role.toUpperCase() === 'SUPPORT' &&
    !isInternal &&
    ticket.createdById !== user.id &&
    !ticket.firstResponseAt
  );
}