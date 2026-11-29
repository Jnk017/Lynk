export const ALPHA_MIGRATION_USER = 'lynk_migrator';

export function migrationCredentials(env: NodeJS.ProcessEnv = process.env) {
  const source = env.LYNK_CREDENTIAL_SOURCE ?? 'env';

  if (source !== 'env') {
    throw new Error('Application secret mode is forbidden for migrations');
  }

  if (env.DB_SYNCHRONIZE === 'true') {
    throw new Error('Automatic synchronization is forbidden for migrations');
  }

  const host = env.DB_HOST || 'localhost';

  const aws = host.endsWith('.rds.amazonaws.com');

  const strict = aws || env.NODE_ENV === 'production';

  if (strict) {
    if (
      !env.DB_HOST ||
      !env.DB_USERNAME ||
      !env.DB_NAME ||
      !env.DB_PASSWORD ||
      env.DB_PASSWORD.trim().length < 32 ||
      /change_me|change-me|lynk_secret/i.test(env.DB_PASSWORD) ||
      env.DB_USERNAME === 'lynk_app' ||
      env.DB_SSL_MODE !== 'verify-full' ||
      !env.DB_SSL_CA_FILE
    ) {
      throw new Error('Invalid production migration credentials');
    }
  }

  if (aws) {
    if (
      !host.endsWith('.eu-west-1.rds.amazonaws.com') ||
      env.DB_USERNAME !== ALPHA_MIGRATION_USER ||
      env.DB_NAME !== 'lynk' ||
      (env.DB_PORT && env.DB_PORT !== '5432')
    ) {
      throw new Error('Invalid AWS Alpha migration identity');
    }
  }

  const port = Number(env.DB_PORT || '5432');

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Invalid migration port');
  }

  return {
    host,
    port,
    username: env.DB_USERNAME || 'lynk',
    password: env.DB_PASSWORD || 'lynk_secret',
    database: env.DB_NAME || 'lynk_db',
    strict,
  };
}
