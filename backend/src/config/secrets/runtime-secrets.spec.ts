import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { ApplicationSecret } from './application-secret.store';

import { credentialSource, RuntimeSecrets } from './runtime-secrets';

describe('RuntimeSecrets', () => {
  let directory: string;
  let env: NodeJS.ProcessEnv;

  const host = 'lynk-test.eu-west-1.rds.amazonaws.com';

  const secret: ApplicationSecret = {
    engine: 'postgres',
    host,
    port: 5432,
    dbname: 'lynk',
    username: 'lynk_app',
    password: 'test-database-password',
    redis_password: 'test-redis-password',
    sslmode: 'verify-full',
  };

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'lynk-runtime-'));

    const caFile = join(directory, 'ca.pem');

    writeFileSync(
      caFile,
      '-----BEGIN CERTIFICATE-----\nTEST\n-----END CERTIFICATE-----',
    );

    env = {
      LYNK_CREDENTIAL_SOURCE: 'secrets-manager',
      DB_HOST: host,
      DB_SSL_MODE: 'verify-full',
      DB_SSL_CA_FILE: caFile,
      REDIS_HOST: 'redis',
    };
  });

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  it('preserves the existing local environment mode', () => {
    expect(credentialSource({})).toBe('env');
    expect(new RuntimeSecrets({}).enabled).toBe(false);
    expect(new RuntimeSecrets({}).postgresOptions()).toEqual({});
  });

  it('rejects an unknown credential source', () => {
    expect(() =>
      credentialSource({
        LYNK_CREDENTIAL_SOURCE: 'unknown',
      }),
    ).toThrow();
  });

  it.each([
    { DB_HOST: '' },
    { DB_HOST: 'unexpected.example.com' },
    { DB_SSL_MODE: 'disable' },
    { DB_SSL_CA_FILE: '' },
    { REDIS_HOST: '' },
    { DB_PASSWORD: 'static-password' },
    { REDIS_PASSWORD: 'static-password' },
    { PGPASSWORD: 'static-password' },
    { DB_SYNCHRONIZE: 'true' },
    { DB_USERNAME: 'administrator' },
    { DB_NAME: 'another-db' },
    { DB_PORT: '3306' },
  ])('rejects insecure AWS configuration %j', (override) => {
    expect(() => new RuntimeSecrets({ ...env, ...override })).toThrow();
  });

  it('provides verified TLS and dynamic PostgreSQL credentials', async () => {
    const get = jest
      .fn<Promise<ApplicationSecret>, [boolean?]>()
      .mockResolvedValue(secret);

    const runtime = new RuntimeSecrets(env, { get });
    const options = runtime.postgresOptions();

    expect(options.host).toBe(host);
    expect(options.username).toBe('lynk_app');
    expect(options.database).toBe('lynk');
    expect(options.synchronize).toBe(false);
    expect(options.password).toBeUndefined();

    expect(options.ssl).toMatchObject({
      rejectUnauthorized: true,
      servername: host,
    });

    const password = options.extra?.password;

    if (!password) {
      throw new Error('Missing dynamic password callback');
    }

    expect(await password()).toBe(secret.password);
    expect(get).toHaveBeenLastCalledWith(true);

    get.mockResolvedValue({
      ...secret,
      password: 'rotated-password',
    });

    expect(await password()).toBe('rotated-password');
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('loads the Redis password from the application secret', async () => {
    const get = jest
      .fn<Promise<ApplicationSecret>, [boolean?]>()
      .mockResolvedValue(secret);

    const runtime = new RuntimeSecrets(env, { get });

    expect(await runtime.redisPassword()).toBe(secret.redis_password);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('fails closed when Secrets Manager is unavailable', async () => {
    const get = jest
      .fn<Promise<ApplicationSecret>, [boolean?]>()
      .mockRejectedValue(new Error('Unavailable'));

    const runtime = new RuntimeSecrets(env, { get });

    await expect(runtime.redisPassword()).rejects.toThrow();

    const password = runtime.postgresOptions().extra?.password;

    if (!password) {
      throw new Error('Missing dynamic password callback');
    }

    await expect(password()).rejects.toThrow();
  });
});
