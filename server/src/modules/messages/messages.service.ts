import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TicketsService } from '../tickets/tickets.service.js';
import type { AuthUser } from '../../common/decorators/roles.decorator.js';
import { CreateMessageDto } from './dto/create-message.dto.js';
import { ticketPolicy } from '../tickets/ticket.policy.js';
@Injectable()
export class MessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tickets: TicketsService,
  ) {}

  private get messages() {
    return this.prisma.db.orm.public.TicketMessage;
  }

  async list(user: AuthUser, ticketId: number) {
    await this.tickets.findOne(user, ticketId); // 404 if this user may not see the ticket

    if (user.role === 'CLIENT') {
      // Internal notes never reach a client.
      return this.messages
        .where({ ticketId, isInternal: false })
        .include('author', (u) => u.select('id', 'name'))
        .orderBy((m) => m.createdAt.asc())
        .all();
    }
    return this.messages
      .where({ ticketId })
      .include('author', (u) => u.select('id', 'name'))
      .orderBy((m) => m.createdAt.asc())
      .all();
  }

  async add(user: AuthUser, ticketId: number, dto: CreateMessageDto) {
    const ticket = await this.tickets.findOne(user, ticketId);

    if (!ticketPolicy.canReply(ticket)) {
      throw new BadRequestException('This ticket is closed');
    }
    if (dto.isInternal && !ticketPolicy.canAddInternalNote(user)) {
      throw new ForbiddenException('Only support can add internal notes');
    }

    return this.messages.create({
      ticketId,
      authorId: user.id,
      body: dto.body,
      isInternal: dto.isInternal ?? false,
    });
  }
}