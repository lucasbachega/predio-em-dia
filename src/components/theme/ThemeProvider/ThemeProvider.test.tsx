import { render, screen } from '@testing-library/react-native';
import { Text, useColorScheme } from 'react-native';

import { darkTheme, lightTheme } from '../theme';

import { ThemeProvider, useAppTheme } from './ThemeProvider';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn(),
}));

function Probe() {
  const theme = useAppTheme();
  return <Text>{theme.mode}</Text>;
}

describe('ThemeProvider', () => {
  it.each([
    ['light', lightTheme.mode],
    ['dark', darkTheme.mode],
  ] as const)('segue o tema do aparelho (%s)', async (scheme, expected) => {
    jest.mocked(useColorScheme).mockReturnValue(scheme);
    await render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByText(expected)).toBeOnTheScreen();
  });
});
