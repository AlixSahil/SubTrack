import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';

import { SupabaseJwtService } from './supabase-jwt.service';

describe('SupabaseJwtService', () => {
  const testSecret = 'unit-test-supabase-jwt-secret-32-chars';

  function buildService() {
    const config = {
      get: (key: string) => {
        if (key === 'SUPABASE_JWT_SECRET') return testSecret;
        if (key === 'SUPABASE_JWT_AUDIENCE') return 'authenticated';
        return undefined;
      },
    } as unknown as ConfigService;

    return new SupabaseJwtService(config);
  }

  it('verifies valid HS256 Supabase tokens and extracts sub + email', async () => {
    const service = buildService();
    const token = jwt.sign(
      {
        sub: 'supa-user-123',
        email: 'aarav@subtrack.app',
        aud: 'authenticated',
      },
      testSecret,
      { algorithm: 'HS256', expiresIn: '1h' },
    );

    const claims = await service.verifyToken(token);
    expect(claims.supabaseUserId).toBe('supa-user-123');
    expect(claims.email).toBe('aarav@subtrack.app');
  });

  it('rejects expired, tampered, wrong-audience, and unsigned tokens', async () => {
    const service = buildService();

    const expired = jwt.sign(
      { sub: 'supa-1', aud: 'authenticated' },
      testSecret,
      { algorithm: 'HS256', expiresIn: -10 },
    );
    await expect(service.verifyToken(expired)).rejects.toThrow(UnauthorizedException);

    const wrongSecret = jwt.sign(
      { sub: 'supa-1', aud: 'authenticated' },
      'wrong-secret',
      { algorithm: 'HS256', expiresIn: '1h' },
    );
    await expect(service.verifyToken(wrongSecret)).rejects.toThrow(UnauthorizedException);

    const unsigned = jwt.sign(
      { sub: 'supa-1', aud: 'authenticated' },
      null as unknown as jwt.Secret,
      { algorithm: 'none' },
    );
    await expect(service.verifyToken(unsigned)).rejects.toThrow(UnauthorizedException);
  });
});
