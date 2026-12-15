import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { statusLabel, ticketCode } from './notification.format.js';
import {
  assignmentRecipients,
  internalNoteRecipients,
  publicMessageRecipients,
  statusChangeRecipients,
  type NotificationActor,
  type NotificationTicket,
} from './notification.recipients.js';

type TxLike = {
  orm: {
    public: any;
  };
};

type CreateInput = {
  userId: string;
  ticketId: number;
  type: string;
  message: string;
  dedupeKey?: string;
};

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  private publicOrm(tx?: TxLike | null) {
    return tx ? tx.orm.public : this.prisma.db.orm.public;
  }

  private notifications(tx?: TxLike | null) {
    return this.publicOrm(tx).Notification;
  }

  async create(tx: TxLike | null, input: CreateInput) {
    const notification = this.notifications(tx);

    if (input.dedupeKey) {
      const existing = await notification.where({ dedupeKey: input.dedupeKey }).first();
      if (existing) return existing;
    }

    return notification.create({
      userId: input.userId,
      ticketId: input.ticketId,
      type: input.type,
      message: input.message,
      dedupeKey: input.dedupeKey ?? null,
      readAt: null,
    });
  }

  async recordAssignment(
    tx: TxLike,
    input: {
      actor: NotificationActor;
      ticket: NotificationTicket;
    },
  ) {
    const recipients = assignmentRecipients(input.actor.id, input.ticket.assigneeId);
    const message = `${ticketCode(input.ticket.id)} was assigned to you`;

    for (const userId of recipients) {
      await this.create(tx, {
        userId,
        ticketId: input.ticket.id,
        type: 'assigned',
        message,
      });
    }
  }

  async recordMessage(
    tx: TxLike,
    input: {
      actor: NotificationActor;
      ticket: NotificationTicket;
      isInternal: boolean;
    },
  ) {
    let recipients: string[];

    if (input.isInternal) {
      const supportUsers = await this.publicOrm(tx).User
        .select('id', 'role')
        .where({ role: 'SUPPORT' })
        .all();

      recipients = internalNoteRecipients(
        input.actor,
        supportUsers.map((user: { id: string }) => user.id),
      );
    } else {
      recipients = publicMessageRecipients(input.actor, input.ticket);
    }

    const message = input.isInternal
      ? `Internal note on ${ticketCode(input.ticket.id)}`
      : `New reply on ${ticketCode(input.ticket.id)}`;

    for (const userId of recipients) {
      await this.create(tx, {
        userId,
        ticketId: input.ticket.id,
        type: 'new_message',
        message,
      });
    }
  }

  async recordStatusChange(
    tx: TxLike,
    input: {
      actor: NotificationActor;
      ticket: NotificationTicket;
      status: string;
    },
  ) {
    const recipients = statusChangeRecipients(input.actor.id, input.ticket);
    const message = `${ticketCode(input.ticket.id)} is now ${statusLabel(input.status)}`;

    for (const userId of recipients) {
      await this.create(tx, {
        userId,
        ticketId: input.ticket.id,
        type: 'status_changed',
        message,
      });
    }
  }

  async listForUser(userId: string) {
    return this.notifications()
      .where({ userId })
      .orderBy((n: any) => n.createdAt.desc())
      .limit(50)
      .all();
  }

  async unreadCount(userId: string) {
    const result = await this.notifications()
      .where({ userId, readAt: null })
      .aggregate((n: any) => ({ count: n.count() }));

    return Number(result.count ?? 0);
  }

  async markRead(userId: string, id: number) {
    const notification = await this.notifications()
      .where({ id, userId })
      .first();

    if (!notification) throw new NotFoundException('Notification not found');
    if (notification.readAt) return notification;

    return this.notifications()
      .where({ id, userId })
      .update({ readAt: new Date() });
  }

  async markAllRead(userId: string) {
    await this.notifications()
      .where({ userId, readAt: null })
      .update({ readAt: new Date() });

    return { updated: true };
  }
}
