import { createRequire } from 'node:module';

export type ConnectCallback = (
  error: Error | null | undefined,
  client?: unknown,
  release?: (error?: Error | boolean) => void,
) => void;

type ConnectAttempt = (callback: ConnectCallback) => void;

type Scheduler = (callback: () => void, delay: number) => void;

export interface PgPool {
  connect(): Promise<unknown>;
  connect(callback: ConnectCallback): void;
}

export interface PgDriver {
  Pool: new (...args: unknown[]) => PgPool;
}

const retryDelays = [1000, 2000] as const;

export function isPasswordRejection(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === '28P01'
  );
}

export function connectWithAuthenticationRetry(
  connect: ConnectAttempt,
  done: ConnectCallback,
  schedule: Scheduler = (callback, delay) => {
    setTimeout(callback, delay);
  },
): void {
  let retries = 0;

  const attempt = (): void => {
    connect((error, client, release) => {
      if (error && isPasswordRejection(error) && retries < retryDelays.length) {
        const delay = retryDelays[retries];

        retries += 1;

        schedule(attempt, delay);

        return;
      }

      done(error, client, release);
    });
  };

  attempt();
}

export function createRotationAwarePgDriver(): PgDriver {
  const load = createRequire(__filename);

  const pg = load('pg') as PgDriver;

  class RotationAwarePool extends pg.Pool {
    connect(): Promise<unknown>;
    connect(callback: ConnectCallback): void;

    connect(callback?: ConnectCallback): Promise<unknown> | void {
      const acquire: ConnectAttempt = (done) => {
        super.connect(done);
      };

      if (callback !== undefined) {
        connectWithAuthenticationRetry(acquire, callback);

        return;
      }

      return new Promise<unknown>((resolve, reject) => {
        connectWithAuthenticationRetry(acquire, (error, client) => {
          if (error) {
            reject(error);
            return;
          }

          resolve(client);
        });
      });
    }
  }

  const driver = Object.create(pg) as PgDriver;

  Object.defineProperty(driver, 'Pool', {
    value: RotationAwarePool,
    enumerable: true,
  });

  return driver;
}
