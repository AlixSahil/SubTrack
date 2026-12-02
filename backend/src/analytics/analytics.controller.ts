import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { User } from '../generated/prisma/client';
import { AnalyticsService } from './analytics.service';
import {
  QueryAnalyticsOverviewDto,
  QueryAnalyticsTrendsDto,
} from './dto/query-analytics.dto';

@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@UseGuards(SupabaseAuthGuard)
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Get aggregated subscription spending analytics and insights' })
  @ApiResponse({ status: 200, description: 'Analytics overview returned' })
  getOverview(@CurrentUser() user: User, @Query() query: QueryAnalyticsOverviewDto) {
    return this.analyticsService.getOverview(user, query.range);
  }

  @Get('categories')
  @ApiOperation({ summary: 'Get category-level monthly and annual breakdown' })
  @ApiResponse({ status: 200, description: 'Category analytics returned' })
  getCategories(@CurrentUser() user: User) {
    return this.analyticsService.getCategories(user);
  }

  @Get('trends')
  @ApiOperation({ summary: 'Get historical and projected monthly spending trend series' })
  @ApiResponse({ status: 200, description: 'Monthly trend points returned' })
  getTrends(@CurrentUser() user: User, @Query() query: QueryAnalyticsTrendsDto) {
    return this.analyticsService.getTrends(user, query.months);
  }
}
