import { renderHook } from '@testing-library/react-native';

import { useTicketService } from './TicketsProvider';

describe('TicketsProvider', () => {
  it('os hooks avisam quando usados fora do provider', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(renderHook(() => useTicketService())).rejects.toThrow(
      'As telas de chamados precisam de um TicketsProvider',
    );
  });
});
