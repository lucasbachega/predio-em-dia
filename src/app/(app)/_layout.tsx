import { Stack } from 'expo-router';

import { SignedInGate } from '@/bootstrap/SignedInGate';
import { SignOutButton } from '@/features/auth';
import { useAppTheme } from '@/ui';

export default function SignedInLayout(): React.JSX.Element {
  const theme = useAppTheme();
  return (
    <SignedInGate>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.colors.surface },
          headerTintColor: theme.colors.text,
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <Stack.Screen
          name="index"
          options={{ title: 'Chamados', headerRight: () => <SignOutButton label="Sair" /> }}
        />
        <Stack.Screen name="tickets/new" options={{ title: 'Novo chamado' }} />
        <Stack.Screen name="tickets/[id]/index" options={{ title: 'Chamado' }} />
        <Stack.Screen name="tickets/[id]/edit" options={{ title: 'Editar chamado' }} />
        <Stack.Screen
          name="tickets/[id]/professionals"
          options={{ title: 'Chamar profissional' }}
        />
        <Stack.Screen name="tickets/[id]/request" options={{ title: 'Confirmar pedido' }} />
        <Stack.Screen name="tickets/[id]/order" options={{ title: 'Pedido' }} />
      </Stack>
    </SignedInGate>
  );
}
