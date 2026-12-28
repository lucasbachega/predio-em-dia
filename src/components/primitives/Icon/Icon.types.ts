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
