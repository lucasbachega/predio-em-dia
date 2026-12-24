export type ChangeListener = () => void;

// Avisa quem lê dados locais que algo mudou (serviço, ack da fila, pull).
export interface ChangeBus {
  readonly emit: (topic: string) => void;
  readonly subscribe: (topic: string, listener: ChangeListener) => () => void;
}

export function createChangeBus(): ChangeBus {
  const listeners = new Map<string, Set<ChangeListener>>();

  return {
    emit: (topic) => {
      for (const listener of listeners.get(topic) ?? []) listener();
    },
    subscribe: (topic, listener) => {
      const set = listeners.get(topic) ?? new Set<ChangeListener>();
      set.add(listener);
      listeners.set(topic, set);
      return () => {
        set.delete(listener);
      };
    },
  };
}
