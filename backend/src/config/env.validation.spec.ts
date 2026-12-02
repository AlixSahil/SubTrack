import { validateEnv } from './env.validation';

describe('env.validation', () => {
  it('validates development/test configuration and normalizes optional keys', () => {
    const res = validateEnv({
      NODE_ENV: 'test',
      PORT: '4000',
    });
    expect(res.PORT).toBe(4000);
    expect(res.ENABLE_SWAGGER).toBe('false');
    expect(res.GEMINI_MODEL).toBe('gemini-2.5-flash');
  });

  it('requires DATABASE_URL outside test mode', () => {
    expect(() => validateEnv({ NODE_ENV: 'development' })).toThrow('DATABASE_URL');
  });

  it('requires Supabase verification settings in production', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/subtrack',
      }),
    ).toThrow('SUPABASE_JWT_SECRET');

    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/subtrack',
        SUPABASE_URL: 'https://demo.supabase.co',
      }),
    ).not.toThrow();
  });
});
