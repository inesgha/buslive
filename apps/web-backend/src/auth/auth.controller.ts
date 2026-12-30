import { Body, Controller, HttpCode, Post } from '@nestjs/common';

import { Public } from './decorators/public.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import { ZodValidationPipe } from '../common/validation/zod-validation.pipe';
import { AuthService } from './auth.service';
import type { AuthenticatedUser } from './auth.types';
import { LoginSchema, RefreshSchema } from './auth.schemas';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body(new ZodValidationPipe(LoginSchema)) body: { email: string; password: string }) {
    return this.auth.login(body.email, body.password);
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  refresh(@Body(new ZodValidationPipe(RefreshSchema)) body: { refreshToken: string }) {
    return this.auth.refresh(body.refreshToken);
  }

  @Public()
  @Post('logout')
  @HttpCode(200)
  logout(@Body(new ZodValidationPipe(RefreshSchema)) body: { refreshToken: string }) {
    return this.auth.logout(body.refreshToken);
  }

  @Post('logout-all')
  @HttpCode(200)
  async logoutAll(@CurrentUser() user: AuthenticatedUser | undefined) {
    if (user) await this.auth.logoutAll(user.id);
    return { success: true };
  }

  @Post('me')
  @HttpCode(200)
  me(@CurrentUser() user: AuthenticatedUser | undefined) {
    if (!user) return { user: null as AuthenticatedUser | null };
    return this.auth.getMe(user.id);
  }
}
