import { useQuery } from '@tanstack/react-query';
import { fetchReleaseCapabilities, releaseCapabilitiesKey } from '../services/release-capabilities';
import { featureAvailable } from '../services/release-contract';
import type { ReleaseFeature } from '../services/release-contract';

export function useReleaseCapabilities() {
  const query = useQuery({
    queryKey: releaseCapabilitiesKey,
    queryFn: fetchReleaseCapabilities,
    retry: false,
    staleTime: 0,
    refetchOnMount: 'always',
    refetchInterval: 30000,
  });
  const capabilities = query.isError || query.isFetching ? undefined : query.data;
  return {
    ...query,
    capabilities,
    allows: (feature: ReleaseFeature) => featureAvailable(capabilities, feature),
  };
}
