export function validateEnv(config: Record<string, unknown>): Record<string, unknown> {
  const nodeEnv = String(config.NODE_ENV ?? 'development');
  if (nodeEnv !== 'test' && !config.DATABASE_URL) {
    throw new Error('Missing required environment variable: DATABASE_URL');
  }
  if (
    nodeEnv === 'production' &&
    !config.SUPABASE_JWT_SECRET &&
    (!config.SUPABASE_URL || String(config.SUPABASE_URL).includes('your-project-ref.supabase.co'))
  ) {
    throw new Error(
      'Production environment requires either SUPABASE_JWT_SECRET or a valid SUPABASE_URL for JWT verification.',
    );
  }
  return {
    ...config,
    NODE_ENV: nodeEnv,
    PORT: Number(config.PORT ?? 3000),
    API_PREFIX: String(config.API_PREFIX ?? 'api/v1'),
    ENABLE_SWAGGER: String(config.ENABLE_SWAGGER ?? 'false'),
    CORS_ORIGINS: String(config.CORS_ORIGINS ?? 'http://localhost:8081'),
    REDIS_HOST: String(config.REDIS_HOST ?? 'localhost'),
    REDIS_PORT: Number(config.REDIS_PORT ?? 6379),
    REDIS_PASSWORD: config.REDIS_PASSWORD ? String(config.REDIS_PASSWORD) : '',
    EXPO_ACCESS_TOKEN: config.EXPO_ACCESS_TOKEN ? String(config.EXPO_ACCESS_TOKEN) : '',
    GEMINI_API_KEY: config.GEMINI_API_KEY ? String(config.GEMINI_API_KEY) : '',
    GEMINI_MODEL: config.GEMINI_MODEL ? String(config.GEMINI_MODEL) : 'gemini-2.5-flash',
    THROTTLE_TTL_MS: Number(config.THROTTLE_TTL_MS ?? 60_000),
    THROTTLE_LIMIT: Number(config.THROTTLE_LIMIT ?? 120),
  };
}
