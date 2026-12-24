export const palette = {
  blue700: '#1F5E8C',
  blue100: '#D6E6F2',
  red600: '#C0392B',
  amber600: '#B7791F',
  green600: '#2F855A',
  gray900: '#1A202C',
  gray600: '#4A5568',
  gray300: '#CBD5E0',
  gray100: '#F4F6F8',
  white: '#FFFFFF',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 4, md: 8, lg: 12, pill: 999 } as const;

export const typography = {
  family: 'System',
  size: { caption: 12, body: 14, bodyLarge: 16, title: 20, headline: 24 },
  weight: { regular: '400', medium: '500', bold: '700' },
} as const;

export const motion = { fast: 150, normal: 250 } as const;
