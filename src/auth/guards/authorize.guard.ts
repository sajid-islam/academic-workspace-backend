import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectModel } from '@nestjs/mongoose';
import { Request } from 'express';
import { Model } from 'mongoose';
import {
  PERMISSION_KEY,
  PermissionType,
} from '../../roles/decorators/permission.decorator.js';
import { Action } from '../../roles/enums/permission.enum.js';
import { Role } from '../../roles/schemas/role.schema.js';

@Injectable()
export class AuthorizeGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    @InjectModel(Role.name) private roleModel: Model<Role>,
  ) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions: PermissionType[] =
      this.reflector.getAllAndOverride(PERMISSION_KEY, [
        context.getClass(),
        context.getHandler(),
      ]);
    const request: Request = context.switchToHttp().getRequest();

    const roleNames = request.user.roles;

    if (!roleNames) {
      throw new UnauthorizedException(
        "Don't have the role permission to do this",
      );
    }

    const roles = await this.roleModel
      .find({ name: { $in: roleNames } })
      .select('name permissions -_id');

    const allPermissions = roles.flatMap((role) => role.permissions);

    const mergedPermissions = this.mergePermissions(allPermissions);
    const hasPermissions = requiredPermissions.every(
      (p) => mergedPermissions[p.resource],
    );

    if (!hasPermissions) {
      throw new UnauthorizedException("Don't have the permission to do this");
    }

    const hasActionsPermission = requiredPermissions.every((p) =>
      mergedPermissions[p.resource].actions.includes(p.action),
    );

    if (!hasActionsPermission) {
      throw new UnauthorizedException(
        "Don't have the permissions action to do this",
      );
    }

    return true;
  }

  // Merge permissions method
  mergePermissions(allPermissions: { resource: string; actions: Action[] }[]) {
    return allPermissions.reduce(
      (prev, curr) => {
        if (!prev[curr.resource]) {
          prev[curr.resource] = {
            resource: curr.resource,
            actions: curr.actions,
          };
        } else {
          prev[curr.resource] = {
            resource: curr.resource,
            actions: [
              ...new Set([...prev[curr.resource].actions, ...curr.actions]),
            ],
          };
        }
        return prev;
      },
      {} as Record<string, { resource: string; actions: Action[] }>,
    );
  }
}
