import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { AttachmentsService } from './attachments.service.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import type { AuthUser } from '../../common/decorators/roles.decorator.js';

@Controller('tickets/:ticketId/attachments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AttachmentsController {
  constructor(private readonly attachments: AttachmentsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Param('ticketId', ParseIntPipe) ticketId: number) {
    return this.attachments.list(user, ticketId);
  }

  @Post()
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  upload(
    @CurrentUser() user: AuthUser,
    @Param('ticketId', ParseIntPipe) ticketId: number,
    @UploadedFile() file: { originalname: string; mimetype: string; size: number; buffer: Buffer },
    @Body('messageId') messageId?: string,
  ) {
    let parsedMessageId: number | undefined;
    if (messageId !== undefined && messageId !== '') {
      parsedMessageId = Number(messageId);
      if (!Number.isInteger(parsedMessageId) || parsedMessageId < 1) {
        throw new BadRequestException('messageId must be a valid integer');
      }
    }
    return this.attachments.upload(user, ticketId, file, parsedMessageId);
  }

  @Get(':fileId')
  async download(
    @CurrentUser() user: AuthUser,
    @Param('ticketId', ParseIntPipe) ticketId: number,
    @Param('fileId', ParseIntPipe) fileId: number,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { stream, attachment } = await this.attachments.download(user, ticketId, fileId);
    res.set({
      'Content-Type': attachment.mimeType,
      'Content-Disposition': `attachment; filename="${encodeURIComponent(attachment.originalName)}"`,
    });
    return stream;
  }

  @Delete(':fileId')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('ticketId', ParseIntPipe) ticketId: number,
    @Param('fileId', ParseIntPipe) fileId: number,
  ) {
    return this.attachments.remove(user, ticketId, fileId);
  }
}
