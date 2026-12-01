import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import { User } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { SupabaseAuthGuard } from './supabase-auth.guard';

export const FREE_PLAN_ACTIVE_LIMIT = 10;

@ApiTags('Auth')
@ApiBearerAuth('supabase-jwt')
@UseGuards(SupabaseAuthGuard)
@Controller('auth')
export class AuthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get the authenticated SubTrack user profile and plan entitlement' })
  @ApiResponse({ status: 200, description: 'Authenticated user profile returned' })
  @ApiResponse({ status: 401, description: 'Missing or invalid Supabase JWT' })
  async getMe(@CurrentUser() user: User) {
    const activeSubscriptionsCount = await this.prisma.subscription.count({
      where: {
        userId: user.id,
        status: 'ACTIVE',
        isTrial: false,
      },
    });

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      preferredCurrency: user.preferredCurrency,
      timezone: user.timezone,
      planTier: user.planTier,
      notificationsEnabled: user.notificationsEnabled,
      defaultReminderDays: user.defaultReminderDays,
      onboardingCompleted: user.onboardingCompleted,
      entitlements: {
        activeSubscriptionsCount,
        activeLimit: user.planTier === 'PREMIUM' ? null : FREE_PLAN_ACTIVE_LIMIT,
      },
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
