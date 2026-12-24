import * as SplashScreen from 'expo-splash-screen';

import { AppProviders } from '@/bootstrap/AppProviders';
import { RootNavigator } from '@/bootstrap/RootNavigator';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout(): React.JSX.Element {
  return (
    <AppProviders>
      <RootNavigator />
    </AppProviders>
  );
}
