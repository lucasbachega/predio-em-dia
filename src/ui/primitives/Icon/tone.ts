import type { AppColors } from '../../theme/theme';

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
  }
}
