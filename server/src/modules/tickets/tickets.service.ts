import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AuthUser } from '../../common/decorators/roles.decorator.js';
import { CreateTicketDto } from '../tickets/dto/create-ticket.dto.js';

@Injectable()
export class TicketsService {
  constructor(private readonly prisma: PrismaService) {}

  private get tickets() {
    return this.prisma.db.orm.public.Ticket;
  }

  create(user: AuthUser, dto: CreateTicketDto) {
    return this.tickets.create({
      subject: dto.subject,
      description: dto.description,
      priority: dto.priority ?? 'MEDIUM',
      createdById: user.id,
    });
  }

  async list(user: AuthUser) {
    // Clients see only their own tickets. Support sees all of them.
    if (user.role === 'CLIENT') {
      return this.tickets
        .where({ createdById: user.id })
        .include('createdBy', (u) => u.select('id', 'name'))
        .orderBy((t) => t.createdAt.desc())
        .all();
    }
    return this.tickets
      .include('createdBy', (u) => u.select('id', 'name'))
      .orderBy((t) => t.createdAt.desc())
      .all();
  }

  async findOne(user: AuthUser, id: number) {
    const ticket = await this.tickets
      .where({ id })
      .include('createdBy', (u) => u.select('id', 'name', 'email'))
      .first();

    // A client asking for someone else's ticket gets the same answer as a missing ticket.
    if (!ticket || (user.role === 'CLIENT' && ticket.createdById !== user.id)) {
      throw new NotFoundException('Ticket not found');
    }
    return ticket;
  }
}