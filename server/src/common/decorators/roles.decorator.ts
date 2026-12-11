import { SetMetadata } from '@nestjs/common';

export type RoleName = 'client' | 'support';
export type AuthUser = { id: string; role: RoleName };

export const ROLES_KEY = 'roles';
export const Roles = (...roles: RoleName[]) => SetMetadata(ROLES_KEY, roles);