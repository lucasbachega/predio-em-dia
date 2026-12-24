import { screen } from '@testing-library/react-native';

import { renderWithUi } from '../../../tests/render-ui';

import { SyncStatusBadge } from './SyncStatusBadge';

describe('SyncStatusBadge', () => {
  it.each([
    ['pending', 'Sincronização: Pendente'],
    ['syncing', 'Sincronização: Enviando'],
    ['failed', 'Sincronização: Falhou ao enviar'],
  ] as const)('%s tem rótulo acessível', async (status, label) => {
    await renderWithUi(<SyncStatusBadge status={status} />);
    expect(screen.getByLabelText(label)).toBeOnTheScreen();
  });

  it('sincronizado não mostra nada', async () => {
    await renderWithUi(<SyncStatusBadge status="synced" />);
    expect(screen.queryByLabelText(/Sincronização/)).toBeNull();
  });
});
