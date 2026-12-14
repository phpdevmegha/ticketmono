#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/192cf31cbc94e1ecdaa2eba4523142559191e361af717991dfd2efdbf0b059ae/contract';
import endContract from '../../snapshots/192cf31cbc94e1ecdaa2eba4523142559191e361af717991dfd2efdbf0b059ae/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/db9a12b426d5b16b56fa99515d2c9d124587f85a37876fc670a8c8530a23f2ce/contract';
import startContract from '../../snapshots/db9a12b426d5b16b56fa99515d2c9d124587f85a37876fc670a8c8530a23f2ce/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'attachments',
        column: col('message_id', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.createIndex({
        schema: 'public',
        table: 'attachments',
        index: 'attachments_message_id_idx_8a7ff1ba',
        columns: ['message_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'attachments',
        foreignKey: {
          name: 'attachments_message_id_fkey',
          columns: ['message_id'],
          references: { schema: 'public', table: 'ticket_messages', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
