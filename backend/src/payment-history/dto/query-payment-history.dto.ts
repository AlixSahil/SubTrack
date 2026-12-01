import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';

import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { PaymentStatus } from '../../generated/prisma/client';

export class QueryPaymentHistoryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by subscription UUID' })
  @IsOptional()
  @IsUUID()
  subscriptionId?: string;

  @ApiPropertyOptional({ enum: PaymentStatus })
  @IsOptional()
  @IsEnum(PaymentStatus)
  status?: PaymentStatus;
}
