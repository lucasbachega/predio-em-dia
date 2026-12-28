import { Icon as PaperIcon } from 'react-native-paper';

import { useAppTheme } from '../../theme/ThemeProvider';

import { ICONS, type IconProps } from './Icon.types';
import { toneColor } from './tone';

export function Icon({ name, size = 20, tone = 'default' }: IconProps): React.JSX.Element {
  const theme = useAppTheme();
  return <PaperIcon source={ICONS[name]} size={size} color={toneColor(theme.colors, tone)} />;
}
