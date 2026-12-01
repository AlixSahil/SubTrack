import {
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { User } from '../generated/prisma/client';
import { QueryPaymentHistoryDto } from './dto/query-payment-history.dto';
import { PaymentHistoryService } from './payment-history.service';

@ApiTags('Payment History')
@ApiBearerAuth('supabase-jwt')
@UseGuards(SupabaseAuthGuard)
@Controller('payment-history')
export class PaymentHistoryController {
  constructor(private readonly paymentHistoryService: PaymentHistoryService) {}

  @Get()
  @ApiOperation({ summary: 'List payment history records owned by authenticated user' })
  @ApiResponse({ status: 200, description: 'Paginated payment history returned' })
  findAll(@CurrentUser() user: User, @Query() query: QueryPaymentHistoryDto) {
    return this.paymentHistoryService.findAll(user.id, query);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a specific payment history record owned by user' })
  @ApiResponse({ status: 200, description: 'Payment record deleted' })
  @ApiResponse({ status: 404, description: 'Payment record not found' })
  remove(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.paymentHistoryService.remove(user.id, id);
  }
}
