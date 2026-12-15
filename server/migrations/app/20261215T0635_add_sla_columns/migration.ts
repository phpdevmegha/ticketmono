#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/192cf31cbc94e1ecdaa2eba4523142559191e361af717991dfd2efdbf0b059ae/contract';
import startContract from '../../snapshots/192cf31cbc94e1ecdaa2eba4523142559191e361af717991dfd2efdbf0b059ae/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/d1faba15685fe105bb7d9b1954d7c9e2fc388f28414f46a30b2bcffe2e08027c/contract';
import endContract from '../../snapshots/d1faba15685fe105bb7d9b1954d7c9e2fc388f28414f46a30b2bcffe2e08027c/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'tickets',
        column: col('firstResponseAt', 'timestamptz(3)', {
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'tickets',
        column: col('resolutionDueAt', 'timestamptz(3)', {
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'tickets',
        column: col('resolvedAt', 'timestamptz(3)', {
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'tickets',
        column: col('responseDueAt', 'timestamptz(3)', {
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
