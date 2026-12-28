import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppErrorBoundary } from './AppErrorBoundary';

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<object>('react-native-safe-area-context'),
  initialWindowMetrics: {
    frame: { x: 0, y: 0, width: 390, height: 844 },
    insets: { top: 0, left: 0, right: 0, bottom: 0 },
  },
}));

jest.mock('expo-splash-screen', () => ({ hideAsync: jest.fn(() => Promise.resolve()) }));

describe('AppErrorBoundary', () => {
  it('mostra a saída e tenta de novo', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const retry = jest.fn(() => Promise.resolve());
    await render(<AppErrorBoundary error={new Error('quebrou')} retry={retry} />);

    expect(screen.getByText('Algo deu errado')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
