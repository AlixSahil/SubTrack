import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { User } from '../generated/prisma/client';
import { QueryPaymentHistoryDto } from '../payment-history/dto/query-payment-history.dto';
import { RecordPaymentDto } from '../payment-history/dto/record-payment.dto';
import { BillingService } from './billing.service';
import { UpcomingBillingQueryDto } from './dto/upcoming-billing-query.dto';

@ApiTags('Billing')
@ApiBearerAuth('supabase-jwt')
@UseGuards(SupabaseAuthGuard)
@Controller('billing')
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Get('upcoming')
  @ApiOperation({ summary: 'Get upcoming subscription renewals and ending trials in user timezone' })
  @ApiResponse({ status: 200, description: 'Upcoming renewals returned' })
  getUpcoming(@CurrentUser() user: User, @Query() query: UpcomingBillingQueryDto) {
    return this.billingService.getUpcoming(user, query.days);
  }

  @Get('history')
  @ApiOperation({ summary: 'Get recorded billing payment history' })
  @ApiResponse({ status: 200, description: 'Payment history returned' })
  getHistory(@CurrentUser() user: User, @Query() query: QueryPaymentHistoryDto) {
    return this.billingService.getHistory(user, query);
  }

  @Post(':id/mark-paid')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Manually record a renewal payment (PAID, SKIPPED, or FAILED) and advance billing cycle',
  })
  @ApiResponse({ status: 201, description: 'Payment recorded and next cycle calculated' })
  @ApiResponse({ status: 409, description: 'Duplicate payment record prevented' })
  markPaid(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordPaymentDto,
  ) {
    return this.billingService.markPaid(user, id, dto);
  }
}
