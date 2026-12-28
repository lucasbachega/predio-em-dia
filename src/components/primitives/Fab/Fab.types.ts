import type { IconName } from '../Icon/Icon.types';

export interface FabProps {
  readonly icon: IconName;
  readonly label: string;
  readonly onPress: () => void;
  readonly extended?: boolean;
  readonly disabled?: boolean;
  readonly testID?: string;
}
