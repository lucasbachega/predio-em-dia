import { Icon as PaperIcon } from 'react-native-paper';

import type { AppColors } from '../theme/theme';
import { useAppTheme } from '../theme/ThemeProvider';

// Nomes semânticos: o app não conhece o conjunto de ícones da lib.
export const ICONS = {
  add: 'plus',
  edit: 'pencil-outline',
  delete: 'trash-can-outline',
  close: 'close',
  check: 'check',
  alert: 'alert-circle-outline',
  retry: 'refresh',
  search: 'magnify',
  offline: 'wifi-off',
  sync: 'sync',
  syncError: 'sync-alert',
  pending: 'clock-outline',
  location: 'map-marker-outline',
  calendar: 'calendar-outline',
  chevronDown: 'menu-down',
  chevronRight: 'chevron-right',
  professional: 'account-hard-hat-outline',
  star: 'star',
  empty: 'clipboard-check-outline',
  logout: 'logout',
  electrical: 'flash-outline',
  plumbing: 'water-outline',
  gates: 'gate',
  painting: 'format-paint',
  cleaning: 'broom',
  building: 'office-building-outline',
  receipt: 'receipt-text-outline',
} as const;

export type IconName = keyof typeof ICONS;

// inverse: cor do fundo da tela, para texto sobre uma superfície escura (ex.: tarja de offline).
export type IconTone =
  'default' | 'muted' | 'primary' | 'danger' | 'warning' | 'success' | 'inverse';

export interface IconProps {
  readonly name: IconName;
  readonly size?: number;
  readonly tone?: IconTone;
}

export function toneColor(colors: AppColors, tone: IconTone): string {
  switch (tone) {
    case 'default':
      return colors.text;
    case 'muted':
      return colors.textMuted;
    case 'primary':
      return colors.primary;
    case 'danger':
      return colors.danger;
    case 'warning':
      return colors.warning;
    case 'success':
      return colors.success;
    case 'inverse':
      return colors.background;
  }
}

// Fundo suave que acompanha a cor do tom (selos e avisos); o texto continua no tom e passa AA.
export function toneContainer(colors: AppColors, tone: IconTone): string {
  switch (tone) {
    case 'primary':
      return colors.primaryContainer;
    case 'danger':
      return colors.dangerContainer;
    case 'warning':
      return colors.warningContainer;
    case 'success':
      return colors.successContainer;
    case 'default':
    case 'muted':
      return colors.surfaceMuted;
    case 'inverse':
      return colors.text;
  }
}

export function Icon({ name, size = 20, tone = 'default' }: IconProps): React.JSX.Element {
  const theme = useAppTheme();
  return <PaperIcon source={ICONS[name]} size={size} color={toneColor(theme.colors, tone)} />;
}
