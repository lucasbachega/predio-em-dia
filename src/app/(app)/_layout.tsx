import { Stack } from 'expo-router';

import { useAppTheme } from '@/ui';

export default function SignedInLayout(): React.JSX.Element {
  const theme = useAppTheme();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTintColor: theme.colors.text,
        contentStyle: { backgroundColor: theme.colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Chamados' }} />
    </Stack>
  );
}
