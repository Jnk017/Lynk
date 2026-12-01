import { View, Text, Pressable, ActivityIndicator } from 'react-native';
import { useReleaseCapabilities } from '../src/hooks/useReleaseCapabilities';
import type { ReactNode } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../src/providers/AuthProvider';
import { COLORS } from '../src/constants/theme';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 2, staleTime: 30000 },
  },
});

function PiReleaseBoundary({ children }: { children: ReactNode }) {
  const release = useReleaseCapabilities();
  if (release.allows('piNetwork')) return <>{children}</>;
  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 16 }}>
      {release.isPending ? <ActivityIndicator color={COLORS.gold} /> : null}
      <Text accessibilityRole="header" style={{ color: COLORS.textPrimary, fontSize: 24, textAlign: 'center' }}>Lynk · Pi Network</Text>
      <Text style={{ color: COLORS.textSecondary, textAlign: 'center' }}>
        {release.isPending ? 'Checking release availability…' : release.capabilities?.releaseStage === 'alpha' ? 'Pi Network is not available during the closed Alpha. Use the Lynk Global test app.' : 'Pi Network availability could not be verified.'}
      </Text>
      <Pressable accessibilityRole="button" disabled={release.isFetching} onPress={() => void release.refetch()} style={{ padding: 12 }}>
        <Text style={{ color: COLORS.gold }}>Check again</Text>
      </Pressable>
    </View>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <PiReleaseBoundary>
          <AuthProvider>
            <StatusBar style="light" backgroundColor="transparent" translucent />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: COLORS.background },
                animation: 'slide_from_right',
              }}
            />
          </AuthProvider>
          </PiReleaseBoundary>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
