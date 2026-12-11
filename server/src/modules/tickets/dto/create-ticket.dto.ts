import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export type PriorityName = (typeof PRIORITIES)[number];

export class CreateTicketDto {
  @IsString()
  @MinLength(5)
  @MaxLength(150)
  subject: string;

  @IsString()
  @MinLength(10)
  @MaxLength(5000)
  description: string;

  @IsOptional()
  @IsIn(PRIORITIES)
  priority?: PriorityName;
}