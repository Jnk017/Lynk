import { ServiceUnavailableException } from '@nestjs/common';

const flagNames = {
  realPayments: 'FEATURE_REAL_PAYMENTS_ENABLED',
  pawapay: 'FEATURE_PAWAPAY_ENABLED',
  binancePay: 'FEATURE_BINANCE_PAY_ENABLED',
  piNetwork: 'FEATURE_PI_NETWORK_ENABLED',
  openai: 'FEATURE_OPENAI_ENABLED',
} as const;

export type ReleaseFeature = keyof typeof flagNames;

export function releasePolicy(env: NodeJS.ProcessEnv = process.env) {
  const stage = env.LYNK_RELEASE_STAGE ?? 'production';
  if (stage !== 'alpha' && stage !== 'production') {
    throw new Error('Invalid LYNK_RELEASE_STAGE');
  }

  const enabled = stage === 'production';
  for (const name of Object.values(flagNames)) {
    const value = env[name];
    if (value === undefined) continue;
    if (value !== 'true' && value !== 'false') {
      throw new Error(`Invalid feature flag: ${name}`);
    }
    if ((value === 'true') !== enabled) {
      throw new Error(`Feature flag conflicts with release stage: ${name}`);
    }
  }

  return {
    stage,
    realPayments: enabled,
    pawapay: enabled,
    binancePay: enabled,
    piNetwork: enabled,
    openai: enabled,
  };
}

export function isAlpha(): boolean {
  return releasePolicy().stage === 'alpha';
}

export function requireReleaseFeature(feature: ReleaseFeature): void {
  if (!releasePolicy()[feature]) {
    throw new ServiceUnavailableException({
      code: 'FEATURE_DISABLED',
      feature,
      message: 'Feature unavailable in this release',
    });
  }
}
