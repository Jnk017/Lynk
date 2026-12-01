import { View, Text, Pressable } from 'react-native';
import { router } from 'expo-router';
import { COLORS, SPACING } from '../../src/constants/theme';

export default function PiAuthScreen() {
  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background, padding: SPACING.xl, justifyContent: 'center', gap: SPACING.md }}>
      <Text style={{ color: COLORS.textPrimary, fontSize: 24 }}>Pi Network unavailable</Text>
      <Text style={{ color: COLORS.textSecondary }}>Pi authentication is reserved for the Pi application. It is disabled during the closed Alpha.</Text>
      <Pressable accessibilityRole="button" onPress={() => router.replace('/auth/welcome')}>
        <Text style={{ color: COLORS.gold, paddingVertical: 12 }}>Return to Lynk Global</Text>
      </Pressable>
    </View>
  );
}
