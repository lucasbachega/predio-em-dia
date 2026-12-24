import { motion, palette, radius, spacing, typography } from './tokens';

export interface AppColors {
  readonly primary: string;
  readonly onPrimary: string;
  readonly primaryContainer: string;
  readonly background: string;
  readonly surface: string;
  readonly text: string;
  readonly textMuted: string;
  readonly border: string;
  readonly danger: string;
  readonly warning: string;
  readonly success: string;
}

export interface AppTheme {
  readonly mode: 'light' | 'dark';
  readonly colors: AppColors;
  readonly spacing: typeof spacing;
  readonly radius: typeof radius;
  readonly typography: typeof typography;
  readonly motion: typeof motion;
}

const shared = { spacing, radius, typography, motion } as const;

export const lightTheme: AppTheme = {
  mode: 'light',
  colors: {
    primary: palette.blue700,
    onPrimary: palette.white,
    primaryContainer: palette.blue100,
    background: palette.gray100,
    surface: palette.white,
    text: palette.gray900,
    textMuted: palette.gray600,
    border: palette.gray300,
    danger: palette.red600,
    warning: palette.amber600,
    success: palette.green600,
  },
  ...shared,
};

export const darkTheme: AppTheme = {
  mode: 'dark',
  colors: {
    primary: palette.blue100,
    onPrimary: palette.gray900,
    primaryContainer: palette.blue700,
    background: palette.gray900,
    surface: '#232A36',
    text: palette.gray100,
    textMuted: palette.gray300,
    border: palette.gray600,
    danger: '#E57373',
    warning: '#F6C26B',
    success: '#68D391',
  },
  ...shared,
};
