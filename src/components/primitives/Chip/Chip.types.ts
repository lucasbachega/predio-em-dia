import type { IconName } from '../Icon/Icon.types';

export interface ChipProps {
  readonly label: string;
  readonly selected?: boolean;
  readonly onPress?: () => void;
  readonly icon?: IconName;
  readonly testID?: string;
}
