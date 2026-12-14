import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { PRIORITIES } from './create-ticket.dto.js';
import { STATUSES } from '../statuses.js';
import type { StatusName } from '../statuses.js';

const ASSIGNEE_SPECIAL = ['me', 'unassigned'] as const;

export class ListTicketsQueryDto {
  @IsOptional()
  @IsIn(STATUSES)
  status?: StatusName;

  @IsOptional()
  @IsIn(PRIORITIES)
  priority?: (typeof PRIORITIES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(100)
  assigneeId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize: number = 10;
}

export { ASSIGNEE_SPECIAL };
