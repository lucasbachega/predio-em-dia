import { zodResolver } from '@hookform/resolvers/zod';
import { fireEvent, screen } from '@testing-library/react-native';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { renderWithUi } from '../../../tests/render-ui';
import { Button } from '../primitives/Button';

import { FormSelectField, FormTextField } from './FormField';

const schema = z.object({
  title: z.string().trim().min(3, { error: 'Use pelo menos 3 caracteres' }),
  urgency: z.enum(['low', 'high'], { error: 'Escolha a urgência' }),
});

type Values = z.infer<typeof schema>;

function DemoForm({
  onSubmit,
}: {
  readonly onSubmit: (values: Values) => void;
}): React.JSX.Element {
  const { control, handleSubmit } = useForm<z.input<typeof schema>, unknown, Values>({
    resolver: zodResolver(schema),
    defaultValues: { title: '' },
  });

  return (
    <>
      <FormTextField control={control} name="title" label="Título" />
      <FormSelectField
        control={control}
        name="urgency"
        label="Urgência"
        options={[
          { value: 'low', label: 'Baixa' },
          { value: 'high', label: 'Alta' },
        ]}
      />
      <Button label="Salvar" onPress={() => void handleSubmit(onSubmit)()} />
    </>
  );
}

describe('FormTextField e FormSelectField', () => {
  it('mostram os erros do schema ao enviar inválido', async () => {
    const onSubmit = jest.fn();
    await renderWithUi(<DemoForm onSubmit={onSubmit} />);

    await fireEvent.changeText(screen.getByLabelText('Título'), 'ab');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByText('Use pelo menos 3 caracteres')).toBeOnTheScreen();
    expect(screen.getByText('Escolha a urgência')).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('enviam os valores tipados quando válidos', async () => {
    const onSubmit = jest.fn();
    await renderWithUi(<DemoForm onSubmit={onSubmit} />);

    await fireEvent.changeText(screen.getByLabelText('Título'), 'Portão com ruído');
    await fireEvent.press(
      screen.getByRole('button', { name: 'Urgência: nenhuma opção escolhida' }),
    );
    await fireEvent.press(await screen.findByText('Alta'));
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(onSubmit).toHaveBeenCalledWith(
      { title: 'Portão com ruído', urgency: 'high' },
      undefined,
    );
  });
});
