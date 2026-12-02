import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class UpsertBudgetDto {
  @ApiProperty({ example: 5000, minimum: 0 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(10_000_000)
  monthlyLimit!: number;

  @ApiPropertyOptional({ example: 'INR', minLength: 3, maxLength: 5 })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(5)
  currency?: string;

  @ApiPropertyOptional({ example: 70, minimum: 10, maximum: 99 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(10)
  @Max(99)
  warningThresholdPct?: number;

  @ApiPropertyOptional({ example: 90, minimum: 20, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(20)
  @Max(100)
  criticalThresholdPct?: number;
}
