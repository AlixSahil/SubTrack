import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';

import { User } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseJwtService } from './supabase-jwt.service';

@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: SupabaseJwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { user?: User }>();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing Bearer authorization header.');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const claims = await this.jwtService.verifyToken(token);

    const existing = await this.prisma.user.findUnique({
      where: { supabaseUserId: claims.supabaseUserId },
    });

    if (existing) {
      request.user = existing;
      return true;
    }

    const fallbackName =
      claims.fullName ??
      (claims.email ? claims.email.split('@')[0] : 'SubTrack User');

    const created = await this.prisma.user.upsert({
      where: { supabaseUserId: claims.supabaseUserId },
      update: {},
      create: {
        supabaseUserId: claims.supabaseUserId,
        email: claims.email || `${claims.supabaseUserId}@users.subtrack.local`,
        name: fallbackName,
      },
    });

    request.user = created;
    return true;
  }
}
