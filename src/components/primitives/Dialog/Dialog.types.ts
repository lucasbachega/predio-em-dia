import type { ReactNode } from 'react';

import type { ButtonVariant } from '../Button/Button.types';

export interface DialogAction {
  readonly label: string;
  readonly onPress: () => void;
  readonly variant?: ButtonVariant;
  readonly loading?: boolean;
  readonly disabled?: boolean;
}

export interface DialogProps {
  readonly visible: boolean;
  readonly title: string;
  readonly children?: ReactNode;
  readonly actions: readonly DialogAction[];
  readonly onDismiss: () => void;
  readonly dismissable?: boolean;
  readonly testID?: string;
}
