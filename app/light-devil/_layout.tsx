import { Redirect, Stack } from 'expo-router';
import { isLightDevilEnabled } from '@/features/light-devil/featureFlag';

export default function LightDevilLayout() {
  if (!isLightDevilEnabled) {
    return <Redirect href="/(tabs)/two" />;
  }

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#0f172a' } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="play" />
      <Stack.Screen name="medals" />
    </Stack>
  );
}
