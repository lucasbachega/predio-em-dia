import type { ReactNode } from 'react';

import type { IconTone } from '../Icon/Icon.types';

export type TextVariant =
  'display' | 'headline' | 'title' | 'body' | 'bodyStrong' | 'caption' | 'label';

export interface TextProps {
  readonly children: ReactNode;
  readonly variant?: TextVariant;
  readonly tone?: IconTone | 'onPrimary';
  readonly align?: 'left' | 'center' | 'right';
  readonly numberOfLines?: number;
  // Permite copiar o texto (ex.: protocolo do pedido).
  readonly selectable?: boolean;
  readonly testID?: string;
}
