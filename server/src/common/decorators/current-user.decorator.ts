import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthUser } from './roles.decorator.js';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => ctx.switchToHttp().getRequest().user,
);