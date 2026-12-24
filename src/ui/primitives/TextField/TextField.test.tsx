import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithUi } from '../../../../tests/render-ui';

import { TextField } from '.';

describe('TextField', () => {
  it('é encontrado pelo rótulo e repassa o texto digitado', async () => {
    const onChangeText = jest.fn();
    await renderWithUi(<TextField label="Título" value="" onChangeText={onChangeText} />);

    await fireEvent.changeText(screen.getByLabelText('Título'), 'Lâmpada queimada');

    expect(onChangeText).toHaveBeenCalledWith('Lâmpada queimada');
  });

  it('mostra o erro e o expõe como dica de acessibilidade', async () => {
    await renderWithUi(
      <TextField
        label="Título"
        value="ab"
        onChangeText={jest.fn()}
        error="Use pelo menos 3 caracteres"
      />,
    );

    expect(screen.getByText('Use pelo menos 3 caracteres')).toBeOnTheScreen();
    expect(screen.getByLabelText('Título').props.accessibilityHint).toBe(
      'Use pelo menos 3 caracteres',
    );
  });

  it('mostra o texto de ajuda quando não há erro', async () => {
    await renderWithUi(
      <TextField
        label="Local"
        value=""
        onChangeText={jest.fn()}
        helperText="Ex.: Garagem, vaga 12"
      />,
    );
    expect(screen.getByText('Ex.: Garagem, vaga 12')).toBeOnTheScreen();
  });
});
