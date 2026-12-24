import type { ConfigContext, ExpoConfig } from 'expo/config';

import { version } from './package.json';

type AppEnv = 'development' | 'preview' | 'production';

const ENVIRONMENTS: Record<AppEnv, { name: string; idSuffix: string }> = {
  development: { name: 'Prédio em Dia (dev)', idSuffix: '.dev' },
  preview: { name: 'Prédio em Dia (hml)', idSuffix: '.hml' },
  production: { name: 'Prédio em Dia', idSuffix: '' },
};

function resolveAppEnv(value: string | undefined): AppEnv {
  if (value === 'preview' || value === 'production') return value;
  return 'development';
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const appEnv = resolveAppEnv(process.env.APP_ENV);
  const env = ENVIRONMENTS[appEnv];
  const bundleId = `com.predioemdia${env.idSuffix}`;

  return {
    ...config,
    name: env.name,
    slug: 'predio-em-dia',
    version,
    runtimeVersion: { policy: 'appVersion' },
    orientation: 'portrait',
    icon: './assets/images/icon.png',
    scheme: 'predioemdia',
    userInterfaceStyle: 'automatic',
    ios: {
      bundleIdentifier: bundleId,
      icon: './assets/expo.icon',
    },
    android: {
      package: bundleId,
      adaptiveIcon: {
        backgroundColor: '#E6F4FE',
        foregroundImage: './assets/images/android-icon-foreground.png',
        backgroundImage: './assets/images/android-icon-background.png',
        monochromeImage: './assets/images/android-icon-monochrome.png',
      },
      predictiveBackGestureEnabled: false,
    },
    plugins: [
      'expo-router',
      [
        'expo-splash-screen',
        {
          backgroundColor: '#1F5E8C',
          image: './assets/images/splash-icon.png',
          imageWidth: 76,
        },
      ],
      'expo-sqlite',
      'expo-secure-store',
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },
    extra: { appEnv },
  };
};
