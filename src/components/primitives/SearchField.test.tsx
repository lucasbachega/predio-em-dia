import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithUi } from '@tests/render-ui';

import { SearchField } from './SearchField';

describe('SearchField', () => {
  it('usa o placeholder como rótulo e repassa o termo', async () => {
    const onChangeText = jest.fn();
    await renderWithUi(
      <SearchField value="" onChangeText={onChangeText} placeholder="Buscar por nome" />,
    );

    await fireEvent.changeText(screen.getByLabelText('Buscar por nome'), 'Carlos');

    expect(onChangeText).toHaveBeenCalledWith('Carlos');
  });
});
