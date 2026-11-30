import { SetMetadata } from '@nestjs/common';
import { Action, Resource } from '../enums/permission.enum.js';

export const PERMISSION_KEY = 'permissions';

export interface PermissionType {
  resource: Resource;
  action: Action;
}

export const Permissions = (...permissions: PermissionType[]) =>
  SetMetadata(PERMISSION_KEY, permissions);
