import { fireEvent, render, screen } from '@testing-library/react-native';

import { renderWithUi } from '../../../tests/render-ui';
import { Button } from '../primitives/Button';

import { useFeedback } from './FeedbackProvider.paper';

function Trigger({ onUndo }: { readonly onUndo: () => void }): React.JSX.Element {
  const feedback = useFeedback();
  return (
    <Button
      label="Excluir"
      onPress={() => {
        feedback.show({
          message: 'Chamado excluído',
          tone: 'success',
          action: { label: 'Desfazer', onPress: onUndo },
        });
      }}
    />
  );
}

describe('FeedbackProvider', () => {
  it('mostra a mensagem com ação', async () => {
    const onUndo = jest.fn();
    await renderWithUi(<Trigger onUndo={onUndo} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }));
    expect(await screen.findByText('Chamado excluído')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Desfazer'));
    expect(onUndo).toHaveBeenCalledTimes(1);
  });

  it('acusa uso fora do provider', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(render(<Trigger onUndo={jest.fn()} />)).rejects.toThrow(
      'useFeedback precisa estar dentro de <FeedbackProvider>',
    );
  });
});
