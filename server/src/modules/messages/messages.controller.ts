import { Body, Controller, Get, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { MessagesService } from './messages.service.js';
import { CreateMessageDto } from './dto/create-message.dto.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import type { AuthUser } from '../../common/decorators/roles.decorator.js';

@Controller('tickets/:ticketId/messages')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MessagesController {
  constructor(private readonly messages: MessagesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Param('ticketId', ParseIntPipe) ticketId: number) {
    return this.messages.list(user, ticketId);
  }

  @Post()
  add(
    @CurrentUser() user: AuthUser,
    @Param('ticketId', ParseIntPipe) ticketId: number,
    @Body() dto: CreateMessageDto,
  ) {
    return this.messages.add(user, ticketId, dto);
  }
}
