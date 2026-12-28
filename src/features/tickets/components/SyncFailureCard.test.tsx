import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithUi } from '@tests/render-ui';

import { SyncFailureCard } from './SyncFailureCard';

describe('SyncFailureCard', () => {
  it('explica o erro e oferece tentar de novo ou descartar', async () => {
    const onRetry = jest.fn();
    const onDiscard = jest.fn();
    await renderWithUi(
      <SyncFailureCard
        errorCode="invalid_transition"
        busy={false}
        onRetry={onRetry}
        onDiscard={onDiscard}
      />,
    );

    expect(screen.getByText('Essa mudança de status não é mais possível.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Descartar alteração' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onDiscard).toHaveBeenCalledTimes(1);
  });

  it('ocupado desabilita as ações', async () => {
    await renderWithUi(
      <SyncFailureCard errorCode={null} busy onRetry={jest.fn()} onDiscard={jest.fn()} />,
    );
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeDisabled();
  });
});
