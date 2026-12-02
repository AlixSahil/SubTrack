import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { User } from '../generated/prisma/client';
import { BudgetService } from './budget.service';
import { UpsertBudgetDto } from './dto/upsert-budget.dto';

@ApiTags('Budget')
@ApiBearerAuth('supabase-jwt')
@UseGuards(SupabaseAuthGuard)
@Controller('budget')
export class BudgetController {
  constructor(private readonly budgetService: BudgetService) {}

  @Get()
  @ApiOperation({ summary: 'Get monthly budget limit, thresholds, and current utilization' })
  @ApiResponse({ status: 200, description: 'Budget status returned' })
  getBudget(@CurrentUser() user: User) {
    return this.budgetService.getBudget(user);
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Create or update monthly spending budget' })
  @ApiResponse({ status: 200, description: 'Budget saved' })
  saveBudget(@CurrentUser() user: User, @Body() dto: UpsertBudgetDto) {
    return this.budgetService.upsertBudget(user, dto);
  }

  @Patch()
  @ApiOperation({ summary: 'Update monthly spending budget or alert thresholds' })
  @ApiResponse({ status: 200, description: 'Budget updated' })
  updateBudget(@CurrentUser() user: User, @Body() dto: UpsertBudgetDto) {
    return this.budgetService.upsertBudget(user, dto);
  }
}
