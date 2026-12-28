import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithUi } from '@tests/render-ui';

import { SegmentedControl } from './SegmentedControl';

type Tab = 'open' | 'in_progress' | 'resolved';

describe('SegmentedControl', () => {
  it('mostra a contagem no rótulo e devolve o valor tipado', async () => {
    const onChange = jest.fn<undefined, [Tab]>();
    await renderWithUi(
      <SegmentedControl<Tab>
        value="open"
        onChange={onChange}
        testID="tabs"
        options={[
          { value: 'open', label: 'Abertos', count: 3 },
          { value: 'in_progress', label: 'Em andamento', count: 1 },
          { value: 'resolved', label: 'Resolvidos' },
        ]}
      />,
    );

    expect(screen.getByLabelText('Abertos (3)')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Resolvidos'));

    expect(onChange).toHaveBeenCalledWith('resolved');
  });
});
