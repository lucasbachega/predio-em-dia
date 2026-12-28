export interface Logger {
  readonly warn: (message: string, cause?: unknown) => void;
  readonly error: (message: string, cause?: unknown) => void;
}

// Sem dados pessoais nem tokens nas mensagens. Em produção, este é o ponto de ligar o Sentry.
export const devLogger: Logger = {
  warn(message, cause) {
    if (__DEV__) console.warn(`[predio-em-dia] ${message}`, cause);
  },
  error(message, cause) {
    if (__DEV__) console.warn(`[predio-em-dia] ${message}`, cause);
  },
};
