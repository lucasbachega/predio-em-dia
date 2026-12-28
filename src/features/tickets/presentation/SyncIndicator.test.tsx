import { act, fireEvent, renderHook, screen } from '@testing-library/react-native';

import { renderWithUi } from '../../../../tests/render-ui';

import { SyncAlertButton, syncAlert, useLingering } from './SyncIndicator';

const IDLE = { phase: 'idle', pending: 0, failed: 0 } as const;

describe('syncAlert', () => {
  it('online e sem erro não pede atenção', () => {
    expect(syncAlert(IDLE, true)).toBeNull();
    expect(syncAlert({ ...IDLE, phase: 'syncing', pending: 3 }, true)).toBeNull();
  });

  it('erro de envio tem prioridade sobre estar offline', () => {
    expect(syncAlert({ phase: 'error', pending: 0, failed: 2 }, false)).toMatchObject({
      tone: 'danger',
      label: '2 alterações não enviadas',
    });
  });

  it('sessão expirada e sem internet viram ícone de aviso', () => {
    expect(syncAlert({ ...IDLE, phase: 'paused' }, true)?.label).toBe('Sessão expirada');
    expect(syncAlert({ ...IDLE, phase: 'offline', pending: 1 }, false)?.label).toBe('Sem internet');
  });
});

describe('SyncAlertButton', () => {
  it('o toque explica o erro', async () => {
    await renderWithUi(
      <SyncAlertButton status={{ phase: 'error', pending: 0, failed: 1 }} online />,
    );
    await fireEvent.press(screen.getByRole('button', { name: '1 alteração não enviada' }));
    expect(
      await screen.findByText('1 alteração não foi enviada. Abra o chamado marcado.'),
    ).toBeOnTheScreen();
  });
});

describe('useLingering', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('ignora envios rápidos e segura o indicador o tempo mínimo', async () => {
    const { result, rerender } = await renderHook(
      ({ active }: { active: boolean }) => useLingering(active, 250, 700),
      { initialProps: { active: true } },
    );

    await act(() => {
      jest.advanceTimersByTime(200);
    });
    await rerender({ active: false });
    await act(() => {
      jest.advanceTimersByTime(500);
    });
    expect(result.current).toBe(false);

    await rerender({ active: true });
    await act(() => {
      jest.advanceTimersByTime(300);
    });
    expect(result.current).toBe(true);

    await rerender({ active: false });
    await act(() => {
      jest.advanceTimersByTime(300);
    });
    expect(result.current).toBe(true);
    await act(() => {
      jest.advanceTimersByTime(500);
    });
    expect(result.current).toBe(false);
  });
});
