import type { SignInError } from '../application/auth-gateway';

export function signInErrorMessage(error: SignInError): string {
  switch (error.kind) {
    case 'invalid_credentials':
      return 'E-mail ou senha incorretos.';
    case 'network':
      return 'Sem internet. Conecte-se para entrar.';
    case 'unexpected':
      return 'Não foi possível entrar agora. Tente de novo.';
  }
}

export function signOutWarning(pendingChanges: number): string {
  if (pendingChanges === 0) return 'Para ver seus chamados de novo, você vai precisar entrar.';
  const changes = pendingChanges === 1 ? '1 alteração' : `${String(pendingChanges)} alterações`;
  return `Você tem ${changes} que ainda não ${pendingChanges === 1 ? 'foi enviada' : 'foram enviadas'}. Se sair agora, elas se perdem.`;
}
