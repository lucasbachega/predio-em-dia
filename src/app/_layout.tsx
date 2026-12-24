import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { FeedbackProvider, ThemeProvider } from '@/ui';

export default function RootLayout(): React.JSX.Element {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <FeedbackProvider>
          <Stack screenOptions={{ headerShown: false }} />
        </FeedbackProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
