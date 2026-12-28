export const palette = {
  blue800: '#174A70',
  blue700: '#1F5E8C',
  blue100: '#D6E6F2',
  blue50: '#EDF4FA',
  red600: '#C0392B',
  red50: '#FCECEA',
  amber700: '#975A16',
  amber50: '#FEF4E6',
  green700: '#276749',
  green50: '#E7F4EC',
  gray900: '#1A202C',
  gray800: '#232A36',
  gray700: '#2D3748',
  gray600: '#4A5568',
  gray300: '#CBD5E0',
  gray200: '#E2E8F0',
  gray100: '#F4F6F8',
  white: '#FFFFFF',
} as const;

// Grade de 4 pt.
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 6, md: 10, lg: 14, pill: 999 } as const;

// Corpo em 16 para leitura no celular; altura de linha ~1,5.
export const typography = {
  family: 'System',
  size: { caption: 13, label: 14, body: 16, title: 18, headline: 24, display: 32 },
  lineHeight: { caption: 18, label: 20, body: 24, title: 24, headline: 32, display: 40 },
  weight: { regular: '400', medium: '500', semibold: '600', bold: '700' },
} as const;

// Sombras discretas: separam superfícies sem bordas pesadas. `elevation` é o equivalente no Android.
export const elevation = {
  card: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.07,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  raised: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
} as const;

export const motion = { fast: 150, normal: 250 } as const;
