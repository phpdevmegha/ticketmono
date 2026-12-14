#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/d88c8f97d38e02527e978c7bf15ae8e957fd013b16151ee5b54e23a04868f476/contract';
import startContract from '../../snapshots/d88c8f97d38e02527e978c7bf15ae8e957fd013b16151ee5b54e23a04868f476/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/db9a12b426d5b16b56fa99515d2c9d124587f85a37876fc670a8c8530a23f2ce/contract';
import endContract from '../../snapshots/db9a12b426d5b16b56fa99515d2c9d124587f85a37876fc670a8c8530a23f2ce/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'attachments',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('mime_type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('original_name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('size_bytes', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('stored_name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('ticket_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('uploaded_by_id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'attachments',
        constraint: 'attachments_stored_name_key',
        columns: ['stored_name'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'attachments',
        index: 'attachments_ticket_id_idx_837c90f6',
        columns: ['ticket_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'attachments',
        index: 'attachments_uploaded_by_id_idx_3b353c4a',
        columns: ['uploaded_by_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'attachments',
        foreignKey: {
          name: 'attachments_ticket_id_fkey',
          columns: ['ticket_id'],
          references: { schema: 'public', table: 'tickets', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'attachments',
        foreignKey: {
          name: 'attachments_uploaded_by_id_fkey',
          columns: ['uploaded_by_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
