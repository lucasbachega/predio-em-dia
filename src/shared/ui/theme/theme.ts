import { elevation, motion, palette, radius, spacing, typography } from './tokens';

export interface AppColors {
  readonly primary: string;
  readonly onPrimary: string;
  readonly primaryContainer: string;
  readonly background: string;
  readonly surface: string;
  readonly surfaceMuted: string;
  readonly text: string;
  readonly textMuted: string;
  readonly border: string;
  // Contorno de campos: 3:1 sobre o fundo (WCAG 1.4.11), mais forte que a borda decorativa.
  readonly inputBorder: string;
  readonly danger: string;
  readonly dangerContainer: string;
  readonly warning: string;
  readonly warningContainer: string;
  readonly success: string;
  readonly successContainer: string;
}

export interface AppTheme {
  readonly mode: 'light' | 'dark';
  readonly colors: AppColors;
  readonly spacing: typeof spacing;
  readonly radius: typeof radius;
  readonly typography: typeof typography;
  readonly elevation: typeof elevation;
  readonly motion: typeof motion;
}

const shared = { spacing, radius, typography, elevation, motion } as const;

// Cores de estado escolhidas para passar AA (4,5:1) como texto sobre o fundo e sobre o próprio container.
export const lightTheme: AppTheme = {
  mode: 'light',
  colors: {
    primary: palette.blue700,
    onPrimary: palette.white,
    primaryContainer: palette.blue50,
    background: palette.gray100,
    surface: palette.white,
    surfaceMuted: palette.gray100,
    text: palette.gray900,
    textMuted: palette.gray600,
    border: palette.gray200,
    inputBorder: '#7B8794',
    danger: palette.red600,
    dangerContainer: palette.red50,
    warning: palette.amber700,
    warningContainer: palette.amber50,
    success: palette.green700,
    successContainer: palette.green50,
  },
  ...shared,
};

export const darkTheme: AppTheme = {
  mode: 'dark',
  colors: {
    primary: palette.blue100,
    onPrimary: palette.gray900,
    primaryContainer: '#1E3448',
    background: palette.gray900,
    surface: palette.gray800,
    surfaceMuted: palette.gray700,
    text: palette.gray100,
    textMuted: palette.gray300,
    border: palette.gray700,
    inputBorder: '#7D8898',
    danger: '#F08A80',
    dangerContainer: '#3B2424',
    warning: '#F6C26B',
    warningContainer: '#3A2F1C',
    success: '#7AD9A1',
    successContainer: '#1F3A2C',
  },
  ...shared,
};
