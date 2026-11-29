import {
  GetSecretValueCommand,
  SecretsManagerClient,
} from '@aws-sdk/client-secrets-manager';

export interface ApplicationSecret {
  readonly engine: 'postgres';
  readonly host: string;
  readonly port: number;
  readonly dbname: string;
  readonly username: string;
  readonly password: string;
  readonly redis_password: string;
  readonly sslmode: 'verify-full';
}

export interface SecretResponse {
  SecretString?: string;
  VersionStages?: string[];
}

export type SecretReader = () => Promise<SecretResponse>;

export function validateApplicationSecret(
  input: unknown,
  expectedHost: string,
): ApplicationSecret {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Invalid application secret schema');
  }

  const value = input as Record<string, unknown>;

  if (
    !expectedHost ||
    value.engine !== 'postgres' ||
    value.host !== expectedHost ||
    value.port !== 5432 ||
    value.dbname !== 'lynk' ||
    value.username !== 'lynk_app' ||
    value.sslmode !== 'verify-full' ||
    typeof value.password !== 'string' ||
    value.password.trim().length === 0 ||
    typeof value.redis_password !== 'string' ||
    value.redis_password.trim().length === 0
  ) {
    throw new Error('Invalid application secret configuration');
  }

  return Object.freeze({
    engine: 'postgres',
    host: expectedHost,
    port: 5432,
    dbname: 'lynk',
    username: 'lynk_app',
    password: value.password,
    redis_password: value.redis_password,
    sslmode: 'verify-full',
  });
}

export class ApplicationSecretStore {
  private cached?: ApplicationSecret;
  private expiresAt = 0;
  private inFlight?: Promise<ApplicationSecret>;

  constructor(
    private readonly read: SecretReader,
    private readonly expectedHost: string,
    private readonly ttlMs = 30_000,
    private readonly now: () => number = Date.now,
  ) {
    if (!expectedHost || !Number.isFinite(ttlMs) || ttlMs < 0) {
      throw new Error('Invalid secret store configuration');
    }
  }

  async get(forceRefresh = false): Promise<ApplicationSecret> {
    if (this.inFlight !== undefined) return this.inFlight;

    if (!forceRefresh && this.cached && this.now() < this.expiresAt) {
      return this.cached;
    }

    this.cached = undefined;
    this.expiresAt = 0;

    this.inFlight = this.load();

    try {
      return await this.inFlight;
    } finally {
      this.inFlight = undefined;
    }
  }

  private async load(): Promise<ApplicationSecret> {
    try {
      const response = await this.read();

      if (
        typeof response.SecretString !== 'string' ||
        !response.VersionStages?.includes('AWSCURRENT')
      ) {
        throw new Error('Invalid current secret response');
      }

      const parsed: unknown = JSON.parse(response.SecretString);

      const secret = validateApplicationSecret(parsed, this.expectedHost);

      this.cached = secret;
      this.expiresAt = this.now() + this.ttlMs;

      return secret;
    } catch {
      this.cached = undefined;
      this.expiresAt = 0;

      throw new Error('Application secret retrieval failed');
    }
  }
}

export function createApplicationSecretStore(
  expectedHost: string,
): ApplicationSecretStore {
  const client = new SecretsManagerClient({
    region: 'eu-west-1',
    maxAttempts: 2,
  });

  const read: SecretReader = async () =>
    client.send(
      new GetSecretValueCommand({
        SecretId: 'lynk/alpha/application',
        VersionStage: 'AWSCURRENT',
      }),
      {
        abortSignal: AbortSignal.timeout(10_000),
      },
    );

  return new ApplicationSecretStore(read, expectedHost);
}
