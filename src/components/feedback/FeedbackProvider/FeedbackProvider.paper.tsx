import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Snackbar } from 'react-native-paper';

import { useAppTheme } from '../../theme/ThemeProvider';

export type FeedbackTone = 'info' | 'success' | 'error';

export interface FeedbackMessage {
  readonly message: string;
  readonly tone?: FeedbackTone;
  readonly action?: { readonly label: string; readonly onPress: () => void };
  readonly durationMs?: number;
}

interface FeedbackApi {
  show(feedback: FeedbackMessage): void;
  hide(): void;
}

const FeedbackContext = createContext<FeedbackApi | null>(null);

const DEFAULT_DURATION_MS = 4000;

export function FeedbackProvider({
  children,
}: {
  readonly children: ReactNode;
}): React.JSX.Element {
  const theme = useAppTheme();
  const [current, setCurrent] = useState<FeedbackMessage | null>(null);

  const hide = useCallback(() => {
    setCurrent(null);
  }, []);
  const api = useMemo<FeedbackApi>(() => ({ show: setCurrent, hide }), [hide]);

  const background =
    current?.tone === 'error'
      ? theme.colors.danger
      : current?.tone === 'success'
        ? theme.colors.success
        : undefined;

  return (
    <FeedbackContext.Provider value={api}>
      {children}
      <Snackbar
        visible={current !== null}
        onDismiss={hide}
        duration={current?.durationMs ?? DEFAULT_DURATION_MS}
        action={current?.action}
        style={background === undefined ? undefined : { backgroundColor: background }}
        accessibilityLiveRegion="polite"
        testID="feedback"
      >
        {current?.message ?? ''}
      </Snackbar>
    </FeedbackContext.Provider>
  );
}

export function useFeedback(): FeedbackApi {
  const api = useContext(FeedbackContext);
  if (!api) throw new Error('useFeedback precisa estar dentro de <FeedbackProvider>');
  return api;
}
