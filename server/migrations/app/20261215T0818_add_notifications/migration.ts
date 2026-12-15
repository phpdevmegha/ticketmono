#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/2960d99c2cb6315298a33dc0ed3eba98e08c0e3c26b5c6eaa34bac7bab68500a/contract';
import endContract from '../../snapshots/2960d99c2cb6315298a33dc0ed3eba98e08c0e3c26b5c6eaa34bac7bab68500a/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/d1faba15685fe105bb7d9b1954d7c9e2fc388f28414f46a30b2bcffe2e08027c/contract';
import startContract from '../../snapshots/d1faba15685fe105bb7d9b1954d7c9e2fc388f28414f46a30b2bcffe2e08027c/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'notifications',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('dedupe_key', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('message', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('read_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('ticket_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('user_id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'notifications',
        constraint: 'notifications_dedupe_key_key',
        columns: ['dedupe_key'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'notifications',
        index: 'notifications_ticket_id_idx_837c90f6',
        columns: ['ticket_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'notifications',
        index: 'notifications_user_id_created_at_idx_b562028f',
        columns: ['user_id', 'created_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'notifications',
        index: 'notifications_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'notifications',
        index: 'notifications_user_id_read_at_idx_2b723ff1',
        columns: ['user_id', 'read_at'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'notifications',
        foreignKey: {
          name: 'notifications_ticket_id_fkey',
          columns: ['ticket_id'],
          references: { schema: 'public', table: 'tickets', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'notifications',
        foreignKey: {
          name: 'notifications_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
