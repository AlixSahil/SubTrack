import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { User } from '../generated/prisma/client';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { QuerySubscriptionsDto } from './dto/query-subscriptions.dto';
import { UpdateSubscriptionDto } from './dto/update-subscription.dto';
import { SubscriptionsService } from './subscriptions.service';

@ApiTags('Subscriptions')
@ApiBearerAuth('supabase-jwt')
@UseGuards(SupabaseAuthGuard)
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  @Get()
  @ApiOperation({ summary: 'List authenticated user subscriptions with filtering and pagination' })
  @ApiResponse({ status: 200, description: 'Paginated subscription list returned' })
  findAll(@CurrentUser() user: User, @Query() query: QuerySubscriptionsDto) {
    return this.subscriptionsService.findAll(user, query);
  }

  @Post()
  @ApiOperation({ summary: 'Create a subscription or free trial for the authenticated user' })
  @ApiResponse({ status: 201, description: 'Subscription created' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 403, description: 'Free plan active subscription limit reached' })
  create(@CurrentUser() user: User, @Body() dto: CreateSubscriptionDto) {
    return this.subscriptionsService.create(user, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single subscription owned by the authenticated user' })
  @ApiResponse({ status: 200, description: 'Subscription returned' })
  @ApiResponse({ status: 404, description: 'Subscription not found' })
  findOne(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.subscriptionsService.findOne(user, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a subscription owned by the authenticated user' })
  @ApiResponse({ status: 200, description: 'Subscription updated' })
  @ApiResponse({ status: 404, description: 'Subscription not found' })
  update(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSubscriptionDto,
  ) {
    return this.subscriptionsService.update(user, id, dto);
  }

  @Post(':id/convert-trial')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Explicitly convert a free trial to an active paid subscription' })
  @ApiResponse({ status: 200, description: 'Trial converted to active subscription' })
  convertTrial(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.subscriptionsService.convertTrialToPaid(user, id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a subscription owned by the authenticated user' })
  @ApiResponse({ status: 200, description: 'Subscription deleted' })
  @ApiResponse({ status: 404, description: 'Subscription not found' })
  remove(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.subscriptionsService.remove(user, id);
  }
}
