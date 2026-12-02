import { Module } from '@nestjs/common';

import { AnalyticsModule } from '../analytics/analytics.module';
import { BillingModule } from '../billing/billing.module';
import { BudgetModule } from '../budget/budget.module';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';

@Module({
  imports: [AnalyticsModule, BillingModule, BudgetModule],
  controllers: [AiController],
  providers: [AiService],
  exports: [AiService],
})
export class AiModule {}
