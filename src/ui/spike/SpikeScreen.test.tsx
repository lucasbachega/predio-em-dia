import { fireEvent, render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '../theme/ThemeProvider';

import { SpikeScreen } from './SpikeScreen';

describe('SpikeScreen (spikes da Etapa 1)', () => {
  it('renderiza componentes do Paper e valida o contrato compartilhado', async () => {
    await render(
      <ThemeProvider>
        <SpikeScreen />
      </ThemeProvider>,
    );

    expect(screen.getByTestId('contract-status')).toHaveTextContent('Contrato compartilhado: ok');

    await fireEvent.changeText(screen.getByLabelText('Título do chamado'), 'Portão');
    await fireEvent.press(screen.getByText('Abrir diálogo'));

    expect(await screen.findByText('Paper funcionando')).toBeOnTheScreen();
    expect(screen.getByText('Título digitado: Portão')).toBeOnTheScreen();
  });
});
