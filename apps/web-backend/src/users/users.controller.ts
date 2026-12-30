import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { MinRole } from '../auth/decorators/min-role.decorator';
import { ZodValidationPipe } from '../common/validation/zod-validation.pipe';
import type { AuthenticatedUser } from '../auth/auth.types';
import { UsersService } from './users.service';
import { ChangePasswordSchema, SetRoleSchema, UpdateProfileSchema } from './users.schemas';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.users.getProfile(user.id);
  }

  @Patch('me')
  updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(UpdateProfileSchema))
    body: { displayName?: string; locale?: 'fr' | 'ar' },
  ) {
    return this.users.updateProfile(user.id, body);
  }

  @Post('me/password')
  changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(ChangePasswordSchema))
    body: { oldPassword: string; newPassword: string },
  ) {
    return this.users.changePassword(user.id, body.oldPassword, body.newPassword);
  }

  @Get()
  @MinRole('ADMIN')
  list() {
    return this.users.listUsers();
  }

  @Patch(':id/role')
  @MinRole('ADMIN')
  setRole(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(SetRoleSchema)) body: { role: 'USER' | 'MODERATOR' | 'ADMIN' },
  ) {
    return this.users.setRole(id, body.role);
  }

  @Post(':id/suspend')
  @MinRole('ADMIN')
  suspend(@Param('id') id: string) {
    return this.users.suspendUser(id, true);
  }

  @Post(':id/unsuspend')
  @MinRole('ADMIN')
  unsuspend(@Param('id') id: string) {
    return this.users.suspendUser(id, false);
  }
}
