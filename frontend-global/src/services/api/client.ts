import { API_BASE_URL } from '../../constants/api';
import { guardApiRequest, RELEASE_CHANNEL } from '../release-capabilities';

export async function lynkApi(path: string, init: RequestInit = {}) {
  await guardApiRequest(path, init.method);
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  headers.set('X-Lynk-Channel', RELEASE_CHANNEL);
  return fetch(`${API_BASE_URL.replace(/\/$/, '')}${path}`, { ...init, headers });
}
