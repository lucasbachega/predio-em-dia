import { SyncPushRequest } from '@contracts/sync.ts';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Dialog, Portal, Text, TextInput } from 'react-native-paper';

import { useAppTheme } from '../theme/ThemeProvider';

// Tela temporária da Etapa 1 (spikes 1 e 2). Sai na Etapa 2, quando os primitivos existirem.
const SAMPLE_PUSH = {
  ops: [
    {
      opId: '0b8f7a8e-5a0e-4c64-9c55-0f7f8f2b1a11',
      entity: 'ticket',
      entityId: '6f1c2b0e-6d3a-4a4e-9a8e-2f1d6c7b8a90',
      kind: 'create',
      data: {
        title: 'Lâmpada queimada',
        description: null,
        location: 'Garagem',
        category: 'electrical',
        urgency: 'low',
      },
    },
  ],
};

export function SpikeScreen(): React.JSX.Element {
  const theme = useAppTheme();
  const [title, setTitle] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const contractOk = SyncPushRequest.safeParse(SAMPLE_PUSH).success;

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Text variant="headlineSmall">Prédio em Dia</Text>
      <Text testID="contract-status">Contrato compartilhado: {contractOk ? 'ok' : 'falhou'}</Text>
      <TextInput
        label="Título do chamado"
        accessibilityLabel="Título do chamado"
        value={title}
        onChangeText={setTitle}
        mode="outlined"
      />
      <Button
        mode="contained"
        onPress={() => {
          setDialogOpen(true);
        }}
      >
        Abrir diálogo
      </Button>
      <Portal>
        <Dialog
          visible={dialogOpen}
          onDismiss={() => {
            setDialogOpen(false);
          }}
        >
          <Dialog.Title>Paper funcionando</Dialog.Title>
          <Dialog.Content>
            <Text>Título digitado: {title === '' ? '(vazio)' : title}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              onPress={() => {
                setDialogOpen(false);
              }}
            >
              Fechar
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, gap: 16, padding: 24, justifyContent: 'center' },
});
