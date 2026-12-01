import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';

import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { SubscriptionStatus } from '../../generated/prisma/client';

export enum SubscriptionSortField {
  NEXT_PAYMENT = 'nextPaymentDate',
  AMOUNT = 'amount',
  SERVICE_NAME = 'serviceName',
}

export class QuerySubscriptionsDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: SubscriptionStatus })
  @IsOptional()
  @IsEnum(SubscriptionStatus)
  status?: SubscriptionStatus;

  @ApiPropertyOptional({ description: 'Category UUID or slug' })
  @IsOptional()
  @IsString()
  categoryId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  isTrial?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: SubscriptionSortField, default: SubscriptionSortField.NEXT_PAYMENT })
  @IsOptional()
  @IsEnum(SubscriptionSortField)
  sortBy: SubscriptionSortField = SubscriptionSortField.NEXT_PAYMENT;
}
