import { Module } from '@nestjs/common';

import { PaymentHistoryModule } from '../payment-history/payment-history.module';
import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';

@Module({
  imports: [PaymentHistoryModule],
  controllers: [BillingController],
  providers: [BillingService],
  exports: [BillingService],
})
export class BillingModule {}
