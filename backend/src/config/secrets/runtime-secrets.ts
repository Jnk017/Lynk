import { createRotationAwarePgDriver } from './postgres-auth-retry';
import {
  ApplicationSecretStore,
  createApplicationSecretStore,
} from './application-secret.store';
import { postgresSslOptions } from '../postgres-ssl.config';

export type CredentialSource = 'env' | 'secrets-manager';

export function credentialSource(
  env: NodeJS.ProcessEnv = process.env,
): CredentialSource {
  const source = env.LYNK_CREDENTIAL_SOURCE ?? 'env';

  if (source !== 'env' && source !== 'secrets-manager') {
    throw new Error('Invalid LYNK_CREDENTIAL_SOURCE');
  }

  return source;
}

export class RuntimeSecrets {
  readonly enabled: boolean;

  private readonly host?: string;
  private readonly caFile?: string;

  private readonly store?: Pick<ApplicationSecretStore, 'get'>;

  constructor(
    env: NodeJS.ProcessEnv = process.env,
    store?: Pick<ApplicationSecretStore, 'get'>,
  ) {
    this.enabled = credentialSource(env) === 'secrets-manager';

    if (!this.enabled) return;

    if (
      !env.DB_HOST ||
      !env.DB_HOST.endsWith('.eu-west-1.rds.amazonaws.com') ||
      !env.DB_SSL_CA_FILE ||
      !env.REDIS_HOST ||
      env.DB_SSL_MODE !== 'verify-full'
    ) {
      throw new Error('Invalid AWS runtime configuration');
    }

    if (env.DB_PASSWORD || env.REDIS_PASSWORD || env.PGPASSWORD) {
      throw new Error(
        'Static database or Redis credentials are forbidden in AWS mode',
      );
    }

    if (
      env.DB_SYNCHRONIZE === 'true' ||
      (env.DB_USERNAME && env.DB_USERNAME !== 'lynk_app') ||
      (env.DB_NAME && env.DB_NAME !== 'lynk') ||
      (env.DB_PORT && env.DB_PORT !== '5432')
    ) {
      throw new Error('Invalid AWS database configuration');
    }

    this.host = env.DB_HOST;
    this.caFile = env.DB_SSL_CA_FILE;

    this.store = store ?? createApplicationSecretStore(this.host);
  }

  postgresOptions() {
    const store = this.store;

    if (!this.enabled || !store) return {};

    return {
      driver: createRotationAwarePgDriver(),
      host: this.host,
      port: 5432,
      username: 'lynk_app',
      database: 'lynk',
      password: undefined,
      synchronize: false,
      ssl: postgresSslOptions({
        host: this.host,
        mode: 'verify-full',
        caFile: this.caFile,
        production: true,
      }),
      extra: {
        password: async (): Promise<string> => (await store.get(true)).password,
        connectionTimeoutMillis: 15000,
      },
    };
  }

  async redisPassword(): Promise<string> {
    if (!this.enabled || !this.store) {
      throw new Error('AWS runtime secrets are not enabled');
    }

    return (await this.store.get()).redis_password;
  }
}
