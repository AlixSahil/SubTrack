import { Controller, Get, Header, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiProduces,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { User } from '../generated/prisma/client';
import { ExportService } from './export.service';

@ApiTags('Export')
@ApiBearerAuth('supabase-jwt')
@UseGuards(SupabaseAuthGuard)
@Controller('export')
export class ExportController {
  constructor(private readonly exportService: ExportService) {}

  @Get('subscriptions')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="subtrack-subscriptions.csv"')
  @ApiProduces('text/csv')
  @ApiOperation({ summary: 'Export user subscriptions as CSV' })
  @ApiResponse({ status: 200, description: 'Subscriptions CSV stream returned' })
  exportSubscriptions(@CurrentUser() user: User) {
    return this.exportService.exportSubscriptionsCsv(user.id);
  }

  @Get('payments')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="subtrack-payments.csv"')
  @ApiProduces('text/csv')
  @ApiOperation({ summary: 'Export user payment history as CSV' })
  @ApiResponse({ status: 200, description: 'Payments CSV stream returned' })
  exportPayments(@CurrentUser() user: User) {
    return this.exportService.exportPaymentsCsv(user.id);
  }
}
