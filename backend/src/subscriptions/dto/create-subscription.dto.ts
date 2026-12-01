import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

import {
  BillingFrequency,
  CustomIntervalUnit,
  SubscriptionStatus,
} from '../../generated/prisma/client';

const ISO_DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export class CustomIntervalDto {
  @ApiProperty({ example: 2, minimum: 1, maximum: 365 })
  @IsInt()
  @Min(1)
  @Max(365)
  every!: number;

  @ApiProperty({ enum: CustomIntervalUnit, example: CustomIntervalUnit.MONTHS })
  @IsEnum(CustomIntervalUnit)
  unit!: CustomIntervalUnit;
}

export class ReminderInputDto {
  @ApiProperty({ example: 3, minimum: 0, maximum: 60 })
  @IsInt()
  @Min(0)
  @Max(60)
  daysBefore!: number;

  @ApiProperty({ example: true })
  @IsBoolean()
  enabled!: boolean;
}

export class CreateSubscriptionDto {
  @ApiProperty({ example: 'Netflix' })
  @IsString()
  @Length(1, 100)
  serviceName!: string;

  @ApiPropertyOptional({ example: 'netflix' })
  @IsOptional()
  @IsString()
  @Length(1, 60)
  catalogId?: string;

  @ApiPropertyOptional({ example: '#E50914' })
  @IsOptional()
  @IsString()
  @Length(4, 16)
  brandColor?: string;

  @ApiProperty({
    description: 'Category UUID or slug (e.g. entertainment, music, ai_tools)',
    example: 'entertainment',
  })
  @IsString()
  @Length(1, 64)
  categoryId!: string;

  @ApiProperty({ example: 649, minimum: 0 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  amount!: number;

  @ApiPropertyOptional({ example: 'INR', default: 'INR' })
  @IsOptional()
  @IsString()
  @Length(3, 5)
  currency = 'INR';

  @ApiProperty({ enum: BillingFrequency, example: BillingFrequency.MONTHLY })
  @IsEnum(BillingFrequency)
  billingFrequency!: BillingFrequency;

  @ApiPropertyOptional({ type: CustomIntervalDto })
  @ValidateIf((o: CreateSubscriptionDto) => o.billingFrequency === BillingFrequency.CUSTOM)
  @ValidateNested()
  @Type(() => CustomIntervalDto)
  customInterval?: CustomIntervalDto;

  @ApiProperty({ example: '2026-12-01' })
  @IsString()
  @Matches(ISO_DATE_ONLY_REGEX, { message: 'startDate must be YYYY-MM-DD' })
  startDate!: string;

  @ApiProperty({ example: '2027-01-01' })
  @IsString()
  @Matches(ISO_DATE_ONLY_REGEX, { message: 'nextPaymentDate must be YYYY-MM-DD' })
  nextPaymentDate!: string;

  @ApiPropertyOptional({ enum: SubscriptionStatus, default: SubscriptionStatus.ACTIVE })
  @IsOptional()
  @IsEnum(SubscriptionStatus)
  status?: SubscriptionStatus;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isTrial = false;

  @ApiPropertyOptional({ example: '2026-12-15' })
  @IsOptional()
  @IsString()
  @Matches(ISO_DATE_ONLY_REGEX, { message: 'trialEndDate must be YYYY-MM-DD' })
  trialEndDate?: string;

  @ApiPropertyOptional({ example: 'HDFC Card ••4821' })
  @IsOptional()
  @IsString()
  @Length(1, 80)
  paymentMethodLabel?: string;

  @ApiPropertyOptional({ example: 'Standard 1080p family plan' })
  @IsOptional()
  @IsString()
  @Length(0, 1000)
  notes?: string;

  @ApiPropertyOptional({ type: [ReminderInputDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => ReminderInputDto)
  reminders?: ReminderInputDto[];
}
