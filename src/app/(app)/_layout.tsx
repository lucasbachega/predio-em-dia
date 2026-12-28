import { Stack } from 'expo-router';

import { SignedInGate } from '@/setup/SignedInGate';
import { useAppTheme } from '@/components';

export default function SignedInLayout(): React.JSX.Element {
  const theme = useAppTheme();
  return (
    <SignedInGate>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.colors.surface },
          headerTintColor: theme.colors.primary,
          headerTitleStyle: { color: theme.colors.text },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <Stack.Screen
          name="index"
          // A lista desenha o próprio cabeçalho (título grande e conta); o título fica para o "voltar".
          options={{ title: 'Chamados', headerShown: false }}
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
