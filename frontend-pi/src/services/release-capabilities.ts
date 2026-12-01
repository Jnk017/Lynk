import axios from 'axios';
import { API_BASE_URL } from '../constants/api';
import { featureAvailable, parseCapabilities, requiredFeatures, unavailableMessage } from './release-contract';
import type { ReleaseFeature } from './release-contract';

export const RELEASE_CHANNEL = 'pi';
export const releaseCapabilitiesKey = ['release-capabilities'] as const;

export async function fetchReleaseCapabilities() {
  const { data } = await axios.get<unknown>(`${API_BASE_URL.replace(/\/$/, '')}/capabilities`, {
    timeout: 8000,
    headers: { 'X-Lynk-Channel': RELEASE_CHANNEL, 'Cache-Control': 'no-cache' },
  });
  const result = parseCapabilities(data);
  const pinnedStage = process.env.EXPO_PUBLIC_LYNK_RELEASE_STAGE;
  if (pinnedStage !== undefined && pinnedStage !== result.releaseStage) {
    throw new Error('Lynk release stage does not match this build');
  }
  return result;
}

export async function requireFeatures(...features: ReleaseFeature[]): Promise<void> {
  if (process.env.EXPO_PUBLIC_LYNK_RELEASE_STAGE === 'alpha') throw new Error(unavailableMessage);
  let capabilities;
  try { capabilities = await fetchReleaseCapabilities(); }
  catch { throw new Error('Could not verify feature availability. Please retry.'); }
  if (!features.every((feature) => featureAvailable(capabilities, feature))) throw new Error(unavailableMessage);
}

export async function guardApiRequest(path: string, method?: string): Promise<void> {
  const features = requiredFeatures(path, method);
  if (features.includes('pawapay') || features.includes('binancePay')) throw new Error(unavailableMessage);
  if (features.length) await requireFeatures(...features);
}
