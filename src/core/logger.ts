export interface Logger {
  readonly error: (message: string, cause?: unknown) => void;
}

// Sem dados pessoais nem tokens nas mensagens. Em produção, este é o ponto de ligar o Sentry.
export const devLogger: Logger = {
  error(message, cause) {
    if (__DEV__) console.warn(`[predio-em-dia] ${message}`, cause);
  },
};
