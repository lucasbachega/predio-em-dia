import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { Button, ConfirmDialog, Text, useAppTheme, useFeedback } from '@/components';
import { initials } from '@/utils/initials';

import { useAuth } from '../hooks/AuthProvider';

// Sair apaga os dados do celular: com alterações ainda na fila, o aviso diz que elas se perdem.
function signOutWarning(pendingChanges: number): string {
  if (pendingChanges === 0) return 'Para ver seus chamados de novo, você vai precisar entrar.';
  const changes = pendingChanges === 1 ? '1 alteração' : `${String(pendingChanges)} alterações`;
  return `Você tem ${changes} que ainda não ${pendingChanges === 1 ? 'foi enviada' : 'foram enviadas'}. Se sair agora, elas se perdem.`;
}

type DialogState = { readonly open: false } | { readonly open: true; readonly pending: number };

const HINT = 'Sai e apaga os chamados salvos neste celular';

function Avatar({ email, onPress }: { readonly email: string; readonly onPress: () => void }) {
  const theme = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Sua conta"
      accessibilityHint={HINT}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [
        styles.avatar,
        {
          backgroundColor: theme.colors.primaryContainer,
          borderRadius: theme.radius.pill,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
      testID="account-button"
    >
      <Text variant="title" tone="primary">
        {initials(email, 1)}
      </Text>
    </Pressable>
  );
}

export interface SignOutButtonProps {
  readonly label?: string;
  // `avatar`: círculo com a inicial do e-mail, para o canto do cabeçalho.
  readonly appearance?: 'button' | 'avatar';
}

export function SignOutButton({
  label = 'Sair da conta',
  appearance = 'button',
}: SignOutButtonProps): React.JSX.Element {
  const { state, signOut, pendingChangesCount } = useAuth();
  const feedback = useFeedback();
  const [dialog, setDialog] = useState<DialogState>({ open: false });
  const signOutMutation = useMutation({
    mutationFn: signOut,
    onError: () => {
      feedback.show({ message: 'Não foi possível sair. Tente de novo.', tone: 'error' });
    },
    onSettled: () => {
      setDialog({ open: false });
    },
  });
  const email = state.status === 'signedIn' ? state.session.email : '';

  const askToSignOut = async () => {
    const pending = await pendingChangesCount();
    setDialog({ open: true, pending });
  };

  const message = dialog.open ? signOutWarning(dialog.pending) : '';

  return (
    <>
      {appearance === 'avatar' ? (
        <Avatar email={email} onPress={() => void askToSignOut()} />
      ) : (
        <Button
          label={label}
          accessibilityHint={HINT}
          icon="logout"
          variant="tertiary"
          onPress={() => void askToSignOut()}
        />
      )}
      <ConfirmDialog
        visible={dialog.open}
        title="Sair da conta?"
        message={email === '' ? message : `Você entrou como ${email}. ${message}`}
        confirmLabel="Sair"
        destructive={dialog.open && dialog.pending > 0}
        loading={signOutMutation.isPending}
        onConfirm={() => {
          signOutMutation.mutate();
        }}
        onCancel={() => {
          setDialog({ open: false });
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
