export type NotificationActor = {
  id: string;
  role: string;
};

export type NotificationTicket = {
  id: number;
  createdById: string;
  assigneeId?: string | null;
};

export function assignmentRecipients(actorId: string, assigneeId: string | null | undefined): string[] {
  if (!assigneeId || assigneeId === actorId) return [];
  return [assigneeId];
}

export function publicMessageRecipients(actor: NotificationActor, ticket: NotificationTicket): string[] {
  if (actor.role.toUpperCase() === 'SUPPORT') {
    return ticket.createdById === actor.id ? [] : [ticket.createdById];
  }

  return ticket.assigneeId ? [ticket.assigneeId] : [];
}

export function internalNoteRecipients(actor: NotificationActor, supportUserIds: string[]): string[] {
  return supportUserIds.filter((id) => id !== actor.id);
}

export function statusChangeRecipients(actorId: string, ticket: NotificationTicket): string[] {
  return ticket.createdById === actorId ? [] : [ticket.createdById];
}
