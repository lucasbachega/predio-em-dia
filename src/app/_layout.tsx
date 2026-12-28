import * as SplashScreen from 'expo-splash-screen';

import { AppProviders } from '@/setup/AppProviders';
import { RootNavigator } from '@/setup/RootNavigator';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout(): React.JSX.Element {
  return (
    <AppProviders>
      <RootNavigator />
    </AppProviders>
  );
}
