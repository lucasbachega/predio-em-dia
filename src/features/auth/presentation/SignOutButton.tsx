import { useState } from 'react';

import { Button, ConfirmDialog, useFeedback } from '@/ui';

import { useAuth } from './AuthProvider';
import { signOutWarning } from './messages';

type DialogState = { readonly open: false } | { readonly open: true; readonly pending: number };

export function SignOutButton({
  label = 'Sair da conta',
}: {
  readonly label?: string;
}): React.JSX.Element {
  const { signOut, pendingChangesCount } = useAuth();
  const feedback = useFeedback();
  const [dialog, setDialog] = useState<DialogState>({ open: false });
  const [busy, setBusy] = useState(false);

  const askToSignOut = async () => {
    const pending = await pendingChangesCount();
    setDialog({ open: true, pending });
  };

  const confirm = async () => {
    setBusy(true);
    try {
      await signOut();
    } catch {
      feedback.show({ message: 'Não foi possível sair. Tente de novo.', tone: 'error' });
    } finally {
      setBusy(false);
      setDialog({ open: false });
    }
  };

  return (
    <>
      <Button
        label={label}
        accessibilityHint="Sai e apaga os chamados salvos neste celular"
        icon="logout"
        variant="tertiary"
        onPress={() => void askToSignOut()}
      />
      <ConfirmDialog
        visible={dialog.open}
        title="Sair da conta?"
        message={dialog.open ? signOutWarning(dialog.pending) : ''}
        confirmLabel="Sair"
        destructive={dialog.open && dialog.pending > 0}
        loading={busy}
        onConfirm={() => void confirm()}
        onCancel={() => {
          setDialog({ open: false });
        }}
      />
    </>
  );
}
