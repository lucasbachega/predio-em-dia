import type { IconName } from '../Icon/Icon.types';

export interface SelectOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly icon?: IconName;
}

export interface SelectProps<T extends string> {
  readonly label: string;
  readonly value: T | null;
  readonly options: readonly SelectOption<T>[];
  readonly onChange: (value: T) => void;
  readonly error?: string;
  readonly disabled?: boolean;
  readonly testID?: string;
}
