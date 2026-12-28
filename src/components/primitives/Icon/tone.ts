import type { AppColors } from '../../theme';

import type { IconTone } from './Icon.types';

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
