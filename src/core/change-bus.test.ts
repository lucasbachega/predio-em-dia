import { createChangeBus } from './change-bus';

it('avisa só quem assinou o tópico e para depois de cancelar', () => {
  const bus = createChangeBus();
  const tickets = jest.fn();
  const orders = jest.fn();
  const stop = bus.subscribe('ticket', tickets);
  bus.subscribe('order', orders);

  bus.emit('ticket');
  stop();
  bus.emit('ticket');
  bus.emit('nobody');

  expect(tickets).toHaveBeenCalledTimes(1);
  expect(orders).not.toHaveBeenCalled();
});
