import {
  ConnectCallback,
  connectWithAuthenticationRetry,
  createRotationAwarePgDriver,
  isPasswordRejection,
} from './postgres-auth-retry';

describe('PostgreSQL authentication recovery', () => {
  const passwordError = Object.assign(new Error('Authentication rejected'), {
    code: '28P01',
  });

  const client = Object.freeze({
    id: 'test-client',
  });

  const release = jest.fn<void, []>();

  let delays: number[];

  const schedule = (callback: () => void, delay: number): void => {
    delays.push(delay);
    callback();
  };

  beforeEach(() => {
    delays = [];
    jest.clearAllMocks();
  });

  it('accepts a successful connection without retry', () => {
    const connect = jest.fn((done: ConnectCallback) => {
      done(null, client, release);
    });

    const done = jest.fn<void, Parameters<ConnectCallback>>();

    connectWithAuthenticationRetry(connect, done, schedule);

    expect(connect).toHaveBeenCalledTimes(1);
    expect(done).toHaveBeenCalledTimes(1);
    expect(done).toHaveBeenCalledWith(null, client, release);
    expect(delays).toEqual([]);
  });

  it('recovers after one password rejection', () => {
    let attempts = 0;

    const connect = jest.fn((done: ConnectCallback) => {
      attempts += 1;

      if (attempts === 1) {
        done(passwordError);
        return;
      }

      done(null, client, release);
    });

    const done = jest.fn<void, Parameters<ConnectCallback>>();

    connectWithAuthenticationRetry(connect, done, schedule);

    expect(connect).toHaveBeenCalledTimes(2);
    expect(delays).toEqual([1000]);
    expect(done).toHaveBeenCalledTimes(1);
    expect(done).toHaveBeenCalledWith(null, client, release);
  });

  it('recovers on the third attempt', () => {
    let attempts = 0;

    const connect = jest.fn((done: ConnectCallback) => {
      attempts += 1;

      if (attempts < 3) {
        done(passwordError);
        return;
      }

      done(null, client, release);
    });

    const done = jest.fn<void, Parameters<ConnectCallback>>();

    connectWithAuthenticationRetry(connect, done, schedule);

    expect(connect).toHaveBeenCalledTimes(3);
    expect(delays).toEqual([1000, 2000]);
    expect(done).toHaveBeenCalledTimes(1);
    expect(done).toHaveBeenCalledWith(null, client, release);
  });

  it('stops after three authentication attempts', () => {
    const connect = jest.fn((done: ConnectCallback) => {
      done(passwordError);
    });

    const done = jest.fn<void, Parameters<ConnectCallback>>();

    connectWithAuthenticationRetry(connect, done, schedule);

    expect(connect).toHaveBeenCalledTimes(3);
    expect(delays).toEqual([1000, 2000]);
    expect(done).toHaveBeenCalledTimes(1);
    expect(done).toHaveBeenCalledWith(passwordError, undefined, undefined);
  });

  it.each([
    'ECONNREFUSED',
    'ETIMEDOUT',
    'ENOTFOUND',
    'CERT_HAS_EXPIRED',
    'ERR_TLS_CERT_ALTNAME_INVALID',
    '28000',
    '08006',
    '42501',
    '40001',
    '57P03',
  ])('does not retry unrelated error %s', (code) => {
    const error = Object.assign(new Error('Connection failed'), { code });

    const connect = jest.fn((done: ConnectCallback) => {
      done(error);
    });

    const done = jest.fn<void, Parameters<ConnectCallback>>();

    connectWithAuthenticationRetry(connect, done, schedule);

    expect(connect).toHaveBeenCalledTimes(1);
    expect(delays).toEqual([]);
    expect(done).toHaveBeenCalledTimes(1);
    expect(done).toHaveBeenCalledWith(error, undefined, undefined);
  });

  it('does not retry unstructured secret service errors', () => {
    const error = new Error('Application secret retrieval failed');

    const connect = jest.fn((done: ConnectCallback) => {
      done(error);
    });

    const done = jest.fn<void, Parameters<ConnectCallback>>();

    connectWithAuthenticationRetry(connect, done, schedule);

    expect(connect).toHaveBeenCalledTimes(1);
    expect(delays).toEqual([]);
  });

  it('rejects ambiguous authentication errors', () => {
    expect(isPasswordRejection(null)).toBe(false);
    expect(isPasswordRejection(undefined)).toBe(false);
    expect(isPasswordRejection('28P01')).toBe(false);

    expect(
      isPasswordRejection(new Error('password authentication failed')),
    ).toBe(false);

    expect(isPasswordRejection(passwordError)).toBe(true);
  });

  it('provides a compatible PostgreSQL pool constructor', () => {
    const driver = createRotationAwarePgDriver();

    expect(typeof driver.Pool).toBe('function');
  });
});
