import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import type { OrderService } from '../services/order-service';

import { useProfessionals } from './queries';

import { OrdersProvider, useOrderService } from './OrdersProvider';
import { createTestQueryClient } from '@tests/support/query-client';

function wrapperWith(service: OrderService) {
  const client = createTestQueryClient();
  return function Wrapper({ children }: { readonly children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>
        <OrdersProvider service={service}>{children}</OrdersProvider>
      </QueryClientProvider>
    );
  };
}

function fakeService(overrides: Partial<OrderService>): OrderService {
  return {
    listProfessionals: jest.fn(),
    activeOrder: jest.fn(),
    requestService: jest.fn(),
    cancel: jest.fn(),
    ...overrides,
  };
}

describe('OrdersProvider', () => {
  it('erro do serviço vira erro da query com o código', async () => {
    const service = fakeService({
      listProfessionals: jest.fn(() =>
        Promise.resolve({ ok: false as const, error: 'offline' as const }),
      ),
    });
    const { result } = await renderHook(() => useProfessionals('gates'), {
      wrapper: wrapperWith(service),
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
    expect(result.current.error).toMatchObject({ reason: 'offline' });
  });

  it('os hooks avisam quando usados fora do provider', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(renderHook(() => useOrderService())).rejects.toThrow(
      'As telas de pedido precisam de um OrdersProvider',
    );
  });
});
