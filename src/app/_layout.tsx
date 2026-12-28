import * as SplashScreen from 'expo-splash-screen';

import { AppProviders } from '@/setup/AppProviders';
import { RootNavigator } from '@/setup/RootNavigator';

export { AppErrorBoundary as ErrorBoundary } from '@/setup/AppErrorBoundary';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout(): React.JSX.Element {
  return (
    <AppProviders>
      <RootNavigator />
    </AppProviders>
  );
}
