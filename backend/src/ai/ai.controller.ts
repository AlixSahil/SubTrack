import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { User } from '../generated/prisma/client';
import { AiService } from './ai.service';
import { AiChatDto } from './dto/ai-chat.dto';

@ApiTags('AI Assistant')
@ApiBearerAuth('supabase-jwt')
@UseGuards(SupabaseAuthGuard)
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('status')
  @ApiOperation({ summary: 'Check server-side Gemini AI configuration status' })
  @ApiResponse({ status: 200, description: 'AI readiness metadata returned' })
  getStatus() {
    return this.aiService.getStatus();
  }

  @Post('chat')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Ask SubTrack AI Assistant questions grounded in authenticated account data',
  })
  @ApiResponse({ status: 200, description: 'Grounded AI response returned' })
  chat(@CurrentUser() user: User, @Body() dto: AiChatDto) {
    return this.aiService.chat(user, dto);
  }
}
