import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, Length, Matches } from 'class-validator';

import { PaymentStatus } from '../../generated/prisma/client';

const ISO_DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export class RecordPaymentDto {
  @ApiPropertyOptional({ enum: PaymentStatus, default: PaymentStatus.PAID })
  @IsOptional()
  @IsEnum(PaymentStatus)
  status?: PaymentStatus = PaymentStatus.PAID;

  @ApiPropertyOptional({
    description: 'YYYY-MM-DD date (defaults to subscription nextPaymentDate)',
    example: '2026-12-03',
  })
  @IsOptional()
  @IsString()
  @Matches(ISO_DATE_ONLY_REGEX, { message: 'paidDate must be YYYY-MM-DD' })
  paidDate?: string;

  @ApiPropertyOptional({ example: 'Paid via HDFC Millennia UPI' })
  @IsOptional()
  @IsString()
  @Length(0, 300)
  notes?: string;
}
