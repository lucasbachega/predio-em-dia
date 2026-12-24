import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithUi } from '../../../../tests/render-ui';

import { Fab } from '.';

describe('Fab', () => {
  it('é acessível pelo rótulo mesmo sem texto visível', async () => {
    const onPress = jest.fn();
    await renderWithUi(<Fab icon="add" label="Novo chamado" extended={false} onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Novo chamado' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
