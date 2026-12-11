import { Injectable } from '@nestjs/common';
import { PrismaService } from './../../prisma/prisma.service.js';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string) {
    return this.prisma.db.orm.public.User.where({ email }).first();
  }

  findById(id: string) {
    return this.prisma.db.orm.public.User
      .select('id', 'name', 'email', 'role')
      .where({ id })
      .first();
  }
  listSupportAgents() {
    return this.prisma.db.orm.public.User
      .select('id', 'name')
      .where({ role: 'SUPPORT' })
      .orderBy((u) => u.name.asc())
      .all();
  }
}