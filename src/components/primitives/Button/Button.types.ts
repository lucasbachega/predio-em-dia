import type { IconName } from '../Icon/Icon.types';

// destructive: ação destrutiva secundária (texto em vermelho, sem preenchimento).
export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'danger' | 'destructive';

export interface ButtonProps {
  readonly label: string;
  readonly onPress: () => void;
  readonly variant?: ButtonVariant;
  readonly size?: 'md' | 'lg';
  readonly icon?: IconName;
  readonly loading?: boolean;
  readonly disabled?: boolean;
  readonly fullWidth?: boolean;
  readonly accessibilityHint?: string;
  readonly testID?: string;
}
