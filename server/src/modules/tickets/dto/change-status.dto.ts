import { IsIn } from 'class-validator';
import { STATUSES } from '../statuses.js';
import type { StatusName } from '../statuses.js';

export class ChangeStatusDto {
  @IsIn(STATUSES)
  status: StatusName;
}