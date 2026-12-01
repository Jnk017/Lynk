import { releasePolicy, requireReleaseFeature } from './release-policy';
import { validateProductionEnv } from './env.validation';
import { ReleaseCapabilitiesController } from './release-capabilities.controller';

describe('Lynk release policy', () => {
  const original = process.env;
  const alphaEnv = {
    NODE_ENV: 'production',
    LYNK_RELEASE_STAGE: 'alpha',
    LYNK_CREDENTIAL_SOURCE: 'secrets-manager',
    JWT_ACCESS_SECRET: 'a'.repeat(64),
    JWT_REFRESH_SECRET: 'b'.repeat(64),
    ALLOWED_ORIGINS: 'https://alpha.example.com',
  };

  beforeEach(() => {
    process.env = {};
  });

  afterEach(() => {
    process.env = original;
  });

  it('preserves the existing default release', () => {
    expect(releasePolicy().stage).toBe('production');
  });

  it('disables all external integrations in Alpha', () => {
    expect(releasePolicy({ LYNK_RELEASE_STAGE: 'alpha' })).toEqual({
      stage: 'alpha',
      realPayments: false,
      pawapay: false,
      binancePay: false,
      piNetwork: false,
      openai: false,
    });
  });

  it('rejects unknown stages', () => {
    expect(() => releasePolicy({ LYNK_RELEASE_STAGE: 'unknown' })).toThrow();
  });

  it.each([
    'FEATURE_REAL_PAYMENTS_ENABLED',
    'FEATURE_PAWAPAY_ENABLED',
    'FEATURE_BINANCE_PAY_ENABLED',
    'FEATURE_PI_NETWORK_ENABLED',
    'FEATURE_OPENAI_ENABLED',
  ])('rejects accidental Alpha activation of %s', (flag) => {
    expect(() =>
      releasePolicy({ LYNK_RELEASE_STAGE: 'alpha', [flag]: 'true' }),
    ).toThrow();
  });

  it('rejects malformed flags', () => {
    expect(() =>
      releasePolicy({
        LYNK_RELEASE_STAGE: 'alpha',
        FEATURE_OPENAI_ENABLED: 'yes',
      }),
    ).toThrow();
  });

  it('rejects inconsistent production flags', () => {
    expect(() =>
      releasePolicy({ FEATURE_REAL_PAYMENTS_ENABLED: 'false' }),
    ).toThrow();
  });

  it('rejects disabled operations', () => {
    process.env.LYNK_RELEASE_STAGE = 'alpha';
    expect(() => requireReleaseFeature('realPayments')).toThrow();
  });

  it('validates Alpha production environment without provider keys', () => {
    process.env = { ...alphaEnv };
    expect(() => validateProductionEnv()).not.toThrow();
  });

  it('requires JWT credentials in Alpha', () => {
    process.env = { ...alphaEnv, JWT_ACCESS_SECRET: '' };
    expect(() => validateProductionEnv()).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('rejects database synchronization in Alpha', () => {
    process.env = { ...alphaEnv, DB_SYNCHRONIZE: 'true' };
    expect(() => validateProductionEnv()).toThrow(/DB_SYNCHRONIZE/);
  });

  it('requires provider credentials in production', () => {
    process.env = { ...alphaEnv, LYNK_RELEASE_STAGE: 'production' };
    expect(() => validateProductionEnv()).toThrow(/PI_API_KEY/);
  });

  it('exposes disabled capabilities without secrets', () => {
    process.env = { ...alphaEnv };
    const result = new ReleaseCapabilitiesController().getCapabilities();
    expect(result.releaseStage).toBe('alpha');
    expect(Object.values(result.features).every((value) => !value)).toBe(true);
    expect(result.moderationMode).toBe('manual');
  });
});
