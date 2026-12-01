import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import jwksRsa, { JwksClient } from 'jwks-rsa';

export interface VerifiedSupabaseClaims {
  supabaseUserId: string;
  email: string;
  fullName?: string;
}

interface SupabaseJwtPayload extends jwt.JwtPayload {
  email?: string;
  user_metadata?: {
    full_name?: string;
    name?: string;
  };
}

@Injectable()
export class SupabaseJwtService {
  private readonly jwksClient: JwksClient | null;
  private readonly jwtSecret: string | undefined;
  private readonly issuer: string | undefined;
  private readonly audience: string;

  constructor(private readonly configService: ConfigService) {
    const supabaseUrl = this.configService.get<string>('SUPABASE_URL')?.replace(/\/+$/, '');
    const isPlaceholder = !supabaseUrl || supabaseUrl.includes('your-project-ref.supabase.co');

    this.jwksClient = !isPlaceholder
      ? jwksRsa({
          jwksUri: `${supabaseUrl}/auth/v1/.well-known/jwks.json`,
          cache: true,
          cacheMaxEntries: 5,
          cacheMaxAge: 600_000,
          rateLimit: true,
          jwksRequestsPerMinute: 10,
        })
      : null;

    const rawSecret = this.configService.get<string>('SUPABASE_JWT_SECRET');
    this.jwtSecret =
      rawSecret && rawSecret !== 'your-supabase-jwt-secret' ? rawSecret : undefined;
    this.issuer = !isPlaceholder ? `${supabaseUrl}/auth/v1` : undefined;
    this.audience = this.configService.get<string>('SUPABASE_JWT_AUDIENCE') ?? 'authenticated';
  }

  async verifyToken(token: string): Promise<VerifiedSupabaseClaims> {
    if (!token || token.length > 8192) {
      throw new UnauthorizedException('Invalid authorization token.');
    }

    const decoded = jwt.decode(token, { complete: true });
    if (!decoded || typeof decoded === 'string') {
      throw new UnauthorizedException('Malformed JWT token.');
    }

    const { alg, kid } = decoded.header;
    let payload: SupabaseJwtPayload;

    try {
      if (alg === 'HS256') {
        if (!this.jwtSecret) {
          throw new UnauthorizedException('JWT verification secret is not configured.');
        }
        payload = jwt.verify(token, this.jwtSecret, {
          algorithms: ['HS256'],
          audience: this.audience,
          ...(this.issuer ? { issuer: this.issuer } : {}),
        }) as SupabaseJwtPayload;
      } else if (alg === 'RS256' || alg === 'ES256') {
        if (!this.jwksClient || !kid) {
          throw new UnauthorizedException('JWKS verification is not available.');
        }
        const signingKey = await this.jwksClient.getSigningKey(kid);
        const publicKey = signingKey.getPublicKey();
        payload = jwt.verify(token, publicKey, {
          algorithms: [alg],
          audience: this.audience,
          ...(this.issuer ? { issuer: this.issuer } : {}),
        }) as SupabaseJwtPayload;
      } else {
        throw new UnauthorizedException('Unsupported JWT signing algorithm.');
      }
    } catch (err) {
      if (err instanceof UnauthorizedException) {
        throw err;
      }
      throw new UnauthorizedException('Invalid or expired session token.');
    }

    if (!payload.sub || typeof payload.sub !== 'string') {
      throw new UnauthorizedException('Token missing subject claim.');
    }

    return {
      supabaseUserId: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : '',
      fullName: payload.user_metadata?.full_name ?? payload.user_metadata?.name,
    };
  }
}
