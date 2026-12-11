import { IsOptional, IsUUID } from 'class-validator';

export class AssignTicketDto {
  // Send null to remove the assignee.
  @IsOptional()
  @IsUUID()
  assigneeId?: string | null;
}