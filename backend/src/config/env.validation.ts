export function validateEnv(config: Record<string, unknown>): Record<string, unknown> {
  const nodeEnv = String(config.NODE_ENV ?? 'development');
  if (nodeEnv !== 'test' && !config.DATABASE_URL) {
    throw new Error('Missing required environment variable: DATABASE_URL');
  }
  return {
    NODE_ENV: nodeEnv,
    PORT: Number(config.PORT ?? 3000),
    API_PREFIX: String(config.API_PREFIX ?? 'api/v1'),
    CORS_ORIGINS: String(config.CORS_ORIGINS ?? 'http://localhost:8081'),
    THROTTLE_TTL_MS: Number(config.THROTTLE_TTL_MS ?? 60_000),
    THROTTLE_LIMIT: Number(config.THROTTLE_LIMIT ?? 120),
    ...config,
  };
}
