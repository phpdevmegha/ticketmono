import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { Tx } from '../../prisma/db.js';

type HistoryEntry = {
  ticketId: number;
  actorId: string;
  action: string;
  fromValue?: string | null;
  toValue?: string | null;
};

@Injectable()
export class HistoryService {
  constructor(private readonly prisma: PrismaService) {}

  // Takes the open transaction so the history row commits or rolls back with the ticket change.
  record(tx: Tx, entry: HistoryEntry) {
    return tx.orm.public.TicketHistory.create({
      ticketId: entry.ticketId,
      actorId: entry.actorId,
      action: entry.action,
      fromValue: entry.fromValue ?? null,
      toValue: entry.toValue ?? null,
    });
  }

  listForTicket(ticketId: number) {
    return this.prisma.db.orm.public.TicketHistory
      .where({ ticketId })
      .include('actor', (u) => u.select('id', 'name'))
      .orderBy((h) => h.createdAt.asc())
      .all();
  }
}