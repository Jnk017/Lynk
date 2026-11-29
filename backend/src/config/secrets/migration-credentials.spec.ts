import {
  ALPHA_MIGRATION_USER,
  migrationCredentials,
} from './migration-credentials';

describe('Migration credentials', () => {
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: 'production',
    LYNK_CREDENTIAL_SOURCE: 'env',
    DB_HOST: 'lynk-test.eu-west-1.rds.amazonaws.com',
    DB_PORT: '5432',
    DB_USERNAME: ALPHA_MIGRATION_USER,
    DB_PASSWORD: 'a'.repeat(64),
    DB_NAME: 'lynk',
    DB_SSL_MODE: 'verify-full',
    DB_SSL_CA_FILE: '/test/ca.pem',
    DB_SYNCHRONIZE: 'false',
  };

  it('preserves local development defaults', () => {
    expect(migrationCredentials({})).toMatchObject({
      host: 'localhost',
      username: 'lynk',
      database: 'lynk_db',
      strict: false,
    });
  });

  it('accepts the dedicated AWS migration account', () => {
    expect(migrationCredentials(env)).toMatchObject({
      username: ALPHA_MIGRATION_USER,
      database: 'lynk',
      port: 5432,
      strict: true,
    });
  });

  it.each([
    { LYNK_CREDENTIAL_SOURCE: 'secrets-manager' },
    { LYNK_CREDENTIAL_SOURCE: 'unknown' },
    { DB_USERNAME: 'lynk_app' },
    { DB_USERNAME: 'administrator' },
    { DB_USERNAME: '' },
    { DB_PASSWORD: '' },
    { DB_PASSWORD: 'short' },
    { DB_PASSWORD: 'lynk_secret'.repeat(5) },
    { DB_NAME: '' },
    { DB_NAME: 'other_database' },
    { DB_HOST: '' },
    { DB_SSL_MODE: 'disable' },
    { DB_SSL_CA_FILE: '' },
    { DB_SYNCHRONIZE: 'true' },
    { DB_PORT: '3306' },
    { DB_PORT: 'invalid' },
  ])('rejects insecure configuration %j', (override) => {
    expect(() =>
      migrationCredentials({
        ...env,
        ...override,
      }),
    ).toThrow();
  });

  it('enforces migration identity on RDS outside production mode', () => {
    expect(() =>
      migrationCredentials({
        ...env,
        NODE_ENV: 'development',
        DB_USERNAME: 'lynk_app',
      }),
    ).toThrow();
  });

  it('rejects automatic synchronization locally', () => {
    expect(() =>
      migrationCredentials({
        DB_SYNCHRONIZE: 'true',
      }),
    ).toThrow();
  });

  it('rejects invalid local ports', () => {
    expect(() =>
      migrationCredentials({
        DB_PORT: '65536',
      }),
    ).toThrow();
  });
});
