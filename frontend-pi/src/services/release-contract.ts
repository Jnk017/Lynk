export const releaseFeatures = [
  'realPayments', 'pawapay', 'binancePay', 'piNetwork', 'openai',
  'paidSubscriptions', 'giftPurchases', 'staking', 'marriageStake', 'founderRewards',
] as const;

export type ReleaseFeature = typeof releaseFeatures[number];
export type ReleaseCapabilities = {
  releaseStage: 'alpha' | 'production';
  features: Record<ReleaseFeature, boolean>;
  moderationMode: 'automated' | 'manual';
};

export function parseCapabilities(value: unknown): ReleaseCapabilities {
  if (typeof value !== 'object' || value === null) throw new Error('Invalid release capabilities');
  const data = value as Partial<ReleaseCapabilities>;
  if (data.releaseStage !== 'alpha' && data.releaseStage !== 'production') {
    throw new Error('Invalid release stage');
  }
  if (!data.features || typeof data.features !== 'object') throw new Error('Missing release features');
  const enabled = data.releaseStage === 'production';
  if (data.moderationMode !== (enabled ? 'automated' : 'manual') ||
      releaseFeatures.some((feature) => data.features?.[feature] !== enabled)) {
    throw new Error('Inconsistent release capabilities');
  }
  return data as ReleaseCapabilities;
}

export function featureAvailable(capabilities: ReleaseCapabilities | undefined, feature: ReleaseFeature): boolean {
  return capabilities?.releaseStage === 'production' && capabilities.features[feature] === true;
}

export const unavailableMessage = 'This feature is not available in this Lynk release.';

export function requiredFeatures(path: string, method = 'GET'): ReleaseFeature[] {
  const route = path.split(/[?#]/)[0].replace(/\/+$/, '');
  const write = !['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase());
  if (/^\/auth\/pi(?:\/|$)/.test(route)) return ['piNetwork'];
  if (/^\/payments\/pi(?:\/|$)/.test(route) || route === '/payment/pi/verify') return ['piNetwork', 'realPayments'];
  if (/^\/payment\/providers(?:\/|$)/.test(route)) {
    const provider = route.split('/')[3];
    if (provider === 'pawapay') return ['realPayments', 'pawapay'];
    if (provider === 'binance_pay') return ['realPayments', 'binancePay'];
    if (provider === 'pi_network') return ['realPayments', 'piNetwork'];
    return ['realPayments'];
  }
  if (route === '/subscription/subscribe') return ['realPayments', 'paidSubscriptions'];
  if (route === '/gifts/send') return ['realPayments', 'giftPurchases'];
  if (write && /^\/staking(?:\/|$)/.test(route)) return ['realPayments', 'staking'];
  if (write && /^\/marriage-stake(?:\/|$)/.test(route)) return ['realPayments', 'marriageStake'];
  if (/^\/matchmaking\/ai-session(?:\/|$)/.test(route) || route === '/profile/bio/suggestion') return ['openai'];
  return [];
}
