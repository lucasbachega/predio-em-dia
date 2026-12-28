import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { PaperProvider } from 'react-native-paper';

import { toPaperTheme } from '../paper-theme';
import { darkTheme, lightTheme, type AppTheme } from '../theme';

const ThemeContext = createContext<AppTheme>(lightTheme);

export function ThemeProvider({ children }: { readonly children: ReactNode }): React.JSX.Element {
  const scheme = useColorScheme();
  const theme = scheme === 'dark' ? darkTheme : lightTheme;
  const paperTheme = useMemo(() => toPaperTheme(theme), [theme]);

  return (
    <ThemeContext.Provider value={theme}>
      <PaperProvider theme={paperTheme}>{children}</PaperProvider>
    </ThemeContext.Provider>
  );
}

export function useAppTheme(): AppTheme {
  return useContext(ThemeContext);
}
