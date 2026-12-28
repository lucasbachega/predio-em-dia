import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { FeedbackProvider } from '@/components/feedback/FeedbackProvider/FeedbackProvider.paper';
import { ThemeProvider } from '@/components/theme/ThemeProvider';

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

export function renderWithUi(element: ReactElement): ReturnType<typeof render> {
  return render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ThemeProvider>
        <FeedbackProvider>{element}</FeedbackProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}
