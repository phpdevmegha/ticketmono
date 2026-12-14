import { BadRequestException, ForbiddenException, Injectable, NotFoundException, StreamableFile } from '@nestjs/common';
import { createReadStream } from 'node:fs';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TicketsService } from '../tickets/tickets.service.js';
import type { AuthUser } from '../../common/decorators/roles.decorator.js';

type UploadedFile = {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
};

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'application/pdf',
  'text/plain',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');

@Injectable()
export class AttachmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tickets: TicketsService,
  ) {}

  private get attachments() {
    return this.prisma.db.orm.public.Attachment;
  }

  private ensureAllowedFile(file: UploadedFile) {
    if (!file) throw new BadRequestException('File is required');
    if (file.size > MAX_FILE_SIZE) {
      throw new BadRequestException('File is too large (max 5 MB)');
    }
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException('File type is not allowed');
    }
  }

  async list(user: AuthUser, ticketId: number) {
    await this.tickets.findOne(user, ticketId);
    return this.attachments
      .where({ ticketId })
      .include('uploadedBy', (u: any) => u.select('id', 'name'))
      .orderBy((a: any) => a.createdAt.desc())
      .all();
  }

  async upload(user: AuthUser, ticketId: number, file: UploadedFile, messageId?: number) {
    await this.tickets.findOne(user, ticketId);
    this.ensureAllowedFile(file);

    if (messageId !== undefined) {
      const message = await this.prisma.db.orm.public.TicketMessage
        .where({ id: messageId, ticketId })
        .first();
      if (!message) {
        throw new BadRequestException('Message not found for this ticket');
      }
    }

    await mkdir(UPLOAD_DIR, { recursive: true });

    const ext = path.extname(file.originalname || '').slice(0, 20);
    const storedName = `${randomUUID()}${ext}`;
    const filePath = path.join(UPLOAD_DIR, storedName);

    await writeFile(filePath, file.buffer);

    try {
      return await this.attachments.create({
        ticketId,
        messageId: messageId ?? null,
        uploadedById: user.id,
        originalName: file.originalname || 'upload',
        storedName,
        mimeType: file.mimetype,
        sizeBytes: file.size,
      });
    } catch (err) {
      // Avoid orphaned files if DB insert fails.
      await unlink(filePath).catch(() => undefined);
      throw err;
    }
  }

  async download(user: AuthUser, ticketId: number, fileId: number) {
    await this.tickets.findOne(user, ticketId);

    const attachment = await this.attachments
      .where({ id: fileId, ticketId })
      .first();

    if (!attachment) {
      throw new NotFoundException('Attachment not found');
    }

    const filePath = path.join(UPLOAD_DIR, attachment.storedName);
    const stream = createReadStream(filePath);

    return {
      stream: new StreamableFile(stream),
      attachment,
    };
  }

  async remove(user: AuthUser, ticketId: number, fileId: number) {
    await this.tickets.findOne(user, ticketId);

    const attachment = await this.attachments
      .where({ id: fileId, ticketId })
      .first();

    if (!attachment) {
      throw new NotFoundException('Attachment not found');
    }

    const canDelete = user.role === 'SUPPORT' || attachment.uploadedById === user.id;
    if (!canDelete) {
      throw new ForbiddenException('You cannot delete this attachment');
    }

    await this.attachments.where({ id: fileId, ticketId }).delete();
    await unlink(path.join(UPLOAD_DIR, attachment.storedName)).catch(() => undefined);

    return { deleted: true };
  }
}
