import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithUi } from '../../../../tests/render-ui';

import { Select } from '.';

type Urgency = 'low' | 'medium' | 'high';

const OPTIONS = [
  { value: 'low', label: 'Baixa' },
  { value: 'medium', label: 'Média' },
  { value: 'high', label: 'Alta' },
] as const;

describe('Select', () => {
  it('anuncia o rótulo e a opção escolhida', async () => {
    await renderWithUi(
      <Select<Urgency> label="Urgência" value="medium" options={OPTIONS} onChange={jest.fn()} />,
    );
    expect(screen.getByRole('button', { name: 'Urgência: Média' })).toBeOnTheScreen();
  });

  it('abre as opções e devolve o valor tipado escolhido', async () => {
    const onChange = jest.fn<undefined, [Urgency]>();
    await renderWithUi(
      <Select<Urgency> label="Urgência" value={null} options={OPTIONS} onChange={onChange} />,
    );

    await fireEvent.press(
      screen.getByRole('button', { name: 'Urgência: nenhuma opção escolhida' }),
    );
    await fireEvent.press(await screen.findByText('Alta'));

    expect(onChange).toHaveBeenCalledWith('high');
  });

  it('mostra o erro de validação', async () => {
    await renderWithUi(
      <Select<Urgency>
        label="Urgência"
        value={null}
        options={OPTIONS}
        onChange={jest.fn()}
        error="Escolha a urgência"
      />,
    );
    expect(screen.getByText('Escolha a urgência')).toBeOnTheScreen();
  });

  it('desabilitado não abre as opções', async () => {
    await renderWithUi(
      <Select<Urgency>
        label="Urgência"
        value={null}
        options={OPTIONS}
        onChange={jest.fn()}
        disabled
      />,
    );

    await fireEvent.press(
      screen.getByRole('button', { name: 'Urgência: nenhuma opção escolhida' }),
    );

    expect(screen.queryByText('Alta')).toBeNull();
  });
});
