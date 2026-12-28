import { MD3DarkTheme, MD3LightTheme, type MD3Theme } from 'react-native-paper';

import type { AppTheme } from './theme';

// O tema do Paper é derivado dos nossos tokens; nenhuma tela lê o tema do Paper diretamente.
export function toPaperTheme(theme: AppTheme): MD3Theme {
  const base = theme.mode === 'dark' ? MD3DarkTheme : MD3LightTheme;
  return {
    ...base,
    roundness: theme.radius.sm,
    colors: {
      ...base.colors,
      primary: theme.colors.primary,
      onPrimary: theme.colors.onPrimary,
      primaryContainer: theme.colors.primaryContainer,
      background: theme.colors.background,
      surface: theme.colors.surface,
      onSurface: theme.colors.text,
      onSurfaceVariant: theme.colors.textMuted,
      outline: theme.colors.border,
      outlineVariant: theme.colors.border,
      surfaceVariant: theme.colors.surfaceMuted,
      secondaryContainer: theme.colors.primaryContainer,
      onSecondaryContainer: theme.colors.primary,
      error: theme.colors.danger,
    },
  };
}
