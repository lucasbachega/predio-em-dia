import { useEffect, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import type { SyncStatus } from '@/modules/offline';
import {
  Icon,
  useAppTheme,
  useFeedback,
  type FeedbackTone,
  type IconName,
  type IconTone,
  toneContainer,
} from '@/components';

import { pendingLabel } from '../../messages';

interface Alert {
  readonly icon: IconName;
  readonly tone: IconTone;
  readonly label: string;
  readonly detail: string;
  readonly feedbackTone: FeedbackTone;
}

// Só o que pede atenção vira ícone; "tudo certo" e "enviando" não ocupam espaço com texto.
export function syncAlert(status: SyncStatus, online: boolean): Alert | null {
  if (status.phase === 'error') {
    const changes = pendingLabel(status.failed);
    return {
      icon: 'syncError',
      tone: 'danger',
      label: `${changes} não ${status.failed === 1 ? 'enviada' : 'enviadas'}`,
      detail: `${changes} não ${status.failed === 1 ? 'foi enviada' : 'foram enviadas'}. Abra o chamado marcado.`,
      feedbackTone: 'error',
    };
  }
  if (status.phase === 'paused') {
    return {
      icon: 'alert',
      tone: 'warning',
      label: 'Sessão expirada',
      detail: 'Sessão expirada. Entre de novo para enviar as alterações.',
      feedbackTone: 'info',
    };
  }
  if (!online) {
    return {
      icon: 'offline',
      tone: 'warning',
      label: 'Sem internet',
      detail: 'Sem internet',
      feedbackTone: 'info',
    };
  }
  return null;
}

// Evita piscar: só aparece se o envio durar mais que `delayMs` e, depois de aparecer, fica `minMs`.
export function useLingering(active: boolean, delayMs = 250, minMs = 700): boolean {
  const [shown, setShown] = useState(false);
  const [since, setSince] = useState(0);

  useEffect(() => {
    if (active && !shown) {
      const timer = setTimeout(() => {
        setShown(true);
        setSince(Date.now());
      }, delayMs);
      return () => {
        clearTimeout(timer);
      };
    }
    if (!active && shown) {
      const timer = setTimeout(
        () => {
          setShown(false);
        },
        Math.max(0, minMs - (Date.now() - since)),
      );
      return () => {
        clearTimeout(timer);
      };
    }
    return undefined;
  }, [active, shown, since, delayMs, minMs]);

  return shown;
}

export function SyncAlertButton({
  status,
  online,
}: {
  readonly status: SyncStatus;
  readonly online: boolean;
}): React.JSX.Element | null {
  const theme = useAppTheme();
  const feedback = useFeedback();
  const alert = syncAlert(status, online);
  if (alert === null) return null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={alert.label}
      hitSlop={8}
      onPress={() => {
        feedback.show({ message: alert.detail, tone: alert.feedbackTone });
      }}
      style={({ pressed }) => [
        styles.button,
        {
          borderRadius: theme.radius.pill,
          backgroundColor: toneContainer(theme.colors, alert.tone),
          opacity: pressed ? 0.7 : 1,
        },
      ]}
      testID="sync-alert"
    >
      <Icon name={alert.icon} size={20} tone={alert.tone} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
