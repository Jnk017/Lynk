import {
  ApplicationSecretStore,
  SecretReader,
  SecretResponse,
  validateApplicationSecret,
} from './application-secret.store';

describe('ApplicationSecretStore', () => {
  const host = 'lynk-test.eu-west-1.rds.amazonaws.com';

  const valid = {
    engine: 'postgres',
    host,
    port: 5432,
    dbname: 'lynk',
    username: 'lynk_app',
    password: 'test-database-password',
    redis_password: 'test-redis-password',
    sslmode: 'verify-full',
  };

  const response = (
    overrides: Record<string, unknown> = {},
  ): SecretResponse => ({
    SecretString: JSON.stringify({ ...valid, ...overrides }),
    VersionStages: ['AWSCURRENT'],
  });

  let read: jest.Mock<ReturnType<SecretReader>, Parameters<SecretReader>>;

  let store: ApplicationSecretStore;
  let now: number;

  beforeEach(() => {
    now = 1000;
    read = jest
      .fn<ReturnType<SecretReader>, Parameters<SecretReader>>()
      .mockResolvedValue(response());
    store = new ApplicationSecretStore(read, host, 30000, () => now);
  });

  it('loads validated current credentials', async () => {
    const secret = await store.get();

    expect(secret).toEqual(valid);
    expect(Object.isFrozen(secret)).toBe(true);
  });

  it('reuses credentials within the TTL', async () => {
    await store.get();
    await store.get();

    expect(read).toHaveBeenCalledTimes(1);
  });

  it('refreshes expired credentials', async () => {
    await store.get();

    now += 30001;

    read.mockResolvedValue(response({ password: 'rotated-password' }));

    const secret = await store.get();

    expect(secret.password).toBe('rotated-password');
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('supports forced refresh', async () => {
    await store.get();
    await store.get(true);

    expect(read).toHaveBeenCalledTimes(2);
  });

  it('deduplicates concurrent retrieval', async () => {
    await Promise.all([store.get(), store.get(), store.get()]);

    expect(read).toHaveBeenCalledTimes(1);
  });

  it.each([
    { engine: 'mysql' },
    { host: 'unexpected.example.com' },
    { port: 3306 },
    { username: 'administrator' },
    { username: 'lynk_migration' },
    { dbname: 'other_database' },
    { sslmode: 'disable' },
    { password: '' },
    { password: 123 },
    { redis_password: '' },
  ])('rejects invalid secret configuration %j', (overrides) => {
    expect(() =>
      validateApplicationSecret({ ...valid, ...overrides }, host),
    ).toThrow('Invalid application secret configuration');
  });

  it('rejects malformed JSON', async () => {
    read.mockResolvedValue({
      SecretString: 'invalid-json',
      VersionStages: ['AWSCURRENT'],
    });

    await expect(store.get()).rejects.toThrow(
      'Application secret retrieval failed',
    );
  });

  it('rejects non-current secret versions', async () => {
    read.mockResolvedValue({
      ...response(),
      VersionStages: ['AWSPENDING'],
    });

    await expect(store.get()).rejects.toThrow(
      'Application secret retrieval failed',
    );
  });

  it('does not disclose SDK error details', async () => {
    read.mockRejectedValue(new Error('sensitive-internal-value'));

    await expect(store.get()).rejects.toThrow(
      /^Application secret retrieval failed$/,
    );
  });

  it('does not reuse stale credentials after failure', async () => {
    await store.get();

    now += 30001;

    read.mockRejectedValue(new Error('Unavailable'));

    await expect(store.get()).rejects.toThrow();

    read.mockResolvedValue(response({ password: 'new-password' }));

    const secret = await store.get();

    expect(secret.password).toBe('new-password');
    expect(read).toHaveBeenCalledTimes(3);
  });

  it('preserves the Redis password during refresh', async () => {
    await store.get();

    read.mockResolvedValue(response({ password: 'new-database-password' }));

    const secret = await store.get(true);

    expect(secret.redis_password).toBe(valid.redis_password);
  });
});
